# Supabase deployment

## Production setup

1. Create a Supabase project and take a database backup if upgrading the original app. Apply [schema.sql](../schema.sql), then the sourced [city-boundary.sql](city-boundary.sql) using an owner connection. The boundary script is large, so use the project's direct or session-pooler PostgreSQL connection with `psql` and stop on an error.

   ```sh
   psql "$FLOOD_DATABASE_URL" -v ON_ERROR_STOP=1 -f schema.sql -f supabase/city-boundary.sql
   ```

2. In Supabase Auth settings, turn off new user signups. Create each CDRRMO user's account in Authentication → Users and copy its UUID into the allowlist. New accounts have no moderation access until this row exists.

   ```sql
   insert into public.admins (user_id) values ('00000000-0000-0000-0000-000000000000');
   ```

3. Create a Cloudflare Turnstile site and permit the exact frontend hostname. Use the public site key in frontend config. The secret goes into the Edge Function environment. Use the project's public Supabase URL and publishable or legacy anon key in the frontend. [Turnstile setup](https://developers.cloudflare.com/turnstile/get-started/), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

4. Verify a sending domain in Resend. Copy [the Edge secrets template](../.env.example) into a private file such as `.env.local` and fill in the sender and destination, HTTPS admin URL, the origin allowlist, the Turnstile secret and two independently generated secrets. This Node command prints one 32-byte secret to store locally. Run it twice.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

5. Sign in to the Supabase CLI, set the secrets and deploy both Edge Functions from the repository root. Replace `YOUR_PROJECT_REF` with your project's public reference. Supabase injects the server key. The functions use their own intake and webhook authentication from [config.toml](config.toml). [Supabase CLI setup](https://supabase.com/docs/guides/local-development/cli/getting-started), [Edge Functions configuration](https://supabase.com/docs/guides/functions/function-configuration), [Edge secrets](https://supabase.com/docs/guides/functions/secrets).

   ```sh
   npx supabase@3.5.0 login
   npx supabase@3.5.0 secrets set --remote=YOUR_PROJECT_REF --env-file .env.local
   npx supabase@3.5.0 functions deploy submit-report --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   npx supabase@3.5.0 functions deploy admin-alert --remote=YOUR_PROJECT_REF --use-api --no-verify-jwt
   ```

6. In Database → Webhooks, enable webhooks and add a webhook for `INSERT` on `public.reports`. Select HTTP POST and use `https://YOUR_PROJECT_REF.supabase.co/functions/v1/admin-alert`. Set the headers `Content-Type: application/json` and `x-flood-webhook-secret` using the same value as `REPORT_WEBHOOK_SECRET` in the function. Give webhook creation and viewing privileges only to trusted database operators. The function independently checks the report ID and sends a plain-text email with the dashboard link. [Database Webhooks](https://supabase.com/docs/guides/database/webhooks), [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction), [Resend send email](https://resend.com/docs/api-reference/emails/send-email).

## Intake and media

- Hosted Edge intake uses Cloudflare's Siteverify API with the frontend hostname and action `submit_report`. It allows five attempts per trusted IP in a fixed 15-minute window, shared atomically across isolates. The database stores a keyed hash and drops old counters during later traffic. Turnstile sees the IP at verification. A token is single use and expires in five minutes. [Turnstile token verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
- A stable submission UUID allows safe retries when the original server response was lost. A second report in the same approximately 100 m cell with the same depth within 15 minutes is blocked. Queued reports use the server receipt time for review and mapping.
- The browser resizes and re-encodes photos, then sends an optional JPEG data URL to the Edge Function. The server validates file bytes, bounds size and decode memory, and writes only newly encoded JPEG pixels to a private Storage object. The bucket limit is 500,000 bytes and the dimension limit is 800 pixels along either axis. RLS permits temporary links or authorized downloads for verified photos and lets allowlisted admins review pending media. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [Private Storage downloads](https://supabase.com/docs/guides/storage/serving/downloads), [jpeg-js v0.4.4](https://github.com/jpeg-js/jpeg-js/releases/tag/v0.4.4).
- Demo mode saves local data. The direct PostgREST mode exists for an isolated development Supabase project. Applying [dev-enable-direct-intake.sql](dev-enable-direct-intake.sql) grants anonymous insertion of the ID, barangay, coordinates, depth and note only. Those inserts go to pending and still use location and duplicate checks. Direct mode skips Turnstile, IP throttling, Edge idempotency and photo intake. Rerun [schema.sql](../schema.sql) to revoke the direct route before exposing the project publicly.

## Upgrade legacy photos

The schema moves existing `reports.photo` records into `flood_private.legacy_report_photos`. Old report IDs, moderation records and photo payloads are preserved. Legacy photos remain out of public and admin views until a trusted operator migrates them.

1. Back up the original database. As the database owner, count and export the archived payloads in a private environment. Treat that export as sensitive media.
2. Decode each archived data URL using the same [bounded image sanitizer](functions/_shared/photo.ts) as new uploads. Quarantine anything malformed or too large. Retype or resize accepted large photos in a trusted image tool before revalidating.
3. Upload the sanitized bytes as `image/jpeg` to the private `report-photos` bucket from a server using a secret key. Use an object path of `<report-uuid>/<object-uuid>.jpg`. Record the path in `reports.photo_path` as database owner after Storage confirms upload.
4. Verify pending image access using an admin account and verified image access using a public browser. Retain or remove the legacy copy according to the capstone's approved retention policy.

An interrupted Storage upload/database handoff can leave a private object unreferenced. Use the query below as database owner to inspect candidates older than a day. For confirmed orphans, delete through the Storage dashboard or API so both the object and its metadata are removed. [Storage object deletion](https://supabase.com/docs/guides/storage/management/delete-objects).

```sql
select o.name, o.created_at
from storage.objects o
left join public.reports r on r.photo_path = o.name
where o.bucket_id = 'report-photos' and r.id is null
  and o.created_at < now() - interval '1 day';
```

## Assumptions and limitations

- Hosted intake relies on the project's default Cloudflare-proxied Supabase endpoint supplying a valid `cf-connecting-ip` and overwriting client-supplied values. The function fails closed if the header is missing or malformed. Confirm header behavior and throttling from at least two controlled networks during rollout, before publishing the app. Self-hosted Supabase requires a trusted ingress that strips and sets this header and prevents direct access. Application rate limiting applies inside the Edge Function, so traffic still reaches the invocation quota. [Cloudflare request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip), [Supabase community discussion on managed Edge ingress](https://github.com/orgs/supabase/discussions/52040).
- The published deployment requires the supplied PostGIS boundary migration for exact source polygon enforcement. The base schema alone applies an outward-rounded rectangle to new pending reports, which can include water or neighboring areas. The boundary is dated and barangay detection remains advisory to reviewers.
- Alerts use Resend email. Free pricing at review was 3,000 transactional emails per month and 100 per day, with a verified sending domain for normal deliveries. Resend idempotency suppresses duplicates within the alert window. Database webhooks are asynchronous and the app does not implement a persistent alert retry schedule. Monitor webhook results and the pending dashboard. SMS is optional and omitted. Twilio's free option is a trial with usage restrictions. [Resend pricing](https://resend.com/pricing), [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys), [Twilio trial](https://www.twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account).
- Hosted account configuration, actual provider delivery, Cloudflare ingress behavior, and hosted third-party quotas require a deployment with project credentials. Supabase's free project includes 500 MB of database space, 1 GB of file storage and inactivity pausing at the time of review. [Supabase pricing](https://supabase.com/pricing).
