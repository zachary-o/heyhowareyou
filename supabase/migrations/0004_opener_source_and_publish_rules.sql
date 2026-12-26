-- Opener Source, Screenshot Privacy & Top Openers Anti-Duplicate Rules
-- Idempotent migration: safe to run multiple times on existing production data.

-- 1. Add source, screenshot context flag, and normalized text columns
alter table public.openers
  add column if not exists source text not null default 'user';

alter table public.openers
  add column if not exists has_screenshots boolean not null default false;

alter table public.openers
  add column if not exists normalized_text text not null default '';

-- 2. Backfill normalized_text for existing openers
update public.openers
set normalized_text = trim(
  regexp_replace(
    lower(regexp_replace(text, '[''’ʼ`]', '', 'g')),
    '[^[:alnum:]]+',
    ' ',
    'g'
  )
)
where normalized_text = '';

-- 3. Ensure existing public rows satisfy eligibility before adding check constraints
update public.openers
set is_public = false
where is_public = true
  and (source <> 'user' or has_screenshots = true or score < 7);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'openers_source_check'
      and conrelid = 'public.openers'::regclass
  ) then
    alter table public.openers
      add constraint openers_source_check
      check (source in ('user', 'ai'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'openers_public_eligibility_check'
      and conrelid = 'public.openers'::regclass
  ) then
    alter table public.openers
      add constraint openers_public_eligibility_check
      check (not is_public or (source = 'user' and not has_screenshots and score >= 7));
  end if;
end $$;

-- 4. Unpublish any existing duplicate public openers (keeping highest bookmarked / earliest)
with ranked_public as (
  select
    id,
    row_number() over (
      partition by normalized_text
      order by bookmark_count desc, created_at asc, id asc
    ) as rn
  from public.openers
  where is_public = true
    and normalized_text <> ''
)
update public.openers o
set is_public = false
from ranked_public r
where o.id = r.id
  and r.rn > 1;

-- 5. Indexes for 3-tab My Openers queries and public duplicate enforcement
create index if not exists idx_openers_user_source_created
  on public.openers (user_id, source, created_at desc);

create index if not exists idx_openers_normalized_text
  on public.openers (normalized_text)
  where normalized_text <> '';

create unique index if not exists idx_openers_unique_public_normalized
  on public.openers (normalized_text)
  where is_public = true and normalized_text <> '';
