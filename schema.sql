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
alter table public.reports add column if not exists publication_updated_by uuid references auth.users(id);
alter table public.reports add column if not exists publication_updated_at timestamptz;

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
-- Exact submission coordinates, original notes, precise submission times, and original photo
-- paths stay reviewer-only. A verified report receives separate public fields only after a
-- reviewer makes explicit release choices. Existing phase-one releases are reset below so
-- their note and date can receive this additional review.
alter table public.reports add column if not exists public_lat double precision;
alter table public.reports add column if not exists public_lng double precision;
alter table public.reports add column if not exists location_visibility text not null default 'withheld';
alter table public.reports add column if not exists public_photo_path text;
alter table public.reports add column if not exists photo_visibility text not null default 'withheld';
alter table public.reports add column if not exists public_note text;
alter table public.reports add column if not exists note_visibility text not null default 'withheld';
alter table public.reports add column if not exists public_reported_at timestamptz;

-- Store a public reporting day at Manila midnight. The app displays its date only; the exact
-- submission timestamp stays reviewer-only. The fixed zone makes this stable across sessions.
create or replace function flood_private.public_report_day(value timestamptz)
returns timestamptz language sql immutable set search_path = ''
as $$
  select (((value at time zone 'Asia/Manila')::date)::timestamp at time zone 'Asia/Manila')
$$;

-- Earlier location/photo releases did not require a note review or an intentionally rounded
-- public date. Fail closed once during the phase-two upgrade: records with no public day are
-- hidden until an allowlisted reviewer saves fresh release settings. A later schema re-run does
-- not reset phase-two decisions because every released map record has public_reported_at set.
update public.reports
  set location_visibility = 'withheld', public_lat = null, public_lng = null,
      photo_visibility = 'withheld', public_photo_path = null,
      note_visibility = 'withheld', public_note = null, public_reported_at = null
  where status = 'verified' and public_reported_at is null
    and (location_visibility = 'approximate' or photo_visibility = 'public');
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
  (location_visibility = 'withheld' and public_lat is null and public_lng is null and public_reported_at is null)
  or (location_visibility = 'approximate' and public_lat is not null and public_lng is not null
    and public_reported_at = flood_private.public_report_day(created_at))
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
  or (photo_visibility = 'public' and location_visibility = 'approximate'
    and photo_path is not null and public_photo_path = photo_path)
);
alter table public.reports drop constraint if exists reports_note_visibility_check;
alter table public.reports add constraint reports_note_visibility_check check (
  (note_visibility = 'withheld' and public_note is null)
  or (note_visibility = 'original' and note is not null and public_note = note)
  or (note_visibility = 'redacted' and note is not null
    and char_length(btrim(public_note)) between 1 and 500)
);
alter table public.reports drop constraint if exists reports_reject_reason_check;
alter table public.reports add constraint reports_reject_reason_check check (
  reject_reason is null or (status = 'rejected' and char_length(btrim(reject_reason)) between 1 and 500)
);
create index if not exists reports_status_created_at_idx on public.reports (status, created_at desc);
create index if not exists reports_barangay_created_at_idx on public.reports (barangay, created_at desc);
create index if not exists reports_photo_path_idx on public.reports (photo_path) where photo_path is not null;
drop index if exists public.reports_public_map_idx;
create index reports_public_map_idx on public.reports (public_lat, public_lng, public_reported_at desc)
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

-- Durable operator-request records prevent a replayed UUID from dispatching the protected
-- release workflow twice and provide a small server-side rate limit for distinct requests.
-- Keep this audit surface private; the Edge Function uses the service role only after it has
-- independently verified the caller's Auth token, MFA assurance, and allowlist membership.
create table if not exists flood_private.operator_control_requests (
  request_id uuid primary key,
  operator_id uuid not null,
  mode text not null check (mode in ('maintenance', 'deployed')),
  created_at timestamptz not null default now(),
  consumed_at timestamptz
);
alter table flood_private.operator_control_requests add column if not exists consumed_at timestamptz;
create index if not exists operator_control_requests_operator_created_idx
  on flood_private.operator_control_requests (operator_id, created_at desc);
alter table flood_private.operator_control_requests enable row level security;
revoke all on flood_private.operator_control_requests from public, anon, authenticated, service_role;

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

-- Reviewer and operator actions require a verified Supabase MFA session. The AAL claim is
-- signed by Auth and remains available inside security-definer functions, so an allowlist row
-- alone cannot grant private report or deployment access after a password-only sign-in.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "public insert pending" on public.reports;
drop policy if exists "development pending intake" on public.reports;
drop policy if exists "public read verified" on public.reports;
drop policy if exists "admin read all" on public.reports;
drop policy if exists "admin review" on public.reports;
-- A public report exists only after its approximate map location is deliberately released.
-- Aggregates use narrowly shaped security-definer functions below so withheld records still
-- contribute to statistics without exposing individual report rows.
create policy "public read verified" on public.reports for select to anon, authenticated
  using (status = 'verified' and location_visibility = 'approximate');
create policy "admin read all" on public.reports for select to authenticated
  using ((select public.is_admin()));
-- Anonymous and ordinary authenticated browser sessions receive only deliberately released
-- map fields. Original notes and precise submission/review times are not browser-readable.
-- Reviewers obtain the private moderation dataset through checked RPCs.
grant select (id, barangay, public_lat, public_lng, depth, public_note, public_photo_path,
  status, public_reported_at) on public.reports to anon, authenticated;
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
language sql stable security definer set search_path = ''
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

-- Review and publication releases require location, photo, and note decisions. Dropping
-- former signatures prevents an older client from bypassing the phase-two note/date controls.
drop function if exists public.review_reports(uuid[], text, text);
drop function if exists public.review_reports(uuid[], text, text, text, text);
create or replace function public.review_reports(
  report_ids uuid[], new_status text, reason text default null,
  new_location_visibility text default null, new_photo_visibility text default null,
  new_note_visibility text default null, new_public_note text default null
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
  if new_status = 'verified' and new_note_visibility not in ('original', 'redacted', 'withheld') then
    raise exception using errcode = '22023', message = 'Choose whether to publish, redact, or withhold any note';
  end if;
  if new_status = 'verified' and new_photo_visibility = 'public'
     and new_location_visibility <> 'approximate' then
    raise exception using errcode = '22023', message = 'Publish an approximate location before publishing a photo';
  end if;
  if new_status = 'verified' and new_note_visibility = 'redacted' and (
    cardinality(report_ids) <> 1 or new_public_note is null
    or char_length(btrim(new_public_note)) not between 1 and 500
  ) then
    raise exception using errcode = '22023', message = 'Enter a redacted public note of 1 to 500 characters for one report';
  end if;
  if new_status = 'verified' and new_note_visibility <> 'redacted' and new_public_note is not null then
    raise exception using errcode = '22023', message = 'A public note is allowed only with a redacted note decision';
  end if;
  if new_status = 'verified' and new_note_visibility = 'redacted' and not exists (
    select 1 from public.reports where id = any(report_ids) and status = 'pending' and note is not null
  ) then
    raise exception using errcode = '22023', message = 'A redacted public note requires a resident note';
  end if;

  -- Lock in a stable order so overlapping bulk reviews cannot deadlock.
  perform id from public.reports
    where id = any(report_ids) and status = 'pending'
    order by id for update;
  update public.reports
    set status = new_status, reviewed_by = auth.uid(), reviewed_at = clock_timestamp(),
        publication_updated_by = case when new_status = 'verified' then auth.uid() else null end,
        publication_updated_at = case when new_status = 'verified' then clock_timestamp() else null end,
        reject_reason = case when new_status = 'rejected' then btrim(reason) else null end,
        location_visibility = case when new_status = 'verified' then new_location_visibility else location_visibility end,
        public_lat = case when new_status = 'verified' and new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lat) else null end,
        public_lng = case when new_status = 'verified' and new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lng) else null end,
        public_reported_at = case when new_status = 'verified' and new_location_visibility = 'approximate'
          then flood_private.public_report_day(created_at) else null end,
        photo_visibility = case when new_status = 'verified' and new_photo_visibility = 'public'
          and new_location_visibility = 'approximate' and photo_path is not null then 'public' else 'withheld' end,
        public_photo_path = case when new_status = 'verified' and new_photo_visibility = 'public'
          and new_location_visibility = 'approximate' and photo_path is not null then photo_path else null end,
        note_visibility = case when new_status = 'verified' and note is not null
          then new_note_visibility else 'withheld' end,
        public_note = case
          when new_status = 'verified' and note is not null and new_note_visibility = 'original' then note
          when new_status = 'verified' and note is not null and new_note_visibility = 'redacted' then btrim(new_public_note)
          else null
        end
    where id = any(report_ids) and status = 'pending';
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.review_reports(uuid[], text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.review_reports(uuid[], text, text, text, text, text, text) to authenticated;

-- Allow a reviewer to change a fresh, complete public-release decision for one or more
-- verified reports. Redactions are intentionally one report at a time: never reuse a phrase
-- across residents' notes by accident.
drop function if exists public.set_report_publication(uuid[], text, text);
create or replace function public.set_report_publication(
  report_ids uuid[], new_location_visibility text, new_photo_visibility text,
  new_note_visibility text, new_public_note text default null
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
     or new_photo_visibility not in ('public', 'withheld')
     or new_note_visibility not in ('original', 'redacted', 'withheld') then
    raise exception using errcode = '22023', message = 'Choose valid public release settings for 1 to 100 reports';
  end if;
  if new_photo_visibility = 'public' and new_location_visibility <> 'approximate' then
    raise exception using errcode = '22023', message = 'Publish an approximate location before publishing a photo';
  end if;
  if new_note_visibility = 'redacted' and (
    cardinality(report_ids) <> 1 or new_public_note is null
    or char_length(btrim(new_public_note)) not between 1 and 500
  ) then
    raise exception using errcode = '22023', message = 'Enter a redacted public note of 1 to 500 characters for one report';
  end if;
  if new_note_visibility <> 'redacted' and new_public_note is not null then
    raise exception using errcode = '22023', message = 'A public note is allowed only with a redacted note decision';
  end if;
  if new_note_visibility = 'redacted' and not exists (
    select 1 from public.reports where id = any(report_ids) and status = 'verified' and note is not null
  ) then
    raise exception using errcode = '22023', message = 'A redacted public note requires a resident note';
  end if;

  perform id from public.reports
    where id = any(report_ids) and status = 'verified'
    order by id for update;
  update public.reports
    set location_visibility = new_location_visibility,
        publication_updated_by = auth.uid(),
        publication_updated_at = clock_timestamp(),
        public_lat = case when new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lat) else null end,
        public_lng = case when new_location_visibility = 'approximate'
          then flood_private.approximate_coordinate(lng) else null end,
        public_reported_at = case when new_location_visibility = 'approximate'
          then flood_private.public_report_day(created_at) else null end,
        photo_visibility = case when new_photo_visibility = 'public'
          and new_location_visibility = 'approximate' and photo_path is not null then 'public' else 'withheld' end,
        public_photo_path = case when new_photo_visibility = 'public'
          and new_location_visibility = 'approximate' and photo_path is not null then photo_path else null end,
        note_visibility = case when note is not null then new_note_visibility else 'withheld' end,
        public_note = case
          when note is not null and new_note_visibility = 'original' then note
          when note is not null and new_note_visibility = 'redacted' then btrim(new_public_note)
          else null
        end
    where id = any(report_ids) and status = 'verified';
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.set_report_publication(uuid[], text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.set_report_publication(uuid[], text, text, text, text) to authenticated;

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
     or filter_barangay is not null and char_length(filter_barangay) > 60
     or page_offset is null or page_offset < 0 or page_offset > 100000
     or page_limit is null or page_limit not between 1 and 250
     or (filter_from is not null and filter_to is not null and filter_from >= filter_to) then
    raise exception using errcode = '22023', message = 'Invalid report filter';
  end if;

  return (
    with filtered as materialized (
      select r.id, r.barangay, r.lat, r.lng, r.depth, r.note, r.photo_path,
        r.public_lat, r.public_lng, r.location_visibility, r.public_photo_path, r.photo_visibility,
        r.public_note, r.note_visibility, r.public_reported_at,
        r.status, r.created_at, r.reviewed_by, r.reviewed_at, r.publication_updated_by,
        r.publication_updated_at, r.reject_reason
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

-- Permanent report deletion is a one-report reviewer action. The Edge Function must
-- remove the private Storage object through the Storage API before this RPC is called;
-- the exact photo-path comparison prevents a stale detail panel from deleting a row
-- after its media reference changed. Deleting the report row cascades the notification,
-- intake-idempotency, legacy-photo, and public-map references.
-- Remove the earlier user-bearer signature if this baseline is rerun over
-- the first draft of the deletion migration.
drop function if exists public.delete_report(uuid, text, text);
create table if not exists flood_private.report_deletion_log (
  id bigint generated always as identity primary key,
  report_id uuid not null,
  previous_status text not null check (previous_status in ('pending', 'verified', 'rejected')),
  deleted_by uuid not null references auth.users(id) on delete restrict,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  deleted_at timestamptz not null default clock_timestamp()
);
alter table flood_private.report_deletion_log enable row level security;
revoke all on flood_private.report_deletion_log from public, anon, authenticated, service_role;

create or replace function public.delete_report(
  p_report_id uuid,
  p_expected_photo_path text,
  p_reason text,
  p_actor_id uuid
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  target_status text;
  target_photo_path text;
  changed integer;
begin
  -- The Edge Function validates the actor's signed AAL2 session. This RPC is
  -- service-role-only and rechecks that the audit actor is allowlisted.
  if p_actor_id is null or not exists (select 1 from public.admins where user_id = p_actor_id) then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if p_report_id is null or p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception using errcode = '22023', message = 'Enter a deletion reason of 1 to 500 characters';
  end if;
  if p_expected_photo_path is not null and (
    char_length(p_expected_photo_path) <> 77
    or p_expected_photo_path !~ ('^' || p_report_id::text || '/[0-9a-f-]{36}[.]jpg$')
  ) then
    raise exception using errcode = '22023', message = 'The attached photo reference is invalid';
  end if;

  select r.status, r.photo_path
    into target_status, target_photo_path
    from public.reports r
    where r.id = p_report_id
    for update;
  if not found then
    return 0;
  end if;
  if target_photo_path is distinct from p_expected_photo_path then
    raise exception using errcode = '40001', message = 'The report changed while it was being deleted';
  end if;

  insert into flood_private.report_deletion_log (report_id, previous_status, deleted_by, reason)
    values (p_report_id, target_status, p_actor_id, btrim(p_reason));

  delete from public.reports where id = p_report_id;
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.delete_report(uuid, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.delete_report(uuid, text, text, uuid) to service_role;

-- Append-only report audit log (see supabase/audit-log.sql). Captures status and
-- publication-visibility transitions without copying resident notes, exact
-- coordinates, or photo paths into the audit surface.
create table if not exists public.report_audit_log (
  id bigint generated always as identity primary key,
  report_id uuid not null,
  event_type text not null check (event_type in ('report_created', 'report_reviewed', 'publication_changed')),
  actor_id uuid references auth.users(id) on delete set null,
  status_before text,
  status_after text not null,
  location_visibility_before text,
  location_visibility_after text,
  photo_visibility_before text,
  photo_visibility_after text,
  note_visibility_before text,
  note_visibility_after text,
  had_reject_reason boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists report_audit_log_report_idx
  on public.report_audit_log (report_id, created_at desc, id desc);
alter table public.report_audit_log enable row level security;
revoke all on public.report_audit_log from public, anon, authenticated, service_role;
create or replace function public.block_report_audit_mutation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'Report audit log is append-only';
end;
$$;
drop trigger if exists report_audit_log_no_row_mutation on public.report_audit_log;
create trigger report_audit_log_no_row_mutation
  before update or delete on public.report_audit_log
  for each row execute function public.block_report_audit_mutation();
drop trigger if exists report_audit_log_no_truncate on public.report_audit_log;
create trigger report_audit_log_no_truncate
  before truncate on public.report_audit_log
  for each statement execute function public.block_report_audit_mutation();
create or replace function flood_private.record_report_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.report_audit_log (
      report_id, event_type, actor_id, status_before, status_after,
      location_visibility_before, location_visibility_after,
      photo_visibility_before, photo_visibility_after,
      note_visibility_before, note_visibility_after, had_reject_reason
    ) values (
      new.id, 'report_created', auth.uid(), null, new.status,
      null, new.location_visibility,
      null, new.photo_visibility,
      null, new.note_visibility, new.reject_reason is not null
    );
    return new;
  end if;
  if new.status is distinct from old.status
     or new.location_visibility is distinct from old.location_visibility
     or new.photo_visibility is distinct from old.photo_visibility
     or new.note_visibility is distinct from old.note_visibility then
    insert into public.report_audit_log (
      report_id, event_type, actor_id, status_before, status_after,
      location_visibility_before, location_visibility_after,
      photo_visibility_before, photo_visibility_after,
      note_visibility_before, note_visibility_after, had_reject_reason
    ) values (
      new.id,
      case when new.status is distinct from old.status then 'report_reviewed' else 'publication_changed' end,
      auth.uid(), old.status, new.status,
      old.location_visibility, new.location_visibility,
      old.photo_visibility, new.photo_visibility,
      old.note_visibility, new.note_visibility, new.reject_reason is not null
    );
  end if;
  return new;
end;
$$;
drop trigger if exists reports_record_audit on public.reports;
create trigger reports_record_audit
  after insert or update on public.reports
  for each row execute function flood_private.record_report_audit();
create or replace function public.admin_report_audit(
  target_report_id uuid, page_limit integer default 50
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  entries jsonb;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if target_report_id is null or page_limit is null or page_limit not between 1 and 250 then
    raise exception using errcode = '22023', message = 'Invalid report audit request';
  end if;
  select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc, a.id desc), '[]'::jsonb)
    into entries
    from (
      select id, event_type, actor_id, status_before, status_after,
        location_visibility_before, location_visibility_after,
        photo_visibility_before, photo_visibility_after,
        note_visibility_before, note_visibility_after,
        had_reject_reason, created_at
      from public.report_audit_log
      where report_id = target_report_id
      order by created_at desc, id desc
      limit page_limit
    ) a;
  return entries;
end;
$$;
revoke all on function public.admin_report_audit(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.admin_report_audit(uuid, integer) to authenticated;

-- Reviewer possible-duplicate finder (see supabase/report-duplicates.sql).
create or replace function public.admin_possible_duplicates(
  target_report_id uuid, max_results integer default 5
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  t public.reports%rowtype;
  candidates jsonb;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if target_report_id is null or max_results is null or max_results not between 1 and 20 then
    raise exception using errcode = '22023', message = 'Invalid duplicate search request';
  end if;
  select * into t from public.reports where id = target_report_id;
  if not found then
    raise exception using errcode = '22023', message = 'Report not found';
  end if;
  select coalesce(jsonb_agg(to_jsonb(c) order by c.status_rank, c.seconds_apart, c.created_at desc), '[]'::jsonb)
    into candidates
    from (
      select
        r.id, r.barangay, r.lat, r.lng, r.depth, r.note, r.photo_path,
        r.public_lat, r.public_lng, r.location_visibility, r.public_photo_path, r.photo_visibility,
        r.public_note, r.note_visibility, r.public_reported_at,
        r.status, r.created_at, r.reviewed_by, r.reviewed_at, r.publication_updated_by,
        r.publication_updated_at, r.reject_reason,
        round(111320 * sqrt(
          power(r.lat - t.lat, 2)
          + power((r.lng - t.lng) * cos(radians(t.lat)), 2)
        ))::int as distance_m,
        round(abs(extract(epoch from (r.created_at - t.created_at)) / 60))::int as minutes_apart,
        (floor(r.lat / 0.0009) = floor(t.lat / 0.0009)
          and floor(r.lng / 0.0009) = floor(t.lng / 0.0009)) as same_cell,
        case when r.status = 'pending' then 0 else 1 end as status_rank,
        abs(extract(epoch from (r.created_at - t.created_at))) as seconds_apart
      from public.reports r
      where r.id <> t.id
        and r.depth = t.depth
        and r.created_at between t.created_at - interval '24 hours' and t.created_at + interval '24 hours'
        and (
          (floor(r.lat / 0.0009) = floor(t.lat / 0.0009)
            and floor(r.lng / 0.0009) = floor(t.lng / 0.0009))
          or (abs(r.lat - t.lat) <= 0.001 and abs(r.lng - t.lng) <= 0.001)
        )
      order by status_rank, seconds_apart, r.created_at desc
      limit max_results
    ) c;
  return candidates;
end;
$$;
revoke all on function public.admin_possible_duplicates(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.admin_possible_duplicates(uuid, integer) to authenticated;

-- Server-side public-map clusters (see supabase/map-clusters.sql). Only
-- reviewer-released approximate fields are read.
create or replace function public.public_map_clusters(
  p_south double precision, p_west double precision,
  p_north double precision, p_east double precision,
  p_zoom integer,
  p_depth text default null, p_barangay text default null,
  p_from timestamptz default null
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  cell double precision;
  result jsonb;
begin
  if p_south is null or p_west is null or p_north is null or p_east is null
     or p_south < -90 or p_north > 90 or p_west < -180 or p_east > 180
     or p_south >= p_north or p_west >= p_east
     or p_zoom is null or p_zoom not between 0 and 22
     or (p_depth is not null and p_depth not in ('ankle', 'knee', 'waist', 'chest'))
     or (p_barangay is not null and char_length(p_barangay) > 60) then
    raise exception using errcode = '22023', message = 'Invalid map cluster request';
  end if;
  cell := 78.75 / power(2::float8, p_zoom);
  with filtered as (
    select r.*
    from public.reports r
    where r.status = 'verified'
      and r.location_visibility = 'approximate'
      and r.public_lat is not null and r.public_lng is not null
      and r.public_lat between p_south and p_north
      and r.public_lng between p_west and p_east
      and (p_depth is null or r.depth = p_depth)
      and (p_barangay is null or lower(r.barangay) = lower(p_barangay))
      and (p_from is null or r.public_reported_at >= p_from)
  ), cells as (
    select
      floor((public_lat + 90) / cell)::bigint as cy,
      floor((public_lng + 180) / cell)::bigint as cx,
      count(*)::int as report_count,
      avg(public_lat) as center_lat,
      avg(public_lng) as center_lng,
      max(public_reported_at) as latest_at
    from filtered
    group by 1, 2
  ), latest as (
    select distinct on (floor((r.public_lat + 90) / cell), floor((r.public_lng + 180) / cell))
      floor((r.public_lat + 90) / cell)::bigint as cy,
      floor((r.public_lng + 180) / cell)::bigint as cx,
      r.id, r.barangay, r.depth, r.public_note, r.public_photo_path,
      r.public_lat, r.public_lng, r.public_reported_at
    from filtered r
    order by floor((r.public_lat + 90) / cell), floor((r.public_lng + 180) / cell),
      r.public_reported_at desc, r.id desc
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'barangay_count', (select count(distinct barangay) from filtered),
    'top_barangay', (
      select barangay from filtered group by barangay
      order by count(*) desc, barangay asc limit 1
    ),
    'truncated', exists (select 1 from cells offset 1000),
    'clusters', coalesce((
      select jsonb_agg(cluster order by cluster->>'count' desc, cluster->>'latest_at' desc)
      from (
        select jsonb_build_object(
          'id', l.id,
          'barangay', l.barangay,
          'lat', case when c.report_count = 1 then l.public_lat else c.center_lat end,
          'lng', case when c.report_count = 1 then l.public_lng else c.center_lng end,
          'depth', l.depth,
          'note', case when c.report_count = 1 then l.public_note end,
          'photo_path', case when c.report_count = 1 then l.public_photo_path end,
          'created_at', l.public_reported_at,
          'status', 'verified',
          'count', c.report_count,
          'latest_at', c.latest_at
        ) as cluster
        from cells c
        join latest l on l.cy = c.cy and l.cx = c.cx
        order by c.report_count desc, c.latest_at desc
        limit 1000
      ) s
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.public_map_clusters(double precision, double precision, double precision, double precision, integer, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.public_map_clusters(double precision, double precision, double precision, double precision, integer, text, text, timestamptz)
  to anon, authenticated;

-- Durable alert-delivery outbox (see supabase/alert-outbox.sql).
create table if not exists public.alert_outbox (
  report_id uuid primary key references public.reports(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text check (last_error is null or char_length(last_error) between 1 and 80),
  last_attempt_at timestamptz,
  next_attempt_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists alert_outbox_retry_idx
  on public.alert_outbox (next_attempt_at, created_at)
  where status in ('pending', 'sending', 'failed');
alter table public.alert_outbox enable row level security;
revoke all on public.alert_outbox from public, anon, authenticated;
grant select, insert, update on public.alert_outbox to service_role;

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
  if hash is null or hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'invalid_rate_key';
  end if;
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

create or replace function public.claim_operator_request(
  p_operator_id uuid, p_request_id uuid, p_mode text
) returns text language plpgsql security definer set search_path = ''
as $$
declare
  previous_mode text;
  previous_operator uuid;
  recent_count integer;
begin
  if p_operator_id is null or p_request_id is null or p_mode is null
     or p_mode not in ('maintenance', 'deployed') then
    raise exception using errcode = '22023', message = 'invalid_operator_request';
  end if;

  -- Serialize both the operator's rate-limit window and the request UUID. The second lock
  -- makes same-UUID races across two operators resolve as a deterministic conflict instead of
  -- leaking a database unique-violation response.
  perform pg_advisory_xact_lock(hashtextextended('operator-control:' || p_operator_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('operator-request:' || p_request_id::text, 0));

  -- Defense in depth: the Edge Function already checked AAL2 and the allowlist with the
  -- caller's token, but the server-side claim must also reject an unknown or revoked operator
  -- before considering a replay. A request UUID is never an authorization credential.
  if not exists (select 1 from public.admins where user_id = p_operator_id) then
    return 'forbidden';
  end if;

  -- Keep every request ID as an immutable replay tombstone. A request ID must never become
  -- claimable again after an audit-row cleanup, even if an old controller or workflow retries it.

  select operator_id, mode into previous_operator, previous_mode
    from flood_private.operator_control_requests
    where request_id = p_request_id;
  if found then
    if previous_operator = p_operator_id and previous_mode = p_mode then
      return 'replayed';
    end if;
    return 'conflict';
  end if;

  select count(*) into recent_count
    from flood_private.operator_control_requests
    where operator_id = p_operator_id
      and created_at >= clock_timestamp() - interval '15 minutes';
  if recent_count >= 5 then
    return 'rate_limited';
  end if;

  insert into flood_private.operator_control_requests (request_id, operator_id, mode)
    values (p_request_id, p_operator_id, p_mode);
  return 'claimed';
end;
$$;
revoke all on function public.claim_operator_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_operator_request(uuid, uuid, text) to service_role;

-- Consume a claimed request exactly once from the protected deployment workflow. The short
-- validity window prevents a leaked old workflow input from authorizing a later deployment;
-- failed dispatches must receive a new operator request rather than replaying a proof.
create or replace function public.consume_operator_request(
  p_request_id uuid, p_mode text
) returns text language plpgsql security definer set search_path = ''
as $$
declare
  consumed_id uuid;
begin
  if p_request_id is null or p_mode is null or p_mode not in ('maintenance', 'deployed') then
    raise exception using errcode = '22023', message = 'invalid_operator_request';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('operator-request:' || p_request_id::text, 0));
  update flood_private.operator_control_requests
    set consumed_at = clock_timestamp()
    where request_id = p_request_id and mode = p_mode and consumed_at is null
      and created_at >= clock_timestamp() - interval '1 hour'
    returning request_id into consumed_id;
  if consumed_id is null then
    return 'unavailable';
  end if;
  return 'consumed';
end;
$$;
revoke all on function public.consume_operator_request(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_operator_request(uuid, text) to service_role;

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
    if error_message = 'report_barangay_mismatch' then
      return 'barangay_mismatch';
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
        and r.status = 'verified' and r.location_visibility = 'approximate'
        and r.photo_visibility = 'public'
    )
  ));
-- Guard this bucket even when a project already has broader Storage policies for other buckets.
-- A verified status alone is never enough to release a resident photo.
create policy "restrict report photo reads" on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'report-photos' or (select public.is_admin()) or exists (
    select 1 from public.reports r where r.public_photo_path = storage.objects.name
      and r.status = 'verified' and r.location_visibility = 'approximate'
      and r.photo_visibility = 'public'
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
