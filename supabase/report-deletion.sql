-- Controlled one-report deletion for an allowlisted AAL2 reviewer.
-- The browser must remove any attached Storage object through the protected
-- admin-delete-report Edge Function before this database function removes the
-- report row. Keep the deletion log free of resident notes, coordinates, and
-- photo paths so permanent deletion still leaves only an accountability record.
begin;

create schema if not exists flood_private;
revoke all on schema flood_private from public, anon, authenticated, service_role;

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

-- Remove the earlier user-bearer signature if this repair follows the first
-- draft of the migration; only the service-role-only RPC may delete after cleanup.
drop function if exists public.delete_report(uuid, text, text);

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
  -- Only the protected Edge Function can invoke this RPC. It has already
  -- validated the actor's signed AAL2 session; the allowlist check here keeps
  -- the audit actor constrained even for a server-side caller.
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

notify pgrst, 'reload schema';
commit;
