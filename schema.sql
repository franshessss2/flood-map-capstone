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

-- Realtime must not replicate report rows because it has no column-level publication.
-- This narrow event source tells reviewers that the queue changed without sending a
-- resident location, note, or media path to any websocket subscriber.
create table if not exists public.report_notifications (
  report_id uuid primary key references public.reports(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.reports add column if not exists photo_path text;
alter table public.reports add column if not exists reject_reason text;
-- Exact submission coordinates and original photo paths stay reviewer-only. A verified
-- report receives separate public fields only after a reviewer makes an explicit release
-- choice. Existing verified reports intentionally begin withheld on this upgrade.
alter table public.reports add column if not exists public_lat double precision;
alter table public.reports add column if not exists public_lng double precision;
alter table public.reports add column if not exists location_visibility text not null default 'withheld';
alter table public.reports add column if not exists public_photo_path text;
alter table public.reports add column if not exists photo_visibility text not null default 'withheld';
-- Retain the original bounding envelope and extend its northern edge past ADM3.
-- The pending-insert trigger uses narrower ADM3 extents without blocking legacy reviews.
alter table public.reports drop constraint if exists reports_lat_check;
alter table public.reports drop constraint if exists reports_lng_check;
alter table public.reports add constraint reports_lat_check check (lat between 9.3 and 10.32);
alter table public.reports add constraint reports_lng_check check (lng between 118.2 and 119.3);
alter table public.reports drop constraint if exists reports_public_lat_check;
alter table public.reports drop constraint if exists reports_public_lng_check;
alter table public.reports add constraint reports_public_lat_check check (public_lat is null or public_lat between 9.3 and 10.32);
alter table public.reports add constraint reports_public_lng_check check (public_lng is null or public_lng between 118.2 and 119.3);
alter table public.reports drop constraint if exists reports_location_visibility_check;
alter table public.reports add constraint reports_location_visibility_check check (
  (location_visibility = 'withheld' and public_lat is null and public_lng is null)
  or (location_visibility = 'approximate' and public_lat is not null and public_lng is not null)
);
alter table public.reports drop constraint if exists reports_photo_path_check;
alter table public.reports add constraint reports_photo_path_check check (
  photo_path is null or (char_length(photo_path) = 77
    and photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'))
);
alter table public.reports drop constraint if exists reports_public_photo_path_check;
alter table public.reports add constraint reports_public_photo_path_check check (
  public_photo_path is null or (char_length(public_photo_path) = 77
    and public_photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'))
);
alter table public.reports drop constraint if exists reports_photo_visibility_check;
alter table public.reports add constraint reports_photo_visibility_check check (
  (photo_visibility = 'withheld' and public_photo_path is null)
  or (photo_visibility = 'public' and photo_path is not null and public_photo_path = photo_path)
);
alter table public.reports drop constraint if exists reports_reject_reason_check;
alter table public.reports add constraint reports_reject_reason_check check (
  reject_reason is null or (status = 'rejected' and char_length(btrim(reject_reason)) between 1 and 500)
);
create index if not exists reports_status_created_at_idx on public.reports (status, created_at desc);
create index if not exists reports_barangay_created_at_idx on public.reports (barangay, created_at desc);
create index if not exists reports_photo_path_idx on public.reports (photo_path) where photo_path is not null;
create index if not exists reports_public_map_idx on public.reports (public_lat, public_lng, created_at desc)
  where status = 'verified' and location_visibility = 'approximate';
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
alter table public.report_notifications enable row level security;
alter table public.advisories enable row level security;
revoke all on public.admins, public.reports, public.report_notifications, public.advisories from public, anon, authenticated;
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
-- Anonymous and ordinary authenticated browser sessions receive only the deliberately
-- released map fields. Reviewers obtain original locations and media through checked RPCs.
grant select (id, barangay, public_lat, public_lng, depth, note, public_photo_path, status, created_at, reviewed_at)
  on public.reports to anon, authenticated;
grant select on public.reports to service_role;

drop policy if exists "admin read report notifications" on public.report_notifications;
create policy "admin read report notifications" on public.report_notifications for select to authenticated
  using ((select public.is_admin()));
-- The row contains only a queue-change identifier and timestamp; full-table SELECT is safe
-- here and lets Supabase Realtime authorize an allowlisted subscriber.
grant select on public.report_notifications to authenticated, service_role;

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

-- Round a released location to a 0.002-degree grid (roughly 220 m in Puerto Princesa).
-- This helper is deliberately used only by reviewer-controlled release functions; exact
-- resident coordinates never become readable by public or non-allowlisted browser sessions.
create or replace function flood_private.approximate_coordinate(value double precision)
returns double precision language sql immutable set search_path = ''
as $$
  select (round((value / 0.002)::numeric) * 0.002)::double precision
$$;

-- This replaced the former three-argument review function. Dropping that signature is
-- essential: an older client must not be able to verify a report without release choices.
drop function if exists public.review_reports(uuid[], text, text);
create or replace function public.review_reports(
  report_ids uuid[], new_status text, reason text default null,
  new_location_visibility text default null, new_photo_visibility text default null
) returns integer language plpgsql security definer set search_path = ''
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
  if new_status = 'verified' and new_location_visibility not in ('approximate', 'withheld') then
    raise exception using errcode = '22023', message = 'Choose whether to publish an approximate location or withhold it';
  end if;
  if new_status = 'verified' and new_photo_visibility not in ('public', 'withheld') then
    raise exception using errcode = '22023', message = 'Choose whether to publish or withhold any photo';
  end if;

  -- Lock in a stable order so overlapping bulk reviews cannot deadlock.
  perform id from public.reports
    where id = any(report_ids) and status = 'pending'
    order by id for update;
  update public.reports
    set status = new_status, reviewed_by = auth.uid(), reviewed_at = clock_timestamp(),
        reject_reason = case when new_status = 'rejected' then btrim(reason) else null end,
        location_visibility = case when new_status = 'verified' then new_location_visibility else location_visibility end,
        public_lat = case when new_status = 'verified' and new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lat) else null end,
        public_lng = case when new_status = 'verified' and new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lng) else null end,
        photo_visibility = case when new_status = 'verified' and new_photo_visibility = 'public' and photo_path is not null
          then 'public' else 'withheld' end,
        public_photo_path = case when new_status = 'verified' and new_photo_visibility = 'public' and photo_path is not null
          then photo_path else null end
    where id = any(report_ids) and status = 'pending';
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.review_reports(uuid[], text, text, text, text) from public, anon, authenticated;
grant execute on function public.review_reports(uuid[], text, text, text, text) to authenticated;

-- Allow a reviewer to make a new public-release decision for an already verified report.
-- This is also the controlled migration path for reports that become withheld on upgrade.
create or replace function public.set_report_publication(
  report_ids uuid[], new_location_visibility text, new_photo_visibility text
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if report_ids is null or cardinality(report_ids) not between 1 and 100
     or array_position(report_ids, null::uuid) is not null
     or new_location_visibility not in ('approximate', 'withheld')
     or new_photo_visibility not in ('public', 'withheld') then
    raise exception using errcode = '22023', message = 'Choose valid public release settings for 1 to 100 reports';
  end if;

  perform id from public.reports
    where id = any(report_ids) and status = 'verified'
    order by id for update;
  update public.reports
    set location_visibility = new_location_visibility,
        public_lat = case when new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lat) else null end,
        public_lng = case when new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lng) else null end,
        photo_visibility = case when new_photo_visibility = 'public' and photo_path is not null
          then 'public' else 'withheld' end,
        public_photo_path = case when new_photo_visibility = 'public' and photo_path is not null
          then photo_path else null end
    where id = any(report_ids) and status = 'verified';
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.set_report_publication(uuid[], text, text) from public, anon, authenticated;
grant execute on function public.set_report_publication(uuid[], text, text) to authenticated;

-- Reviewer RPCs return the private review dataset only after checking the allowlist. This
-- avoids a broad browser SELECT grant that would expose exact coordinates to any Auth user.
create or replace function public.admin_report_page(
  filter_status text default null, filter_barangay text default null,
  filter_from timestamptz default null, filter_to timestamptz default null,
  page_offset integer default 0, page_limit integer default 25
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if filter_status is not null and filter_status not in ('pending', 'verified', 'rejected')
     or page_offset is null or page_offset < 0 or page_limit is null or page_limit not between 1 and 250
     or (filter_from is not null and filter_to is not null and filter_from >= filter_to) then
    raise exception using errcode = '22023', message = 'Invalid report filter';
  end if;

  return (
    with filtered as materialized (
      select r.id, r.barangay, r.lat, r.lng, r.depth, r.note, r.photo_path,
        r.public_lat, r.public_lng, r.location_visibility, r.public_photo_path, r.photo_visibility,
        r.status, r.created_at, r.reviewed_by, r.reviewed_at, r.reject_reason
      from public.reports r
      where (filter_status is null or r.status = filter_status)
        and (filter_barangay is null or r.barangay ilike '%' || filter_barangay || '%')
        and (filter_from is null or r.created_at >= filter_from)
        and (filter_to is null or r.created_at < filter_to)
    ), page as (
      select * from filtered order by created_at desc, id desc offset page_offset limit page_limit
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc, p.id desc) from page p), '[]'::jsonb),
      'count', (select count(*) from filtered)
    )
  );
end;
$$;
revoke all on function public.admin_report_page(text, text, timestamptz, timestamptz, integer, integer)
  from public, anon, authenticated;
grant execute on function public.admin_report_page(text, text, timestamptz, timestamptz, integer, integer)
  to authenticated;

create or replace function public.admin_report_counts() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  return (select jsonb_build_object(
    'pending', count(*) filter (where status = 'pending'),
    'verified', count(*) filter (where status = 'verified'),
    'rejected', count(*) filter (where status = 'rejected')
  ) from public.reports);
end;
$$;
revoke all on function public.admin_report_counts() from public, anon, authenticated;
grant execute on function public.admin_report_counts() to authenticated;

create or replace function flood_private.queue_report_notification() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' then
    insert into public.report_notifications (report_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists queue_report_notification on public.reports;
create trigger queue_report_notification after insert on public.reports
  for each row execute function flood_private.queue_report_notification();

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
  using (bucket_id = 'report-photos' and (
    (select public.is_admin()) or exists (
      select 1 from public.reports r where r.public_photo_path = storage.objects.name
        and r.status = 'verified'
    )
  ));
-- Guard this bucket even when a project already has broader Storage policies for other buckets.
-- A verified status alone is never enough to release a resident photo.
create policy "restrict report photo reads" on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'report-photos' or (select public.is_admin()) or exists (
    select 1 from public.reports r where r.public_photo_path = storage.objects.name
      and r.status = 'verified'
  ));
create policy "restrict report photo inserts" on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'report-photos');
create policy "restrict report photo updates" on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'report-photos') with check (bucket_id <> 'report-photos');
create policy "restrict report photo deletes" on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'report-photos');

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    -- Remove the legacy raw-row publication before adding the safe queue signal.
    if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
               and schemaname = 'public' and tablename = 'reports') then
      alter publication supabase_realtime drop table public.reports;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'report_notifications') then
      alter publication supabase_realtime add table public.report_notifications;
    end if;
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
