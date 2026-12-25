-- Idempotent repair migration for an existing deployment whose privacy-release
-- functions predate publication audit fields. Run as the database owner with
-- ON_ERROR_STOP enabled before deploying the matching reviewer frontend.
-- This file changes only the database contract; it does not create an admin,
-- publish a report, or activate a hosted deployment.
begin;

alter table public.reports add column if not exists publication_updated_by uuid references auth.users(id);
alter table public.reports add column if not exists publication_updated_at timestamptz;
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

notify pgrst, 'reload schema';
commit;
