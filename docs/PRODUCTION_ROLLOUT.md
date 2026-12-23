# Production rollout checklist

## Hosted hardening status

The connected project `lhpshpcdoxcaxpmanosr` has now received the transactional migration `ppfm_mfa_barangay_hardening`. It installs the signed `aal2` plus allowlist check in `public.is_admin()`, the private 66-row `flood_private.report_barangay_boundaries` table, canonical barangay/coordinate triggers, and the rounded-public-coordinate city trigger. The `submit-report` and `operator-control` Edge Functions are active with the matching PR code and JWT gateway verification remains intentionally disabled because each function performs its own checks. A read-only smoke check confirmed 66 valid boundary rows, anonymous `is_admin()` returns `false`, both functions boot, and the project still has zero reports and zero Storage objects. The hosted Auth aggregate currently has one allowlist row but zero verified TOTP factors, so reviewer/operator access is intentionally fail-closed until the project owner enrolls and verifies an authenticator app for that account.

The hosted change does **not** complete the launch checklist below: an operator still must perform the authenticated password-only versus verified-MFA tests, a real Turnstile submission, reviewer release checks, and the remaining privacy, Storage, Realtime, and wrapper checks. Do not treat the database migration as approval to expose anonymous reporting until those checks pass.

The frontend source is configured for the shared Supabase project and approved web origin:

- Supabase project: `lhpshpcdoxcaxpmanosr`
- Web origin: `https://flood-map-capstone.pages.dev`

The public map, statistics, advisories, and reviewer UI use that shared service. **Do not enable anonymous reporting yet:** the application intentionally fails closed until every item below is complete.

## Build and publish the exact static release

1. Start from the approved release commit and install the pinned Node.js version (`24.23.0`).
2. Run `npm ci`, `npm run lint`, `npm test`, and `npm run build`. Treat a failed check as a release blocker.
3. Publish the generated `publish/` directory, not an ad-hoc collection of source files. It contains the required documents and self-hosted assets: `index.html`, `intro.html`, `_headers`, `_redirects`, `runtime-mode.json`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `data/`, `icons/`, and `vendor/`.
4. For an approved maintenance activation, confirm the generated `_redirects` routes the hosted public entry points to the maintenance document with fixed map/orientation handoff markers, `runtime-mode.json` is no-store, and already-open map or orientation tabs are redirected by the mode guard. Confirm an already-open maintenance document returns to the allowlisted `/map` or orientation route after deployment. A deployed build must retain the `/map /index.html 200` rewrite. `/map` and `index.html#admin` remain direct/reloadable application routes when deployed; **How it works** still opens the orientation page; and the PPFM artwork appears in the header, orientation page, browser icon, and installed PWA icon.
5. Confirm the Pages response retains the restrictive `_headers` CSP. The source repository contains no Cloudflare account credentials or direct-upload token, so the Pages project owner must perform or authorize the deployment.

## Operator-owned prerequisites

1. Apply `schema.sql`, `supabase/city-boundary.sql`, `supabase/aggregation.sql`, and `supabase/verified-metrics.sql` with an owner PostgreSQL connection. The boundary SQL is large; use the direct/session-pooler `psql` process described in `supabase/README.md`, not a browser-console paste. The metrics patch must be applied to remove the former public approval-rate aggregate, which could reveal pending/rejected report volume. The schema also fails closed for privacy: exact coordinates, original notes, precise submission times, and original photo paths become reviewer-only. Existing phase-one public releases are hidden until an allowlisted reviewer makes a fresh location, note, and photo release decision. Verify `flood_private.report_city_boundary` and `flood_private.report_barangay_boundaries` exist, the `reports_city_boundary`, `reports_barangay_boundary`, and `reports_public_city_boundary` triggers are installed, a mismatched barangay is rejected by `insert_resident_report`, and a test point outside Puerto Princesa returns `outside`. The `public.is_admin()` function must require a signed `aal2` session.
2. In Cloudflare Turnstile, create a site for exactly `flood-map-capstone.pages.dev` and configure the `submit_report` action. Put the public site key in `js/config.js`; keep the secret out of the repository. The Arena/local preview cannot use this hostname-bound production key; its report screen links to the approved published site instead of bypassing the check.
3. Generate independent `IP_HASH_KEY` and `REPORT_WEBHOOK_SECRET` values, then create the required Edge secrets: `APP_ORIGINS`, `TURNSTILE_SECRET_KEY`, `IP_HASH_KEY`, `REPORT_WEBHOOK_SECRET`, and, only if email alerts are desired, the documented Resend settings.
4. Deploy `submit-report` with JWT verification disabled only because it independently verifies Turnstile, origin, rate limit, request idempotency, and the database RPC. Deploy `admin-alert` only after its mail secrets and webhook are configured.
5. Verify each Supabase Auth user matches an existing `public.admins` allowlist row. The private master controller can start a one-time TOTP enrollment for an authenticated account with no verified factor; the operator must add the displayed setup key to an authenticator app and submit the current code. Do not add an unreviewed administrator automatically. Test a password-only reviewer token and confirm `public.is_admin()` returns false; after a successful MFA challenge, confirm it returns true for the allowlisted account.
6. In Supabase Auth, enforce a minimum reviewer password length of **12 characters**, enable breached-password screening, keep TOTP MFA enabled, and enable the password-changed notification email. These are server-side controls: the recovery form repeats the password minimum for immediate feedback but cannot replace the hosted Auth policy.

## Required hosted acceptance checks

- Submit one valid report from the Pages origin with a fresh Turnstile token; expect one pending row and, if enabled, one sanitized private JPEG object.
- Confirm an outside-city pin is rejected by the exact boundary RPC and no photo remains.
- Sign in as the existing allowlisted reviewer, inspect a pending record, and verify it. The reviewer must explicitly choose an approximate (roughly 220-metre grid-snapped) public location or withhold it; for every resident note, choose to withhold it, publish the original, or enter a one-report redaction; and explicitly choose whether any photo is public. Confirm withheld reports have no public map pin, withheld notes are absent from the map popup, the displayed report date has no time, and withheld photos cannot download.
- From a fresh anonymous and a non-allowlisted Auth session, request `reports?select=lat,lng,note,photo_path,created_at,reviewed_at`; expect a column-permission error. Confirm the public map requests only `public_lat`, `public_lng`, `public_note`, `public_photo_path`, and `public_reported_at` aliases and never receives private fields.
- Review all pre-phase-two public reports using **Change public release** before deciding whether any should return to the public map. Do not bulk-copy exact locations, raw notes, precise timestamps, or photo paths into public fields.
- Request a password reset for the allowlisted reviewer, open the one-time email link at the approved Pages origin, set a new password, and confirm the reviewer can sign in again. Check that the reset token is not left in the address bar.
- Confirm non-allowlisted Auth users cannot review, edit advisories, or access pending/private media.
- Check Realtime review notification, private photo access, rate-limit behavior, and any configured alert delivery.
- Only after those checks pass, publish rebuilt Android and Windows wrappers with the explicitly selected maintenance or deployed build mode. Both wrappers use the same PPFM artwork and retain direct access to the shared application routes on the same Pages origin; they must not be released as independent local-data clients. The CI workflows intentionally retain their build outputs only as short-lived Actions artifacts; a signed/public release is an operator decision after this checklist passes.
