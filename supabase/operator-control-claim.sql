-- Repair migration for an existing deployment that already has schema.sql but is
-- missing the operator-control replay/rate-limit/one-time consumption boundary.
--
-- Run as the database owner with ON_ERROR_STOP enabled before deploying the matching
-- operator-control Edge Function. This script is intentionally idempotent and does not
-- create an administrator, dispatch a workflow, or change Auth settings.

begin;

create schema if not exists flood_private;
revoke all on schema flood_private from public, anon, authenticated, service_role;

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

  -- Serialize both the operator rate-limit window and the request UUID. This makes
  -- concurrent reuse deterministic instead of exposing a unique-violation response.
  perform pg_advisory_xact_lock(hashtextextended('operator-control:' || p_operator_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('operator-request:' || p_request_id::text, 0));

  -- The Edge Function verifies the caller's signed MFA claim and allowlist membership;
  -- repeat the allowlist check here so a request UUID is never an authorization token.
  if not exists (select 1 from public.admins where user_id = p_operator_id) then
    return 'forbidden';
  end if;

  -- Retain enough history to reject useful replays without growing the audit table forever.
  delete from flood_private.operator_control_requests
    where created_at < clock_timestamp() - interval '90 days';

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

revoke all on function public.claim_operator_request(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_operator_request(uuid, uuid, text)
  to service_role;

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
revoke all on function public.consume_operator_request(uuid, text)
  from public, anon, authenticated;
grant execute on function public.consume_operator_request(uuid, text)
  to service_role;

notify pgrst, 'reload schema';
commit;
