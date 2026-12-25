-- Run with psql -v ON_ERROR_STOP=1 on a fresh test database. Inserts roll back.
begin;
set local time zone 'America/New_York';

do $$
begin
  if exists (select 1 from public.reports) then
    raise exception 'Aggregation tests require an empty reports table';
  end if;
  perform set_config('ppfm.aggregation_fixture', $fixture$
{
  "options": {"cellSize": 0.005, "minReports": 3, "days": 90},
  "rows": [
    {"barangay":"San Manuel","lat":9.7775,"lng":118.7603,"depth":"ankle","status":"verified","offset_ms":-7776000000},
    {"barangay":"San Manuel","lat":9.778,"lng":118.7604,"depth":"knee","status":"verified","offset_ms":-172800000},
    {"barangay":"San Manuel","lat":9.7785,"lng":118.7605,"depth":"waist","status":"verified","offset_ms":-604800000},
    {"barangay":"San Manuel","lat":9.778,"lng":118.7604,"depth":"knee","status":"verified","offset_ms":-7776000001},
    {"barangay":"San Manuel","lat":9.778,"lng":118.7604,"depth":"ankle","status":"verified","offset_ms":1},
    {"barangay":"San Manuel","lat":9.777499,"lng":118.7604,"depth":"knee","status":"verified","offset_ms":-172800000},
    {"barangay":"Unverified fixture","lat":9.778,"lng":118.7604,"depth":"chest","status":"pending","offset_ms":-259200000},
    {"barangay":"Unverified fixture","lat":9.778,"lng":118.7604,"depth":"chest","status":"rejected","offset_ms":-259200000},
    {"barangay":"San Manuel","lat":9.778,"lng":118.7604,"depth":"chest","status":"verified","created_at":"2000-01-01T15:59:59.999Z"},
    {"barangay":"San Manuel","lat":9.778,"lng":118.7604,"depth":"chest","status":"verified","created_at":"2000-01-01T16:00:00.000Z"}
  ],
  "expected_cells": [{"lat":9.778,"lng":118.7604,"count":3}]
}
$fixture$, true);
end
$$;

insert into public.reports (
  barangay, lat, lng, public_lat, public_lng, location_visibility, public_reported_at,
  depth, status, created_at, note
)
select barangay, lat, lng,
  case when status = 'verified' then lat end,
  case when status = 'verified' then lng end,
  case when status = 'verified' then 'approximate' else 'withheld' end,
  case when status = 'verified' then flood_private.public_report_day(submitted_at) end,
  depth, status, submitted_at, 'Local aggregation fixture'
from (
  select fixture.*, coalesce(created_at, date_trunc('milliseconds', now()) + offset_ms * interval '1 millisecond') as submitted_at
  from jsonb_to_recordset(current_setting('ppfm.aggregation_fixture')::jsonb -> 'rows') as fixture (
    barangay text, lat double precision, lng double precision, depth text, status text,
    created_at timestamptz, offset_ms bigint
  )
) as fixture;

-- A conspicuously long unverified review time catches accidental inclusion in the
-- public metric. Only verified reports contribute to the expected two-hour mean.
update public.reports set reviewed_at = created_at + interval '2 hours' where status = 'verified';
update public.reports set reviewed_at = created_at + interval '720 hours' where status <> 'verified';

set local role anon;

do $$
declare
  stats jsonb := public.public_stats();
  metrics jsonb := public.report_metrics();
  cells jsonb := public.prone_cells();
  rounded jsonb;
  expected jsonb := current_setting('ppfm.aggregation_fixture')::jsonb -> 'expected_cells';
  sample record;
begin
  if stats -> 'by_barangay' is distinct from '[["San Manuel",4]]'::jsonb
    or stats -> 'by_depth' is distinct from '[["ankle",2],["chest",2],["knee",3],["waist",1]]'::jsonb
    or not coalesce(stats -> 'by_day' @> '[["2000-01-01",1],["2000-01-02",1]]'::jsonb, false)
    or (select count(*) from jsonb_object_keys(stats)) <> 3 then
    raise exception 'Verified-only counts or Manila days differ: %', stats;
  end if;
  if (metrics ->> 'verified')::integer is distinct from 8
    or (metrics ->> 'average_hours')::numeric is distinct from 2::numeric
    or metrics ? 'total' or metrics ? 'reviewed'
    or (select count(*) from jsonb_object_keys(metrics)) <> 2 then
    raise exception 'Public metrics exposed anything besides verified-report aggregates: %', metrics;
  end if;

  select jsonb_agg(jsonb_build_object('lat', round((cell->>'lat')::numeric, 10),
    'lng', round((cell->>'lng')::numeric, 10), 'count', cell->'count'))
  into rounded from jsonb_array_elements(cells) as cell;
  if rounded is distinct from expected then
    raise exception 'Unexpected cell output at the inclusive 90-day cutoff or half-cell tie: %', cells;
  end if;
  if public.prone_cells(4, 90, 0.005) is distinct from '[]'::jsonb
    or public.prone_cells(3, 89, 0.005) is distinct from '[]'::jsonb then
    raise exception 'Cells below the requested threshold leaked';
  end if;

  for sample in select * from (values
    (1, 90, 0.005::double precision), (101, 90, 0.005), (3, 0, 0.005), (3, 366, 0.005),
    (3, 90, 0), (3, 90, 0.051), (3, 90, 'NaN'::double precision),
    (3, 90, 'Infinity'::double precision), (3, 90, null)
  ) as inputs(minimum, days, size) loop
    begin
      perform public.prone_cells(sample.minimum, sample.days, sample.size);
      raise exception 'The cell function accepted invalid parameters: %', sample;
    exception when invalid_parameter_value then
      null;
    end;
  end loop;

  if exists (select id from public.reports where status <> 'verified')
    or has_column_privilege('public.reports', 'lat', 'SELECT')
    or has_column_privilege('public.reports', 'lng', 'SELECT')
    or has_column_privilege('public.reports', 'photo_path', 'SELECT')
    or has_column_privilege('public.reports', 'note', 'SELECT')
    or has_column_privilege('public.reports', 'created_at', 'SELECT')
    or has_column_privilege('public.reports', 'reviewed_at', 'SELECT')
    or not has_column_privilege('public.reports', 'public_lat', 'SELECT')
    or not has_column_privilege('public.reports', 'public_lng', 'SELECT')
    or not has_column_privilege('public.reports', 'public_note', 'SELECT')
    or not has_column_privilege('public.reports', 'public_reported_at', 'SELECT')
    or has_function_privilege('public.review_reports(uuid[],text,text,text,text,text,text)', 'EXECUTE')
    or has_function_privilege('public.set_report_publication(uuid[],text,text,text,text)', 'EXECUTE')
    or has_function_privilege('public.admin_report_page(text,text,timestamp with time zone,timestamp with time zone,integer,integer)', 'EXECUTE')
    or has_function_privilege('public.report_request_status(uuid,text)', 'EXECUTE')
    or has_function_privilege('public.insert_resident_report(uuid,text,text,double precision,double precision,text,text,text)', 'EXECUTE')
    or has_function_privilege('public.claim_operator_request(uuid,uuid,text)', 'EXECUTE')
    or has_function_privilege('public.consume_operator_request(uuid,text)', 'EXECUTE') then
    raise exception 'Anonymous access exceeded public report permissions';
  end if;
end
$$;

reset role;

-- Request claims are tested through the only role allowed to call the RPC. A replay is bound
-- to both the authenticated operator UUID and the selected mode; neither a second operator nor
-- a mode change may reuse the original UUID, and five distinct requests exhaust the window.
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'operator-one@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'operator-two@example.test');
insert into public.admins (user_id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('33333333-3333-4333-8333-333333333333');
set local role service_role;
do $$
declare
  first_id uuid := '22222222-2222-4222-8222-222222222222';
  operator_one uuid := '11111111-1111-4111-8111-111111111111';
  operator_two uuid := '33333333-3333-4333-8333-333333333333';
begin
  if public.claim_operator_request(operator_one, first_id, 'maintenance') <> 'claimed'
    or public.claim_operator_request(operator_one, first_id, 'maintenance') <> 'replayed'
    or public.consume_operator_request(first_id, 'maintenance') <> 'consumed'
    or public.consume_operator_request(first_id, 'maintenance') <> 'unavailable'
    or public.claim_operator_request(operator_one, first_id, 'deployed') <> 'conflict'
    or public.claim_operator_request(operator_two, first_id, 'maintenance') <> 'conflict'
    or public.claim_operator_request(operator_one, '44444444-4444-4444-8444-444444444444', 'deployed') <> 'claimed'
    or public.consume_operator_request('44444444-4444-4444-8444-444444444444', 'maintenance') <> 'unavailable'
    or public.consume_operator_request('44444444-4444-4444-8444-444444444444', 'deployed') <> 'consumed'
    or public.consume_operator_request('44444444-4444-4444-8444-444444444444', 'deployed') <> 'unavailable'
    or public.claim_operator_request(operator_one, '55555555-5555-4555-8555-555555555555', 'maintenance') <> 'claimed'
    or public.claim_operator_request(operator_one, '66666666-6666-4666-8666-666666666666', 'deployed') <> 'claimed'
    or public.claim_operator_request(operator_one, '77777777-7777-4777-8777-777777777777', 'maintenance') <> 'claimed'
    or public.claim_operator_request(operator_one, '88888888-8888-4888-8888-888888888888', 'deployed') <> 'rate_limited' then
    raise exception 'Operator request replay, binding or rate limit contract failed';
  end if;
end
$$;
reset role;

-- The function's verified filter must also apply to callers that can see unverified rows.
do $$
declare
  metrics jsonb := public.report_metrics();
begin
  if public.public_stats() -> 'by_barangay' is distinct from '[["San Manuel",4]]'::jsonb
    or (public.prone_cells() -> 0 ->> 'count')::integer is distinct from 3
    or (metrics ->> 'verified')::integer is distinct from 8
    or (metrics ->> 'average_hours')::numeric is distinct from 2::numeric
    or metrics ? 'total' or metrics ? 'reviewed' then
    raise exception 'Aggregation exposed unverified rows to the database owner';
  end if;
end
$$;

select 'Verified-only statistics and metrics, Manila days, exact 90-day cutoff, thresholds and anon permissions passed'
  as aggregation_test;
rollback;
