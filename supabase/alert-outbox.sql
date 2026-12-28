-- Durable alert-delivery outbox for the optional admin-alert email path.
-- admin-alert records one row per report before calling the mail provider and marks
-- the outcome afterwards, so a provider failure or a function restart is visible and
-- retryable instead of being lost. This file creates storage only; it does not deploy
-- the function, configure a database webhook, or set any mail secret.
begin;

create table if not exists public.alert_outbox (
  report_id uuid primary key references public.reports(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text check (last_error is null or char_length(last_error) between 1 and 80),
  last_attempt_at timestamptz,
  next_attempt_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists alert_outbox_retry_idx
  on public.alert_outbox (next_attempt_at, created_at)
  where status in ('pending', 'sending', 'failed');

alter table public.alert_outbox enable row level security;
revoke all on public.alert_outbox from public, anon, authenticated;
grant select, insert, update on public.alert_outbox to service_role;

notify pgrst, 'reload schema';
commit;
