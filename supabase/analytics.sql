-- Run once in Supabase Dashboard > SQL Editor to enable artwork view counts.
-- Only aggregate counts are stored; no visitor identity or personal data is collected.

create table if not exists public.artwork_view_counts (
  artwork_id text primary key references public.artworks (id) on delete cascade,
  view_count bigint not null default 0 check (view_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.artwork_view_counts enable row level security;
revoke all on public.artwork_view_counts from anon, authenticated;

create or replace function public.record_artwork_view(p_artwork_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.artworks where id = p_artwork_id
  ) then
    return;
  end if;

  insert into public.artwork_view_counts (artwork_id, view_count)
  values (p_artwork_id, 1)
  on conflict (artwork_id) do update
    set view_count = public.artwork_view_counts.view_count + 1,
        updated_at = now();
end;
$$;

revoke all on function public.record_artwork_view(text) from public, anon, authenticated;
grant execute on function public.record_artwork_view(text) to anon, authenticated;

create or replace function public.get_artwork_view_counts()
returns table (artwork_id text, artwork_title text, view_count bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_gallery_admin() then
    raise exception 'Administrator access required.'
      using errcode = '42501';
  end if;

  return query
    select a.id, a.title, coalesce(v.view_count, 0)
    from public.artworks as a
    left join public.artwork_view_counts as v on v.artwork_id = a.id
    order by coalesce(v.view_count, 0) desc, a.title;
end;
$$;

revoke all on function public.get_artwork_view_counts() from public, anon, authenticated;
grant execute on function public.get_artwork_view_counts() to authenticated;
