# Supabase deployment

## Production setup

1. Create a Supabase project and take a database backup if upgrading the original app. Apply [schema.sql](../schema.sql), then the sourced [city-boundary.sql](city-boundary.sql), [aggregation.sql](aggregation.sql), and [verified-metrics.sql](verified-metrics.sql) using an owner connection. The schema also installs the private operator request-claim RPC; apply it before deploying the matching `operator-control` function. The final script replaces the former public approval-rate aggregate so it cannot disclose pending or rejected report volume. It also removes raw coordinate and private-photo-path access from anonymous and ordinary Auth sessions; allowlisted reviewers receive private records only through checked RPCs. The boundary script is large, so use the project's direct or session-pooler PostgreSQL connection with `psql` and stop on an error. The aggregation functions provide citywide flood-prone cells and statistics without downloading full report history to the browser.

   ```sh
   psql "$FLOOD_DATABASE_URL" -v ON_ERROR_STOP=1 -f schema.sql -f supabase/city-boundary.sql -f supabase/aggregation.sql -f supabase/verified-metrics.sql
   ```

   If an existing project already has the privacy and boundary schema but the operator claim
   table or RPC is missing, apply the small idempotent repair script
   [`operator-control-claim.sql`](operator-control-claim.sql) as the database owner before
   deploying `operator-control`. It does not create an administrator or activate a deployment.
   Verify `to_regclass('flood_private.operator_control_requests')`,
   `to_regprocedure('public.claim_operator_request(uuid,uuid,text)')`, and
   `to_regprocedure('public.consume_operator_request(uuid,text)')` are non-null before
   moving to the controller deployment step. For an existing project whose privacy-release
   functions predate the publication audit fields, apply the idempotent
   [`publication-audit.sql`](publication-audit.sql) migration as the database owner before
   deploying the matching frontend. Verify `to_regclass('public.reports')` has
   `publication_updated_by` and `publication_updated_at`, and that the reviewer RPC definitions
   return and assign both fields.
   For an existing project whose schema predates the controlled deletion flow, also apply the idempotent
   [`report-deletion.sql`](report-deletion.sql) migration as the database owner. Verify
   `to_regclass('flood_private.report_deletion_log')` and
   `to_regprocedure('public.delete_report(uuid,text,text,uuid)')` are non-null before deploying the
   matching `admin-delete-report` function. The database function is service-role-only so a
   browser cannot bypass the Edge Function's Storage-first order. It is included in `schema.sql`
   for fresh projects.

2. In Supabase Auth settings, turn off new user signups, set the hosted minimum password length to `12`, keep TOTP MFA enabled, and require each CDRRMO reviewer or operator to enroll a verified authenticator-app factor before access is granted. The `minimum_password_length = 12` value in [config.toml](config.toml) keeps local parity but does not prove hosted state. Set the hosted session inactivity timeout to `30m` and the session timebox to `12h`; read all values back after saving. Exception for the current hosted project: it is on the Supabase FREE plan (verified 2026-12-28), which gates breached-password screening and user-session configuration behind Pro and above — the dashboard disables session Save and rejects the breached-password save, so the hosted values remain `password_hibp_enabled=false`, `sessions_inactivity_timeout=0`, and `sessions_timebox=0`. Record that as an accepted FREE-plan exception with its compensating controls in `docs/TEST_CASES.md` (HST-06c) and `docs/PRODUCTION_ROLLOUT.md`, and apply the target values if the project is upgraded to Pro or above. The `[auth.sessions]` block in [config.toml](config.toml) documents local parity but does not prove hosted state. Create each user's account in Authentication → Users and copy its UUID into the allowlist. The private master controller can start the one-time TOTP enrollment after password sign-in when no verified factor exists; the operator enters the displayed setup key in an authenticator app and submits the current code. New accounts have no moderation or deployment access until this row exists and the session reaches `aal2`. A browser inactivity timer is only an early cleanup path and cannot replace hosted session expiry; on the current FREE project that hosted inactivity/timebox expiry is Pro-gated (see the exception above), while the 3600-second access-token expiry still applies.

   ```sql
   insert into public.admins (user_id) values ('00000000-0000-0000-0000-000000000000');
   ```

3. Create a Cloudflare Turnstile site and permit the exact frontend hostname. Use the public site key in frontend config. The secret goes into the Edge Function environment. Use the project's public Supabase URL and publishable or legacy anon key in the frontend. [Turnstile setup](https://developers.cloudflare.com/turnstile/get-started/), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

4. Copy [the Edge secrets template](../.env.example) into a private file such as `.env.local` and fill in the HTTPS origin allowlist, Turnstile secret, `IP_HASH_KEY`, and `GITHUB_DISPATCH_PROOF`. The proof secret must be the same in the `operator-control` and `deployment-verify` functions, but must not be copied to GitHub Actions. `REPORT_WEBHOOK_SECRET`, the Resend API key, sender, recipient, and dashboard URL are optional and must remain unset unless the separately approved email-alert path is being configured. This Node command prints one 32-byte secret to store locally; run it twice for the required hash and proof values.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

5. Sign in to the Supabase CLI, set the required secrets and deploy the base Edge Functions from the repository root. The protected `operator-control` function is required before the private controller can switch the hosted mode, `deployment-verify` must be deployed before the Pages workflow can publish, and `public-photo` must be deployed before the public map can display released media, and `admin-photo` must be deployed before the reviewer dashboard can preview pending private photos. The default reviewer notification path is the authenticated Realtime queue and pending dashboard; `admin-alert` is not required and must not be described as live unless its optional configuration and hosted acceptance check pass. Replace `YOUR_PROJECT_REF` with your project's public reference. Supabase injects the server key. The functions use their own intake, public-photo release check, admin-photo reviewer check, operator authentication, and one-time deployment-claim verification from [config.toml](config.toml). [Supabase CLI setup](https://supabase.com/docs/guides/local-development/cli/getting-started), [Edge Functions configuration](https://supabase.com/docs/guides/functions/function-configuration), [Edge secrets](https://supabase.com/docs/guides/functions/secrets).

   ```sh
   npx supabase@3.5.0 login
   npx supabase@3.5.0 secrets set --remote=YOUR_PROJECT_REF --env-file .env.local
   npx supabase@3.5.0 functions deploy submit-report --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy public-photo --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy admin-photo --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy admin-delete-report --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy operator-control --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy deployment-verify --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   ```

6. **Optional email-alert path, not part of the default launch:** only after the project owner approves email as an operational dependency, set `REPORT_WEBHOOK_SECRET`, `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALERT_TO_EMAIL`, and `ADMIN_DASHBOARD_URL`, apply [`alert-outbox.sql`](alert-outbox.sql) so every attempt and outcome is recorded durably in `public.alert_outbox` (the handler still sends if the table is absent), deploy `admin-alert` and `admin-alert-retry`, and add an `INSERT` webhook on `public.reports` targeting `https://YOUR_PROJECT_REF.supabase.co/functions/v1/admin-alert`. Rows left `failed` with a due `next_attempt_at` are the retry queue. The `admin-alert-retry` function re-runs the shared alert core for due `pending`/`failed` rows (attempts below the cap of 5, still-pending re-check included), and `.github/workflows/admin-alert-retry.yml` invokes it every 15 minutes — but both stay dormant until the owner deploys the functions, sets the secrets above, and sets the GitHub Actions secret `ADMIN_ALERT_RETRY_SECRET` to the same value as `REPORT_WEBHOOK_SECRET`. Re-invoking the signed webhook for a still-pending report remains a valid manual retry. Do not describe automatic retries as active until the worker is deployed, scheduled, and HST-09 is re-verified. Set `Content-Type: application/json` and `x-flood-webhook-secret`; give webhook creation and viewing privileges only to trusted database operators. Run HST-09 before describing email alerts as available. Until that check passes, reviewers must use the authenticated Realtime queue and pending dashboard as the operational notification path. [Database Webhooks](https://supabase.com/docs/guides/database/webhooks), [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction), [Resend send email](https://resend.com/docs/api-reference/emails/send-email).

## Intake and media

- Hosted Edge intake uses Cloudflare's Siteverify API with the frontend hostname and action `submit_report`. `APP_ORIGINS` is parsed as a unique HTTPS-origin allowlist: wildcards, HTTP origins, paths, credentials, empty entries, and duplicates fail closed. It allows five attempts per trusted IP in a fixed 15-minute window, shared atomically across isolates. The function derives the counter key with HMAC-SHA-256 and the `IP_HASH_KEY` Edge secret. When upgrading, set `IP_HASH_KEY` to the former `REPORT_IP_HASH_SECRET` value to preserve current counters. The application database stores the keyed hash and window, and the function does not log the raw IP. Turnstile receives the address for verification. A token is single use and expires in five minutes. [Turnstile token verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
- A stable submission UUID allows safe retries when the original server response was lost. A second report in the same approximately 100 m cell with the same depth within 15 minutes is blocked. Queued reports use the server receipt time for review and mapping.
- The browser resizes and re-encodes photos, then sends an optional JPEG data URL to the Edge Function. The server validates file bytes, bounds size and decode memory, and writes only newly encoded JPEG pixels to a private Storage object. The bucket limit is 500,000 bytes and the dimension limit is 800 pixels along either axis. Allowlisted admins can review pending media, but a verified photo is still private until a reviewer explicitly publishes it with an approximate map release. The public map sends the released path to `public-photo`, which re-checks the release fields and proxies only the matching JPEG; direct Storage reads remain private. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [Private Storage downloads](https://supabase.com/docs/guides/storage/serving/downloads), [jpeg-js v0.4.4](https://github.com/jpeg-js/jpeg-js/releases/tag/v0.4.4).
- Permanent report deletion is deliberately one report at a time. Apply `report-deletion.sql` before deploying `admin-delete-report`; the function requires an allowlisted AAL2 reviewer, removes any attached private Storage object first, then calls the service-role-only database deletion RPC with an exact photo-path check. The dashboard requires a deletion reason and typing `DELETE`; the private deletion log records only the report ID, previous status, reviewer, reason, and time—not resident notes, coordinates, or photo paths. Never delete `storage.objects` rows directly.
- The public `report_metrics()` RPC returns only the count of verified reports and their average verified-review time. It never returns a total submission count, approval rate, or pending/rejected volume.
- Demo mode saves local data. The direct PostgREST mode exists for an isolated development Supabase project. Applying [dev-enable-direct-intake.sql](dev-enable-direct-intake.sql) grants anonymous insertion of the ID, barangay, coordinates, depth and note only, but the script refuses to run unless the same private SQL session explicitly sets `ppfm.allow_direct_intake` to `true`. Those inserts go to pending and still use location and duplicate checks. Direct mode skips Turnstile, IP throttling, Edge idempotency and photo intake. Rerun [schema.sql](../schema.sql) to revoke the direct route before exposing the project publicly.

## Privacy-release upgrade

The privacy migration is deliberately **fail-closed**. It preserves `reports.lat`, `reports.lng`, `reports.note`, `reports.created_at`, and `reports.photo_path` for allowlisted reviewers, but adds separate `public_lat`, `public_lng`, `public_note`, `public_reported_at`, and `public_photo_path` fields for residents. A public timestamp is the report's Manila calendar day only; the exact submission time is never browser-readable. Existing phase-one public releases start with their location, note, and photo **withheld** until they receive this complete review. Do not bulk-copy legacy exact coordinates, notes, timestamps, or photo paths into public fields.

1. Back up the project, apply the scripts in the production setup order, and deploy the matching frontend in the same maintenance window. Until both are live, reviewer list requests from an older frontend can fail because they no longer have a broad table grant.
2. Sign in using an allowlisted reviewer account. Review every existing verified report through **Change public release**. Choose either a roughly 220-metre grid-snapped public location or withhold it; for every note, choose **Withhold**, **Publish original**, or a one-report **Publish a redacted note**; and publish a photo only after reviewing its visible content for faces, plates, house numbers, addresses, and other identifying details. A photo can be public only when the approximate location is public.
3. Test with a fresh anonymous browser session: public report API requests must select `public_lat`, `public_lng`, `public_note`, `public_reported_at`, and `public_photo_path` aliases only; direct requests for `lat`, `lng`, `note`, `created_at`, `reviewed_at`, or `photo_path` must receive a permissions error. Verify that a withheld note is absent from the map popup, released entries show a date without a precise time, a withheld photo cannot download, and a deliberately released photo loads through `public-photo` while its private Storage route remains unavailable.
4. Treat the reviewer CSV export and reviewer detail screen as sensitive: they retain original coordinates, raw notes, exact timestamps, and private photo paths for moderation work. Limit reviewer accounts, exports, and screen access accordingly.

The database blocks a new verification without an explicit location, photo, and note release decision. Locations selected for release are snapped server-side to a 0.002-degree grid. Flood-prone cells use only those released approximate locations; verified reports whose locations are withheld still contribute to non-location aggregate statistics through narrowly shaped aggregate RPCs. Realtime subscribes to a narrow `report_notifications` queue signal rather than `reports`, so websocket events do not replicate report coordinates, notes, timestamps, or media paths.

## Upgrade legacy photos

The schema moves existing `reports.photo` records into `flood_private.legacy_report_photos`. Old report IDs, moderation records and photo payloads are preserved. Legacy photos remain out of public and admin views until a trusted operator migrates them. The data classes and limits are defined in [RETENTION_POLICY.md](../docs/RETENTION_POLICY.md); do not invent a longer local exception.

1. Back up the original database. As the database owner, count and export the archived payloads in a private environment. Treat that export as sensitive media.
2. Decode each archived data URL using the same [bounded image sanitizer](functions/_shared/photo.ts) as new uploads. Quarantine anything malformed or too large. Retype or resize accepted large photos in a trusted image tool before revalidating.
3. Upload the sanitized bytes as `image/jpeg` to the private `report-photos` bucket from a server using a secret key. Use an object path of `<report-uuid>/<object-uuid>.jpg`. Record the path in `reports.photo_path` as database owner after Storage confirms upload.
4. Verify pending image access using an admin account and verified image access using a public browser. Record the migration or deletion decision, then remove the legacy copy within the approved 30-day decision window.

An interrupted Storage upload/database handoff can leave a private object unreferenced. Run the read-only [retention preview](retention-preview.sql) first, then inspect candidates older than the 24-hour grace period through the private Storage API. For confirmed orphans, delete through the Storage dashboard or API so both the object and its metadata are removed; never delete `storage.objects` rows directly. [Storage object deletion](https://supabase.com/docs/guides/storage/management/delete-objects).

```sql
select o.name, o.created_at
from storage.objects o
left join public.reports r on r.photo_path = o.name
where o.bucket_id = 'report-photos' and r.id is null
  and o.created_at < now() - interval '1 day';
```

## Verify hosted IP limits from two networks (STG-02)

Run this only against the isolated staging project. The boundary check, submit function and `IP_HASH_KEY` must be installed, and the test origin must be in `APP_ORIGINS`.

1. Use two distinct public egress networks, such as office Wi-Fi and a phone hotspot. Wait for a fresh 15-minute window with no staging submissions from either network. Use the default Supabase project hostname and the same endpoint, public publishable key and allowed origin on both networks.
2. From network A, run the command below six times within the same window. These location-free, intentionally incomplete requests reach the rate counter but create no reports. Requests one through five should return HTTP 400 with `invalid_report`. The sixth should return HTTP 429 with `rate_limited` and a positive `Retry-After` header.

   ```sh
   curl -si "$STAGING_EDGE_URL" -H "origin: $STAGING_APP_ORIGIN" \
     -H "apikey: $STAGING_SUPABASE_KEY" -H 'content-type: application/json' --data '{}'
   ```

3. While A is blocked, run the same command once from network B. Expect HTTP 400 with `invalid_report`. If both are blocked, inspect whether the networks share a proxy or egress address. If the first request returns `invalid_client_ip`, ask the project operator to verify ingress before enabling submissions.
4. Save the timestamp, project ref, network labels, six status codes from A, and the B status. Include the sixth response's `Retry-After` and error code, with headers and any network identifiers redacted outside the authorized team. This check remains pending until the staging operator captures the evidence.

## Assumptions and limitations

- Cloudflare documents `cf-connecting-ip` as the single address sent from its edge to the origin. It documents exceptions for Worker and proxy paths. Supabase documents its managed Edge gateway and lists this header in API Gateway logs. It does not give an overwrite guarantee covering every hosted ingress path. The default project endpoint is assumed to enforce the trusted Cloudflare hop until staging verifies it. A self-hosted ingress must strip and set this header and block direct access to the function. [Cloudflare request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip), [Supabase Edge architecture](https://supabase.com/docs/guides/functions/architecture), [Supabase log field reference](https://supabase.com/docs/guides/observability/log-field-reference#captured-http-headers).
- The function reads `cf-connecting-ip` only. It accepts one trimmed IPv4 or IPv6 literal, normalizes IPv6, and rejects missing values, lists, ports, and zone identifiers with HTTP 400 `invalid_client_ip`. Cloudflare specifies no trusted hop within a list for this header. The application ignores other forwarding headers. Supabase may log the raw header in its managed gateway logs. Traffic still reaches the Edge invocation quota. [Deno Node net API](https://docs.deno.com/api/node/net/), [Cloudflare header format](https://developers.cloudflare.com/fundamentals/reference/http-headers/#x-forwarded-for).
- The published deployment requires the supplied PostGIS boundary migration for exact source polygon enforcement. The base schema alone applies an outward-rounded rectangle to new pending reports, which can include water or neighboring areas. The boundary migration checks new source coordinates, canonicalizes the selected barangay, rejects a barangay that does not cover the submitted coordinate, and checks each rounded public release coordinate against the city polygon before publication. The boundary is dated; the browser lookup remains a convenience, while the database trigger is authoritative.
- Email alerts are optional and are not the default notification boundary. If the owner approves them, a verified Resend sending domain and a plan that fits the expected volume are required; confirm current provider limits before activation. Resend idempotency suppresses duplicates within the alert window. Database webhooks are asynchronous and the app does not implement a persistent alert retry schedule, so the authenticated Realtime queue and pending dashboard remain the operational path. SMS is intentionally omitted. [Resend pricing](https://resend.com/pricing) and [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys).
- Hosted account configuration, actual provider delivery, Cloudflare ingress behavior, and third-party quotas require a deployment with project credentials. Confirm the selected Supabase plan and service limits before launch. [Supabase pricing](https://supabase.com/pricing).
