-- Rate My Opener: Idempotent initial & hardening schema migration
-- Safe to run on both a fresh Supabase project and an existing database.

create extension if not exists pgcrypto;

-- 1. Users table
create table if not exists public.users (
  id text primary key,
  credits integer not null default 5 check (credits >= 0),
  is_premium boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.users
  alter column credits set default 5;

-- 2. Openers table
create table if not exists public.openers (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  text text not null,
  score integer not null check (score between 1 and 10),
  feedback text not null,
  is_public boolean not null default false,
  bookmark_count integer not null default 0 check (bookmark_count >= 0),
  earn_back_high_water integer not null default 0 check (earn_back_high_water >= 0),
  created_at timestamptz not null default now()
);

alter table public.openers
  add column if not exists bookmark_count integer not null default 0;

alter table public.openers
  add column if not exists earn_back_high_water integer not null default 0;

-- Backfill high-water mark for existing openers so prior bookmarks cannot be re-farmed
update public.openers
set earn_back_high_water = greatest(earn_back_high_water, bookmark_count)
where earn_back_high_water < bookmark_count;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'openers_text_length_check'
      and conrelid = 'public.openers'::regclass
  ) then
    alter table public.openers
      add constraint openers_text_length_check
      check (char_length(text) <= 500) not valid;
  end if;
end $$;

create index if not exists idx_openers_public_explore
  on public.openers (is_public, score, created_at desc)
  where is_public = true;

create index if not exists idx_openers_user_created
  on public.openers (user_id, created_at desc);

-- 3. Saved openers (bookmarks) table
create table if not exists public.saved_openers (
  user_id text not null references public.users(id) on delete cascade,
  opener_id uuid not null references public.openers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opener_id)
);

-- Remove any legacy duplicate bookmarks before enforcing unique index
delete from public.saved_openers a
using public.saved_openers b
where a.ctid > b.ctid
  and a.user_id = b.user_id
  and a.opener_id = b.opener_id;

create unique index if not exists idx_saved_openers_user_opener
  on public.saved_openers (user_id, opener_id);

-- 4. Processed Paddle transactions for webhook idempotency
create table if not exists public.processed_transactions (
  transaction_id text primary key,
  event_type text not null,
  user_id text,
  item text,
  processed_at timestamptz not null default now()
);

-- 5. Enable Row Level Security (server accesses DB via service_role)
alter table public.users enable row level security;
alter table public.openers enable row level security;
alter table public.saved_openers enable row level security;
alter table public.processed_transactions enable row level security;

-- 6. Atomic credit & bookmark RPC functions
drop function if exists public.deduct_credits(text, integer);
create or replace function public.deduct_credits(user_id text, amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining integer;
begin
  if amount is null or amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  update public.users
  set credits = credits - amount
  where id = deduct_credits.user_id
    and credits >= amount
  returning credits into v_remaining;

  return v_remaining;
end;
$$;

drop function if exists public.increment_user_credits(text, integer);
create or replace function public.increment_user_credits(user_id text, amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_credits integer;
begin
  if amount is null or amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  insert into public.users (id, credits, is_premium)
  values (increment_user_credits.user_id, 5 + amount, false)
  on conflict (id) do update
    set credits = public.users.credits + amount
  returning credits into v_credits;

  return v_credits;
end;
$$;

create or replace function public.adjust_user_credits_floor(p_user_id text, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_credits integer;
begin
  update public.users
  set credits = greatest(credits + p_delta, 0)
  where id = p_user_id
  returning credits into v_credits;

  return v_credits;
end;
$$;

create or replace function public.add_public_bookmark(p_user_id text, p_opener_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opener record;
  v_new_count integer;
  v_awarded boolean := false;
begin
  select id, user_id, is_public, bookmark_count, earn_back_high_water
  into v_opener
  from public.openers
  where id = p_opener_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if not v_opener.is_public then
    return jsonb_build_object('status', 'not_public');
  end if;

  if v_opener.user_id = p_user_id then
    return jsonb_build_object('status', 'own_opener');
  end if;

  insert into public.saved_openers (user_id, opener_id)
  values (p_user_id, p_opener_id)
  on conflict (user_id, opener_id) do nothing;

  if not found then
    return jsonb_build_object(
      'status', 'already_bookmarked',
      'bookmark_count', v_opener.bookmark_count,
      'awarded', false
    );
  end if;

  v_new_count := v_opener.bookmark_count + 1;
  v_awarded := (v_new_count > v_opener.earn_back_high_water) and (v_new_count % 5 = 0);

  update public.openers
  set
    bookmark_count = v_new_count,
    earn_back_high_water = greatest(earn_back_high_water, v_new_count)
  where id = p_opener_id;

  if v_awarded then
    perform public.increment_user_credits(v_opener.user_id, 1);
  end if;

  return jsonb_build_object(
    'status', 'added',
    'bookmark_count', v_new_count,
    'awarded', v_awarded
  );
end;
$$;

create or replace function public.remove_public_bookmark(p_user_id text, p_opener_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_count integer;
begin
  delete from public.saved_openers
  where user_id = p_user_id
    and opener_id = p_opener_id;

  if not found then
    return jsonb_build_object('status', 'not_bookmarked');
  end if;

  update public.openers
  set bookmark_count = greatest(bookmark_count - 1, 0)
  where id = p_opener_id
  returning bookmark_count into v_new_count;

  return jsonb_build_object(
    'status', 'removed',
    'bookmark_count', coalesce(v_new_count, 0)
  );
end;
$$;
