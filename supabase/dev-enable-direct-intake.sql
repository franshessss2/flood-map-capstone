-- Optional isolated development database only. Hosted intake uses submit-report instead.
-- Rerun schema.sql to close this direct route before enabling the Edge intake.
begin;
drop policy if exists "development pending intake" on public.reports;
grant insert (id, barangay, lat, lng, depth, note) on public.reports to anon;
create policy "development pending intake" on public.reports for insert to anon
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null
    and reject_reason is null and photo_path is null);
commit;
