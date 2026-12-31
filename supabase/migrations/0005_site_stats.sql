-- Site-wide anonymous usage counters (e.g. total valid openers rated)
-- Idempotent migration: safe to run multiple times on existing production data.

create table if not exists public.site_stats (
  key text primary key,
  count bigint not null default 0 check (count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.site_stats enable row level security;

-- Seed openers_rated with at least the count of existing user openers so historical data is preserved
insert into public.site_stats (key, count, updated_at)
values (
  'openers_rated',
  (select count(*) from public.openers where source = 'user'),
  now()
)
on conflict (key) do update
  set count = greatest(public.site_stats.count, excluded.count);

drop function if exists public.increment_site_stat(text, bigint);
create or replace function public.increment_site_stat(
  p_key text,
  p_delta bigint default 1
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count bigint;
begin
  if p_key is null or btrim(p_key) = '' then
    raise exception 'stat key must be non-empty';
  end if;

  if p_delta is null or p_delta <= 0 then
    raise exception 'delta must be positive';
  end if;

  insert into public.site_stats (key, count, updated_at)
  values (p_key, p_delta, now())
  on conflict (key) do update
    set
      count = public.site_stats.count + p_delta,
      updated_at = now()
  returning count into v_count;

  return v_count;
end;
$$;
