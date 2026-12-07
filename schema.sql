-- Run in Supabase SQL editor. Then: Auth > disable "Allow new users to sign up".
create extension if not exists pgcrypto;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  barangay text not null check (char_length(barangay) between 2 and 60),
  lat double precision not null check (lat between 9.3 and 10.3),
  lng double precision not null check (lng between 118.2 and 119.3),
  depth text not null check (depth in ('ankle','knee','waist','chest')),
  note text check (note is null or char_length(note) <= 500),
  photo text check (photo is null or (photo like 'data:image/jpeg;base64,%' and char_length(photo) < 700000)),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz
);
create index on public.reports (status, created_at desc);

-- Admin allowlist: only users listed here can review, regardless of signup settings.
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;  -- no policies: unreadable via API

create function public.is_admin() returns boolean
language sql security definer set search_path = public stable
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

alter table public.reports enable row level security;

create policy "public insert pending" on public.reports for insert to anon
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null);
create policy "public read verified" on public.reports for select to anon
  using (status = 'verified');
create policy "admin read all" on public.reports for select to authenticated
  using (public.is_admin());
create policy "admin review" on public.reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- After creating the admin user in Auth:
-- insert into public.admins (user_id) values ('<uuid-of-cdrrmo-admin>');
