-- Reviewer-facing possible-duplicate finder.
-- Intake already rejects a near-identical report submitted twice in quick succession
-- (same duplicate cell + depth). This finder is for the cases that still reach the
-- queue (for example a duplicate submitted later, or from a slightly different pin):
-- it lists other reports near the selected report at the same depth within 24 hours,
-- newest-queue first, without returning the selected report's own coordinates beyond
-- what the reviewer already sees for the candidates themselves.
begin;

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

notify pgrst, 'reload schema';
commit;
