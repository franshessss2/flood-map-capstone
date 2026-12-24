-- Apply after schema.sql. The verified-count aggregate runs under a narrowly shaped
-- security-definer boundary so withheld reports contribute without making individual rows public.
-- Flood-prone cells run through a narrowly shaped definer boundary: they read only released
-- approximate coordinates and return aggregate cells, never raw report fields.
begin;

create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with verified as (
    select barangay, depth, (created_at at time zone 'Asia/Manila')::date as day,
      created_at >= date_trunc('milliseconds', now()) - interval '720 hours' as recent
    from public.reports
    where status = 'verified'
  ), counts as (
    select barangay, depth, day, count(*) as total, count(*) filter (where recent) as recent
    from verified
    group by grouping sets ((barangay), (depth), (day))
  )
  select jsonb_build_object(
    'by_barangay', coalesce(
      jsonb_agg(jsonb_build_array(barangay, recent) order by barangay) filter (where barangay is not null and recent > 0),
      '[]'::jsonb
    ),
    'by_depth', coalesce(
      jsonb_agg(jsonb_build_array(depth, total) order by depth) filter (where depth is not null),
      '[]'::jsonb
    ),
    'by_day', coalesce(
      jsonb_agg(jsonb_build_array(to_char(day, 'YYYY-MM-DD'), total) order by day) filter (where day is not null),
      '[]'::jsonb
    )
  )
  from counts
$$;

create or replace function public.prone_cells(
  min_reports integer default 3, days integer default 90, cell_size double precision default 0.005
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  current_ms timestamptz := date_trunc('milliseconds', now());
begin
  if min_reports is null or min_reports not between 2 and 100
    or days is null or days not between 1 and 365
    or cell_size is null or cell_size not between 0.001 and 0.05 then
    raise exception using errcode = '22023', message = 'Invalid flood-prone cell parameters';
  end if;

  return (
    with points as (
      -- Use only reviewer-released, grid-snapped coordinates. Reports whose locations are
      -- withheld must not influence a public map layer or disclose their raw position.
      select public_lat as lat, public_lng as lng,
        public_lat / cell_size as lat_index, public_lng / cell_size as lng_index
      from public.reports
      where status = 'verified' and location_visibility = 'approximate'
        and public_lat is not null and public_lng is not null
        and created_at >= current_ms - days * interval '24 hours'
        and created_at < current_ms + interval '1 millisecond'
    ), cells as (
      -- Match JavaScript Math.round exactly at half-cell ties.
      select floor(lat_index) + (lat_index - floor(lat_index) >= 0.5)::integer as lat_cell,
        floor(lng_index) + (lng_index - floor(lng_index) >= 0.5)::integer as lng_cell,
        avg(lat) as lat, avg(lng) as lng, count(*) as report_count
      from points
      group by 1, 2
      having count(*) >= min_reports
    )
    select coalesce(jsonb_agg(jsonb_build_object('lat', lat, 'lng', lng, 'count', report_count)
      order by lat_cell, lng_cell), '[]'::jsonb)
    from cells
  );
end;
$$;

revoke all on function public.public_stats(), public.prone_cells(integer, integer, double precision)
  from public, anon, authenticated;
grant execute on function public.public_stats(), public.prone_cells(integer, integer, double precision)
  to anon, authenticated;

notify pgrst, 'reload schema';
commit;
