-- Read-only retention preview for an authorized database operator.
-- This file performs no INSERT, UPDATE, DELETE, TRUNCATE, or Storage mutation.
-- Run it against staging first and save the result in the authorized operations record.

with report_expiry as (
  select
    r.id,
    r.status,
    r.created_at,
    r.reviewed_at,
    case
      when r.status = 'pending' then r.created_at + interval '30 days'
      when r.status = 'rejected' then coalesce(r.reviewed_at, r.created_at) + interval '30 days'
      when r.status = 'verified' then r.created_at + interval '24 months'
    end as expires_at,
    r.photo_path,
    r.public_photo_path
  from public.reports r
), report_summary as (
  select
    count(*) filter (where expires_at <= clock_timestamp()) as expired_reports,
    count(*) filter (where expires_at <= clock_timestamp() and photo_path is not null) as expired_private_media,
    count(*) filter (where expires_at <= clock_timestamp() and public_photo_path is not null) as expired_public_media,
    count(*) filter (where expires_at > clock_timestamp() or expires_at is null) as retained_reports
  from report_expiry
), queue_summary as (
  select
    (select count(*) from public.report_notifications) as notification_rows,
    (select count(*) from flood_private.intake_requests) as idempotency_rows,
    (select count(*) from flood_private.report_ip_limits
      where window_start < clock_timestamp() - interval '2 hours') as stale_rate_limit_rows,
    (select count(*) from flood_private.legacy_report_photos) as legacy_photo_rows
)
select jsonb_build_object(
  'as_of', clock_timestamp(),
  'policy', jsonb_build_object(
    'pending_days', 30,
    'rejected_days', 30,
    'verified_months', 24,
    'orphan_media_grace_hours', 24,
    'idempotency_hours', 24,
    'rate_limit_hours', 2
  ),
  'reports', (select to_jsonb(report_summary) from report_summary),
  'queues_and_legacy', (select to_jsonb(queue_summary) from queue_summary)
) as retention_preview;

-- Candidate paths are intentionally separate from the summary so an operator can compare them
-- with private Storage results before any destructive API call. Do not paste this output into a
-- browser, issue, or resident-facing log.
with report_expiry as (
  select
    r.id,
    r.status,
    r.created_at,
    r.reviewed_at,
    case
      when r.status = 'pending' then r.created_at + interval '30 days'
      when r.status = 'rejected' then coalesce(r.reviewed_at, r.created_at) + interval '30 days'
      when r.status = 'verified' then r.created_at + interval '24 months'
    end as expires_at,
    r.photo_path,
    r.public_photo_path
  from public.reports r
)
select id, status, expires_at, photo_path, public_photo_path
from report_expiry
where expires_at <= clock_timestamp()
order by expires_at, id;
