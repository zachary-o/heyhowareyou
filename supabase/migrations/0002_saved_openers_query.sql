-- Saved Openers Management: index + server-side search/sort/pagination RPC for bookmarks
-- Safe, non-blocking migration (no table schema alterations).

create index if not exists idx_saved_openers_user_created
  on public.saved_openers (user_id, created_at desc);

create or replace function public.list_user_bookmarked_openers(
  p_user_id text,
  p_query text default '',
  p_sort text default 'newest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  user_id text,
  text text,
  score integer,
  feedback text,
  is_public boolean,
  bookmark_count integer,
  earn_back_high_water integer,
  created_at timestamptz,
  total_count bigint
)
language sql
security definer
set search_path = public
as $$
  with matched as (
    select
      o.id,
      o.user_id,
      o.text,
      o.score,
      o.feedback,
      o.is_public,
      o.bookmark_count,
      o.earn_back_high_water,
      o.created_at,
      b.created_at as bookmarked_at
    from public.saved_openers b
    join public.openers o on o.id = b.opener_id
    where b.user_id = p_user_id
      and (
        coalesce(p_query, '') = ''
        or o.text ilike (
          '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        ) escape '\'
      )
  )
  select
    m.id,
    m.user_id,
    m.text,
    m.score,
    m.feedback,
    m.is_public,
    m.bookmark_count,
    m.earn_back_high_water,
    m.created_at,
    count(*) over () as total_count
  from matched m
  order by
    case when p_sort = 'oldest' then m.bookmarked_at end asc,
    case when p_sort = 'score_desc' then m.score end desc,
    case when p_sort = 'score_asc' then m.score end asc,
    m.bookmarked_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.list_user_bookmarked_openers(text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.list_user_bookmarked_openers(text, text, text, integer, integer)
  to service_role;
