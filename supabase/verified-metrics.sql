-- Apply to existing projects after schema.sql. This replaces the former public
-- approval-rate aggregate, which exposed pending/rejected report volume.
begin;

create or replace function public.report_metrics() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with verified as (
    select created_at, reviewed_at
    from public.reports
    where status = 'verified'
  )
  select jsonb_build_object(
    'verified', count(*),
    'average_hours', round((avg(extract(epoch from reviewed_at - created_at) / 3600)
      filter (where reviewed_at >= created_at))::numeric, 2)
  ) from verified
$$;
revoke all on function public.report_metrics() from public, anon, authenticated;
grant execute on function public.report_metrics() to anon, authenticated;

notify pgrst, 'reload schema';
commit;
