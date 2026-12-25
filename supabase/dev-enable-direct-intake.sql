-- Optional isolated development database only. Hosted intake uses submit-report instead.
-- Rerun schema.sql to close this direct route before enabling the Edge intake.
-- The explicit session flag prevents an accidental SQL-editor paste from silently opening
-- anonymous intake. Set it only in the same private development session before running this file:
--   set ppfm.allow_direct_intake = 'true';
begin;

do $$
begin
  if current_setting('ppfm.allow_direct_intake', true) is distinct from 'true' then
    raise exception using
      errcode = '42501',
      message = 'Direct intake is disabled. Set ppfm.allow_direct_intake to true in this development session only.';
  end if;
end;
$$;
drop policy if exists "development pending intake" on public.reports;
grant insert (id, barangay, lat, lng, depth, note) on public.reports to anon;
create policy "development pending intake" on public.reports for insert to anon
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null
    and reject_reason is null and photo_path is null);
commit;
