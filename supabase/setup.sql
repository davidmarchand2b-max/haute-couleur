-- Run this script in Supabase Dashboard > SQL Editor.
create table if not exists public.artworks (
  id text primary key,
  title text not null,
  category text not null default 'Corse',
  format text not null default 'A4 (21 × 29,7 cm)',
  medium text not null default '',
  price numeric(10, 2) not null default 0 check (price >= 0),
  status text not null default 'available' check (status in ('available', 'sold')),
  description text not null default '',
  symbolism text not null default '',
  image_path text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.artworks enable row level security;
alter table public.app_admins enable row level security;

revoke all on public.artworks from anon, authenticated;
grant select on public.artworks to anon, authenticated;
grant insert, update, delete on public.artworks to authenticated;

revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;

create or replace function public.is_gallery_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_admins where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_gallery_admin() from public;
grant execute on function public.is_gallery_admin() to authenticated;

drop policy if exists "Public can read artworks" on public.artworks;
create policy "Public can read artworks"
  on public.artworks for select
  to anon, authenticated
  using (true);

drop policy if exists "Gallery admins can insert artworks" on public.artworks;
create policy "Gallery admins can insert artworks"
  on public.artworks for insert
  to authenticated
  with check ((select public.is_gallery_admin()));

drop policy if exists "Gallery admins can update artworks" on public.artworks;
create policy "Gallery admins can update artworks"
  on public.artworks for update
  to authenticated
  using ((select public.is_gallery_admin()))
  with check ((select public.is_gallery_admin()));

drop policy if exists "Gallery admins can delete artworks" on public.artworks;
create policy "Gallery admins can delete artworks"
  on public.artworks for delete
  to authenticated
  using ((select public.is_gallery_admin()));

drop policy if exists "Admins can read their admin row" on public.app_admins;
create policy "Admins can read their admin row"
  on public.app_admins for select
  to authenticated
  using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artwork-images', 'artwork-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view artwork images" on storage.objects;
create policy "Public can view artwork images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'artwork-images');

drop policy if exists "Admins can upload artwork images" on storage.objects;
create policy "Admins can upload artwork images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'artwork-images' and (select public.is_gallery_admin()));

drop policy if exists "Admins can update artwork images" on storage.objects;
create policy "Admins can update artwork images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'artwork-images' and (select public.is_gallery_admin()))
  with check (bucket_id = 'artwork-images' and (select public.is_gallery_admin()));

drop policy if exists "Admins can delete artwork images" on storage.objects;
create policy "Admins can delete artwork images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'artwork-images' and (select public.is_gallery_admin()));
