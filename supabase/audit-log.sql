-- Append-only report audit log.
-- Records who changed a report's review/publication state and when, without copying
-- resident notes, exact coordinates, or photo paths into the audit surface. The
-- trigger captures every INSERT and every status/visibility UPDATE on public.reports,
-- so review_reports and set_report_publication are covered without changing their bodies.
-- Historical rows predating this migration have no audit entries; their existing
-- reviewed_by/publication_updated_* fields remain the only record.
begin;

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

notify pgrst, 'reload schema';
commit;
