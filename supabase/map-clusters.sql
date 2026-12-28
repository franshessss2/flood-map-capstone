-- Server-side public-map clusters.
-- Returns the same grid-cell grouping the browser previously computed from every
-- fetched report (56 CSS px cells at the current zoom), plus overall totals for the
-- filtered viewport. Only reviewer-released approximate fields are read, exactly like
-- the existing public PostgREST select: verified rows with an approximate public
-- location. No exact coordinates, raw notes, or private photo paths are returned;
-- the representative fields below are the public aliases (public_lat/public_lng as
-- lat/lng for singletons, public_note, public_photo_path, public_reported_at).
begin;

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
  -- 56px cells: 360 degrees over 256 * 2^zoom pixels.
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

notify pgrst, 'reload schema';
commit;
