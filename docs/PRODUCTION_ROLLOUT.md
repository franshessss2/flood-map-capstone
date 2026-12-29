# Production rollout checklist

## Hosted hardening status

This document is a rollout gate, not a live status feed. Source files, database migrations, and deployed
Edge Function bundles can drift; a green source test does not prove that the connected Supabase project
has the matching contract. The pre-repair read-only audit found that the hosted `operator-control` bundle
was older than the repository contract and that `public.claim_operator_request` plus
`flood_private.operator_control_requests` were absent. A controlled repair subsequently applied the
claim/consumption SQL and deployed the matching `operator-control` and `deployment-verify` bundles; a
separate read-only verification confirmed the table, both RPCs, and both active functions. This is not a
production activation: no Pages workflow was triggered, and the hosted `admin-alert` function plus its
optional email path remain inactive. Re-run the required hosted checks below before using the controller
or enabling anonymous reporting.

**2026-12-28 update:** PR #62 deployed the matching `admin-photo` reviewer-photo proxy, the protected Pages release for merge commit `7f1c172cc83f09aa385a976a4a5923a29518daea` succeeded, and a live Masikap report completed submit → reviewer preview → explicit release → public-map photo display. The idempotent `supabase/publication-audit.sql` migration was also applied to the hosted project after its RPC bodies were diffed identical to `schema.sql`, and a rolled-back simulation proved later release changes record `publication_updated_by`/`publication_updated_at`. This verifies those hosted contracts at that date; it does not waive the remaining checks below (Auth hardening, retention activation, alerting, operator-controller exercise, outside-boundary rejection, and similar release evidence).

Before treating the project as ready, independently verify that:

- the boundary, privacy, aggregation, and operator-claim SQL is applied;
- `to_regclass('flood_private.operator_control_requests')`,
  `to_regprocedure('public.claim_operator_request(uuid,uuid,text)')`, and
  `to_regprocedure('public.consume_operator_request(uuid,text)')` are non-null;
- the deployed `operator-control` source includes the claim/replay/rate-limit/HMAC-proof path;
- the deployed `deployment-verify` function consumes each claim exactly once;
- the deployed `admin-photo` function is ACTIVE and matches this branch (origin allowlist, reviewer bearer/AAL2 plus `is_admin()` check, exact `photo_path` match, bounded JPEG proxy, private bucket unchanged);
- `publication_updated_by` and `publication_updated_at` exist on `public.reports`, and a harmless rolled-back or staging `set_report_publication` call records both audit fields;
- the live Edge Function list and alert configuration match the notification design;
- each allowlisted Auth user has an appropriate verified TOTP factor and the hosted password,
  notification, session, and recovery policies meet the requirements below.

No source check, local build, connector read, or APK installation performs a hosted deployment,
changes Auth, creates an administrator, or activates a Pages mode.

The frontend source is configured for the shared Supabase project and approved web origin:

- Supabase project: `lhpshpcdoxcaxpmanosr`
- Web origin: `https://flood-map-capstone.pages.dev`

The protected Pages workflow intentionally pins `PPFM_CLAIM_VERIFY_URL` to
`https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/deployment-verify`; it is not a
workflow input and must not become one. Before activation, verify that this URL belongs to the
same Supabase project named above and that its deployed bundle matches this branch. A project
migration requires a coordinated, reviewed update to this workflow and the other project-bound
frontend/controller configuration; changing only the URL is not a valid deployment.

The public map, statistics, advisories, and reviewer UI use that shared service. **Do not enable anonymous reporting broadly yet:** the Dec 28 Masikap test proves the hosted intake path can work end to end, but broad enablement still requires the release evidence below; until then the application should continue to fail closed outside controlled testing.

## Build and publish the exact static release

1. Start from the approved release commit and install the pinned Node.js version (`24.23.0`).
2. Run `npm ci`, `npm run lint`, `npm test`, and `npm run build`. Treat a failed check as a release blocker.
3. Publish the generated `publish/` directory, not an ad-hoc collection of source files. It contains the required documents and self-hosted assets: `index.html`, `intro.html`, `_headers`, `_redirects`, `runtime-mode.json`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `data/`, `icons/`, and `vendor/`.
4. For an approved maintenance activation, confirm the generated `_redirects` routes the hosted public entry points to the maintenance document with fixed map/orientation handoff markers, `runtime-mode.json` is no-store, and already-open map or orientation tabs are redirected by the mode guard. Confirm an already-open maintenance document returns to the allowlisted `/map` or orientation route after deployment. A deployed build must retain the `/map /index.html 200` rewrite. `/map` and `index.html#admin` remain direct/reloadable application routes when deployed; **How it works** still opens the orientation page; and the PPFM artwork appears in the header, orientation page, browser icon, and installed PWA icon.
5. Confirm the Pages response retains the restrictive `_headers` CSP. The source repository contains no Cloudflare account credentials or direct-upload token, so the Pages project owner must perform or authorize the deployment.

## Operator-owned prerequisites

1. Apply `schema.sql`, `supabase/city-boundary.sql`, `supabase/aggregation.sql`, and `supabase/verified-metrics.sql` with an owner PostgreSQL connection. For an existing project that already has the privacy-release schema but lacks the publication audit fields, apply the idempotent `supabase/publication-audit.sql` migration before deploying the matching frontend. For an existing project whose schema predates report deletion, also apply `supabase/report-deletion.sql` as the database owner and verify `flood_private.report_deletion_log` and `public.delete_report(uuid,text,text,uuid)` before deploying `admin-delete-report`. The deletion RPC is service-role-only so a browser cannot bypass the Edge Function's Storage-first order. On existing deployments also apply `supabase/audit-log.sql` (append-only report audit), `supabase/report-duplicates.sql` (reviewer duplicate finder), `supabase/map-clusters.sql` (server map clusters), and `supabase/alert-outbox.sql` (durable alert attempts) before deploying the matching frontend or function. The boundary SQL is large; use the direct/session-pooler `psql` process described in `supabase/README.md`, not a browser-console paste. The metrics patch must be applied to remove the former public approval-rate aggregate, which could reveal pending/rejected report volume. The schema also fails closed for privacy: exact coordinates, original notes, precise submission times, and original photo paths become reviewer-only. Existing phase-one public releases are hidden until an allowlisted reviewer makes a fresh location, note, and photo release decision. Verify `flood_private.report_city_boundary` and `flood_private.report_barangay_boundaries` exist, the `reports_city_boundary`, `reports_barangay_boundary`, and `reports_public_city_boundary` triggers are installed, a mismatched barangay is rejected by `insert_resident_report`, and a test point outside Puerto Princesa returns `outside`. The `public.is_admin()` function must require a signed `aal2` session; the publication audit migration must make later release changes record `auth.uid()` and server time.
2. In Cloudflare Turnstile, create a site for exactly `flood-map-capstone.pages.dev` and configure the `submit_report` action. Put the public site key in `js/config.js`; keep the secret out of the repository. The Arena/local preview cannot use this hostname-bound production key; its report screen links to the approved published site instead of bypassing the check.
3. Generate independent `IP_HASH_KEY`, `REPORT_WEBHOOK_SECRET`, and `GITHUB_DISPATCH_PROOF` values, then create the required Edge secrets: `APP_ORIGINS`, `TURNSTILE_SECRET_KEY`, `IP_HASH_KEY`, `REPORT_WEBHOOK_SECRET`, `GITHUB_DISPATCH_PROOF`, and, only if email alerts are desired, the documented Resend settings. The proof secret must be identical in `operator-control` and `deployment-verify`, must never be put in GitHub Actions, and must not be reused for another purpose.
4. Deploy `submit-report` with JWT verification disabled only because it independently verifies Turnstile, origin, rate limit, request idempotency, and the database RPC. Deploy `public-photo` with JWT verification disabled only because it independently verifies the origin, exact object path, and database release before proxying a JPEG. Deploy `admin-photo` with JWT verification disabled only because it independently verifies the origin, the caller's AAL2 reviewer session and allowlist membership, and the exact attached object path before proxying a pending report's JPEG for moderation preview. Deploy `admin-delete-report` with JWT verification disabled only because it independently validates the caller's bearer token, AAL2 allowlist access, selected report/photo reference, Storage-first cleanup, and reviewer-only deletion RPC; never expose a direct Storage delete route to the browser. The default reviewer notification path is the authenticated Realtime queue and pending dashboard; do not list email as available unless the optional `admin-alert` function, mail secrets, webhook, and HST-09 have all passed. Apply the operator claim repair SQL or full schema first, then deploy the matching `operator-control` and `deployment-verify` bundles with the proof secret; do not enable the controller until both functions and `consume_operator_request` are verified together.
5. Verify each Supabase Auth user matches an existing `public.admins` allowlist row. The private master controller can start a one-time TOTP enrollment for an authenticated account with no verified factor; the operator must add the displayed setup key to an authenticator app and submit the current code. Do not add an unreviewed administrator automatically. Test a password-only reviewer token and confirm `public.is_admin()` returns false; after a successful MFA challenge, confirm it returns true for the allowlisted account.
6. In Supabase Auth, enforce a minimum reviewer password length of **12 characters**, keep TOTP MFA enabled, and enable the password-changed notification email. Enable breached-password screening (`password_hibp_enabled`) where the plan allows it. **FREE-plan exception (verified on the hosted project 2026-12-28):** breached-password screening is available on Pro plans and above; the dashboard rejects saving it on the current FREE project, so leave it disabled and record the exception (see HST-06c in [TEST_CASES.md](TEST_CASES.md)) instead of upgrading solely for this check. These are server-side controls: the recovery form repeats the password minimum for immediate feedback but cannot replace the hosted Auth policy.
7. In the hosted Auth session settings, the target is `sessions_inactivity_timeout` **30 minutes** and `sessions_timebox` **12 hours**. The checked-in `[auth.sessions]` block in `supabase/config.toml` keeps local Auth parity but does not change the hosted project by itself; read the hosted values back after applying them. **FREE-plan exception (verified 2026-12-28):** configuring user sessions is Pro-and-above only — the dashboard disables Save and both hosted values remain `0` (never). That zero is an accepted exception only for this FREE deployment while this note and the HST-06c compensating controls are recorded; an undocumented zero is not a pass. If the project moves to Pro or above, apply the target values, read them back, and treat zero or missing values as a release blocker again. The browser inactivity warning remains a user-facing early sign-out, not the security boundary.
8. Approve and activate [RETENTION_POLICY.md](RETENTION_POLICY.md) before intake. Configure an owner-controlled scheduled reconciliation that starts with `supabase/retention-preview.sql`, deletes Storage objects through the Storage API before deleting expired report rows, preserves released objects until their report expires, records dry-run/execute counts, and retains no raw resident fields in the audit output. Verify the scheduler, private bucket behavior, and a staging purge before enabling public intake; the source policy and preview do not activate deletion by themselves.

## Required hosted acceptance checks

- Submit one valid report from the Pages origin with a fresh Turnstile token; expect one pending row and, if enabled, one sanitized private JPEG object.
- Confirm an outside-city pin is rejected by the exact boundary RPC and no photo remains.
- Sign in as the existing allowlisted reviewer, inspect a pending record, and verify it. The reviewer must explicitly choose an approximate (roughly 220-metre grid-snapped) public location or withhold it; for every resident note, choose to withhold it, publish the original, or enter a one-report redaction; and explicitly choose whether any photo is public. Confirm withheld reports have no public map pin, withheld notes are absent from the map popup, the displayed report date has no time, withheld photos cannot download, and a released photo loads through `public-photo` without exposing the private Storage route.
- From a fresh anonymous and a non-allowlisted Auth session, request `reports?select=lat,lng,note,photo_path,created_at,reviewed_at`; expect a column-permission error. Confirm the public map requests only `public_lat`, `public_lng`, `public_note`, `public_photo_path`, and `public_reported_at` aliases and never receives private fields.
- Review all pre-phase-two public reports using **Change public release** before deciding whether any should return to the public map. Do not bulk-copy exact locations, raw notes, precise timestamps, or photo paths into public fields.
- Request a password reset for the allowlisted reviewer, open the one-time email link at the approved Pages origin, set a new password, and confirm the reviewer can sign in again. Check that the reset token is not left in the address bar.
- In an isolated staging project or a separately approved controlled check, dispatch one operator request and confirm the first workflow verification consumes it; submit the same mode, request ID, and proof again and expect claim rejection before build/upload. Also confirm an altered mode or proof cannot consume the claim. Do not use a live production claim as a test fixture.
- Confirm non-allowlisted Auth users cannot review, edit advisories, or access pending/private media.
- Check Realtime review notification, private reviewer photo access, release-gated public-photo delivery, rate-limit behavior, and any configured alert delivery.
- Only after those checks pass, publish rebuilt Android and Windows wrappers with the explicitly selected maintenance or deployed build mode. Both wrappers use the same PPFM artwork and retain direct access to the shared application routes on the same Pages origin; they must not be released as independent local-data clients. The CI workflows intentionally retain their build outputs only as short-lived Actions artifacts; a signed/public release is an operator decision after this checklist passes.
