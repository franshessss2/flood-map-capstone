-- Bootstrap a fresh Supabase project or upgrade the supplied capstone schema.
-- Run as the database owner using the Supabase SQL editor. Edge-only intake is the default.
begin;

create schema if not exists flood_private;
revoke all on schema flood_private from public, anon, authenticated, service_role;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  barangay text not null check (char_length(barangay) between 2 and 60),
  lat double precision not null,
  lng double precision not null,
  depth text not null check (depth in ('ankle','knee','waist','chest')),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz
);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.reports add column if not exists photo_path text;
alter table public.reports add column if not exists reject_reason text;
-- Retain the original bounding envelope and extend its northern edge past ADM3.
-- The pending-insert trigger uses narrower ADM3 extents without blocking legacy reviews.
alter table public.reports drop constraint if exists reports_lat_check;
alter table public.reports drop constraint if exists reports_lng_check;
alter table public.reports add constraint reports_lat_check check (lat between 9.3 and 10.32);
alter table public.reports add constraint reports_lng_check check (lng between 118.2 and 119.3);
alter table public.reports drop constraint if exists reports_photo_path_check;
alter table public.reports add constraint reports_photo_path_check check (
  photo_path is null or (char_length(photo_path) = 77
    and photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'))
);
alter table public.reports drop constraint if exists reports_reject_reason_check;
alter table public.reports add constraint reports_reject_reason_check check (
  reject_reason is null or (status = 'rejected' and char_length(btrim(reject_reason)) between 1 and 500)
);
create index if not exists reports_status_created_at_idx on public.reports (status, created_at desc);
create index if not exists reports_barangay_created_at_idx on public.reports (barangay, created_at desc);
create index if not exists reports_photo_path_idx on public.reports (photo_path) where photo_path is not null;
create index if not exists reports_duplicate_cell_idx on public.reports
  (floor(lat / 0.0009), floor(lng / 0.0009), depth, created_at desc);

-- Preserve old base64 payloads privately so a trusted operator can review and migrate them.
create table if not exists flood_private.legacy_report_photos (
  report_id uuid primary key references public.reports(id) on delete cascade,
  photo text not null
);
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'reports' and column_name = 'photo') then
    execute 'insert into flood_private.legacy_report_photos (report_id, photo)
      select id, photo from public.reports where photo is not null on conflict do nothing';
    execute 'alter table public.reports drop column photo';
  end if;
end;
$$;

create table if not exists flood_private.intake_requests (
  report_id uuid primary key references public.reports(id) on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$')
);
create table if not exists flood_private.report_ip_limits (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  attempts smallint not null check (attempts between 1 and 5),
  primary key (ip_hash, window_start)
);
create index if not exists report_ip_limits_window_start_idx on flood_private.report_ip_limits (window_start);

create table if not exists public.advisories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  severity text not null check (severity in ('info','watch','warning')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > created_at)
);
create index if not exists advisories_expires_at_idx on public.advisories (expires_at);

alter table public.admins enable row level security;
alter table public.reports enable row level security;
alter table public.advisories enable row level security;
revoke all on public.admins, public.reports, public.advisories from public, anon, authenticated;
-- PostgreSQL table and column grants are independent, including the optional development grant.
revoke insert (id, barangay, lat, lng, depth, note) on public.reports from anon;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "public insert pending" on public.reports;
drop policy if exists "development pending intake" on public.reports;
drop policy if exists "public read verified" on public.reports;
drop policy if exists "admin read all" on public.reports;
drop policy if exists "admin review" on public.reports;
create policy "public read verified" on public.reports for select to anon, authenticated
  using (status = 'verified');
create policy "admin read all" on public.reports for select to authenticated
  using ((select public.is_admin()));
grant select (id, barangay, lat, lng, depth, note, photo_path, status, created_at, reviewed_at) on public.reports to anon;
grant select on public.reports to authenticated;
grant select on public.reports to service_role;

-- This public aggregate must never reveal pending or rejected report volume. Keep both
-- its row source and its output limited to the same verified reports residents can read.
create or replace function public.report_metrics() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with verified as (
    select created_at, reviewed_at
    from public.reports
    where status = 'verified'
  )
  select jsonb_build_object(
    'verified', count(*),
    'average_hours', round((avg(extract(epoch from reviewed_at - created_at) / 3600)
      filter (where reviewed_at >= created_at))::numeric, 2)
  ) from verified
$$;
revoke all on function public.report_metrics() from public, anon, authenticated;
grant execute on function public.report_metrics() to anon, authenticated;

drop policy if exists "public active advisories" on public.advisories;
drop policy if exists "admin manage advisories" on public.advisories;
create policy "public active advisories" on public.advisories for select to anon, authenticated
  using (expires_at > now());
create policy "admin manage advisories" on public.advisories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.advisories to anon, authenticated;
grant delete on public.advisories to authenticated;
grant insert (title, body, severity, expires_at), update (title, body, severity, expires_at)
  on public.advisories to authenticated;

create or replace function flood_private.touch_advisory() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists touch_advisory on public.advisories;
create trigger touch_advisory before update on public.advisories
  for each row execute function flood_private.touch_advisory();

create or replace function public.review_reports(report_ids uuid[], new_status text, reason text default null)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if report_ids is null or cardinality(report_ids) not between 1 and 100
     or array_position(report_ids, null::uuid) is not null
     or new_status is null or new_status not in ('verified', 'rejected') then
    raise exception using errcode = '22023', message = 'Choose a valid decision for 1 to 100 reports';
  end if;
  if new_status = 'rejected' and (reason is null or char_length(btrim(reason)) not between 1 and 500) then
    raise exception using errcode = '22023', message = 'Enter a rejection reason of 1 to 500 characters';
  end if;

  -- Lock in a stable order so overlapping bulk reviews cannot deadlock.
  perform id from public.reports
    where id = any(report_ids) and status = 'pending'
    order by id for update;
  update public.reports
    set status = new_status, reviewed_by = auth.uid(), reviewed_at = clock_timestamp(),
        reject_reason = case when new_status = 'rejected' then btrim(reason) end
    where id = any(report_ids) and status = 'pending';
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.review_reports(uuid[], text, text) from public, anon, authenticated;
grant execute on function public.review_reports(uuid[], text, text) to authenticated;

-- Serialize checks for matching depth and near-100 m cells. Use actual transaction-time
-- samples after acquiring the cell lock so concurrent requests cannot insert duplicates.
create or replace function flood_private.guard_pending_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cell_lat double precision := floor(new.lat / 0.0009);
  cell_lng double precision := floor(new.lng / 0.0009);
begin
  if new.status <> 'pending' then
    return new;
  end if;
  if not (new.lat between 9.48 and 10.32 and new.lng between 118.40 and 119.17) then
    raise exception using errcode = '22023', message = 'report_outside_city';
  end if;
  if (select auth.role()) = 'anon' then
    new.created_at := clock_timestamp();
  end if;
  perform pg_advisory_xact_lock(hashtextextended('report-cell:' || cell_lat::text
    || ':' || cell_lng::text || ':' || new.depth, 0));
  if exists (
    select 1 from public.reports
    where floor(lat / 0.0009) = cell_lat and floor(lng / 0.0009) = cell_lng and depth = new.depth
      and created_at between new.created_at - interval '15 minutes' and new.created_at + interval '15 minutes'
  ) then
    raise exception using errcode = '23505', message = 'report_duplicate_recent';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_pending_insert on public.reports;
create trigger guard_pending_insert before insert on public.reports
  for each row execute function flood_private.guard_pending_insert();

create or replace function public.take_report_attempt(hash text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  current_window timestamptz := date_bin(interval '15 minutes', clock_timestamp(), timestamptz '2000-01-01 00:00:00+00');
begin
  delete from flood_private.report_ip_limits where window_start < current_window - interval '1 hour';
  insert into flood_private.report_ip_limits as rate (ip_hash, window_start, attempts)
    values (hash, current_window, 1)
    on conflict (ip_hash, window_start) do update set attempts = rate.attempts + 1
      where rate.attempts < 5;
  if found then
    return 0;
  end if;
  return greatest(1, ceil(extract(epoch from current_window + interval '15 minutes' - clock_timestamp()))::integer);
end;
$$;

create or replace function public.report_request_status(request_id uuid, request_hash text) returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when exists (select 1 from flood_private.intake_requests where report_id = request_id and fingerprint = request_hash)
      then 'replay'
    when exists (select 1 from public.reports where id = request_id) then 'conflict'
    else 'new'
  end
$$;

create or replace function public.insert_resident_report(
  request_id uuid, request_hash text, report_barangay text, report_lat double precision,
  report_lng double precision, report_depth text, report_note text, report_photo_path text
) returns text language plpgsql security definer set search_path = ''
as $$
declare
  previous text;
  error_message text;
  inserted_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('report-id:' || request_id::text, 0));
  previous := public.report_request_status(request_id, request_hash);
  if previous <> 'new' then
    return previous;
  end if;

  insert into public.reports (id, barangay, lat, lng, depth, note, photo_path, created_at)
    values (request_id, report_barangay, report_lat, report_lng, report_depth, report_note, report_photo_path, clock_timestamp())
    on conflict (id) do nothing
    returning id into inserted_id;
  if inserted_id is null then
    return 'conflict';
  end if;
  insert into flood_private.intake_requests (report_id, fingerprint) values (request_id, request_hash);
  return 'created';
exception
  when unique_violation then
    get stacked diagnostics error_message = message_text;
    if error_message = 'report_duplicate_recent' then
      return 'duplicate';
    end if;
    raise;
  when invalid_parameter_value then
    get stacked diagnostics error_message = message_text;
    if error_message = 'report_outside_city' then
      return 'outside';
    end if;
    raise;
end;
$$;

revoke all on function public.take_report_attempt(text), public.report_request_status(uuid, text),
  public.insert_resident_report(uuid, text, text, double precision, double precision, text, text, text)
  from public, anon, authenticated;
grant execute on function public.take_report_attempt(text), public.report_request_status(uuid, text),
  public.insert_resident_report(uuid, text, text, double precision, double precision, text, text, text)
  to service_role;

insert into storage.buckets (id, name, "public", file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 500000, array['image/jpeg'])
on conflict (id) do update set "public" = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "eligible report photos" on storage.objects;
drop policy if exists "restrict report photo reads" on storage.objects;
drop policy if exists "restrict report photo inserts" on storage.objects;
drop policy if exists "restrict report photo updates" on storage.objects;
drop policy if exists "restrict report photo deletes" on storage.objects;
create policy "eligible report photos" on storage.objects for select to anon, authenticated
  using (bucket_id = 'report-photos' and exists (
    select 1 from public.reports r where r.photo_path = storage.objects.name
      and (r.status = 'verified' or (select public.is_admin()))
  ));
-- Guard this bucket even when a project already has broader Storage policies for other buckets.
create policy "restrict report photo reads" on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'report-photos' or exists (
    select 1 from public.reports r where r.photo_path = storage.objects.name
      and (r.status = 'verified' or (select public.is_admin()))
  ));
create policy "restrict report photo inserts" on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'report-photos');
create policy "restrict report photo updates" on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'report-photos') with check (bucket_id <> 'report-photos');
create policy "restrict report photo deletes" on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'report-photos');

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                    and schemaname = 'public' and tablename = 'reports') then
    alter publication supabase_realtime add table public.reports;
  end if;
end;
$$;

commit;
