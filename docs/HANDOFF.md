# Handoff — current state and what is left

**Parked at the owner's request on 2026-12-28; work resumed 2026-12-31 (Item 1 completed that day; Item 2 preview activated 2027-01-02).** Everything below was verified live or in CI on the date noted in its section unless it says otherwise. A cold-start agent should read this file first, then work the remaining items **one by one** in the order given, stopping for the owner's input at each gate.

Golden rules for the next agent:

- Never ask the owner to paste secret values in chat, issues, or code. Owners set secrets in the Supabase Dashboard or GitHub secret stores; the agent only verifies secret **names** exist.
- Do not claim a gated feature is live until its specific verification (named per item) has actually passed.
- Branch protection requires the owner's review approval on each PR before merge. The loop that worked all session: agent implements → PR → owner approves → owner merges → agent verifies live.
- Keep generated binaries out of git. (A Drive download of the APK was staged locally once to verify checksums and upload it to the GitHub Release; it was deleted after upload and must not be committed.)

## 0. Quick links — whole URLs for cold-start agents

No shorteners; paste-ready. If a link 404s after a rename, fall back to the repo root and navigate.

### Live site & services

- Live site (Cloudflare Pages, built from `master`): https://flood-map-capstone.pages.dev
- Reviewer route (AAL2 sign-in required): https://flood-map-capstone.pages.dev/#admin
- Supabase project dashboard (ref `lhpshpcdoxcaxpmanosr`, FREE plan): https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr
  - SQL editor: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/sql
  - Edge Functions: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/functions
  - Auth users: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/auth/users
  - Storage buckets: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/storage/buckets
  - Edge-function logs: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/logs/edge-functions
  - API keys: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/settings/api
  - Database settings / connection string: https://supabase.com/dashboard/project/lhpshpcdoxcaxpmanosr/settings/database
  - Edge Function secrets (item 1): dashboard → Project Settings → Edge Functions → Secrets — set values there only, never in chat/code/issues.
- Supabase API base: https://lhpshpcdoxcaxpmanosr.supabase.co
- Edge Functions base: https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1
- Resend API keys (owner account, needed for item 1): https://resend.com/api-keys
- Cloudflare dashboard: https://dash.cloudflare.com (Pages project `flood-map-capstone`)

### GitHub

- Repo: https://github.com/franshessss2/flood-map-capstone
- This handoff on `master` (canonical copy; updates land via PR): https://github.com/franshessss2/flood-map-capstone/blob/master/docs/HANDOFF.md
- Merged PR #77 (root audit clean via `ws` override, report request-id persisted across reloads, agent-docs corrections): https://github.com/franshessss2/flood-map-capstone/pull/77 · PR #78 (desktop `minimatch` override bump to 11.0.31): https://github.com/franshessss2/flood-map-capstone/pull/78 · PR #79 (reload pin redraw no longer erases the retry request id + Playwright reload-retry test): https://github.com/franshessss2/flood-map-capstone/pull/79
- Merged PR #74 (future CDRRMO platform spec, Sections 7+ seed): https://github.com/franshessss2/flood-map-capstone/pull/74 · PR #75 closed unmerged by owner (parked map-change experiment)
- Merged PR #76 (merge commit `ab93539`; post-merge spec expansion Sections 7–7.18 + desktop `tar` override security bump): https://github.com/franshessss2/flood-map-capstone/pull/76
- Future CDRRMO platform spec (planning ideas only — no production behavior change; files on master since `ab93539`): https://github.com/franshessss2/flood-map-capstone/pull/76/files
- Merged PRs: [#62 admin-photo reviewer previews](https://github.com/franshessss2/flood-map-capstone/pull/62) · [#63 docs sync](https://github.com/franshessss2/flood-map-capstone/pull/63) · [#64 Auth FREE-plan exception](https://github.com/franshessss2/flood-map-capstone/pull/64) · [#65 green backlog 1](https://github.com/franshessss2/flood-map-capstone/pull/65) · [#66 green phase 2](https://github.com/franshessss2/flood-map-capstone/pull/66) · [#67 this handoff](https://github.com/franshessss2/flood-map-capstone/pull/67) · [#74 future CDRRMO spec](https://github.com/franshessss2/flood-map-capstone/pull/74) · [#76 spec expansion + tar fix](https://github.com/franshessss2/flood-map-capstone/pull/76) · [#77 audit + request-id persistence](https://github.com/franshessss2/flood-map-capstone/pull/77) · [#78 desktop minimatch](https://github.com/franshessss2/flood-map-capstone/pull/78) · [#79 reload pin fix](https://github.com/franshessss2/flood-map-capstone/pull/79) · [#80 alert_outbox failure logging](https://github.com/franshessss2/flood-map-capstone/pull/80) · [#81 alert_outbox upsert fix](https://github.com/franshessss2/flood-map-capstone/pull/81)
- Releases: [Android `android-build-2026-12-28` (Latest)](https://github.com/franshessss2/flood-map-capstone/releases/tag/android-build-2026-12-28) · [Windows `windows-build-2026-12-28`](https://github.com/franshessss2/flood-map-capstone/releases/tag/windows-build-2026-12-28)
- Actions runs: https://github.com/franshessss2/flood-map-capstone/actions
- Workflows on master: [deploy-pages](https://github.com/franshessss2/flood-map-capstone/blob/master/.github/workflows/deploy-pages.yml) · [admin-alert-retry](https://github.com/franshessss2/flood-map-capstone/blob/master/.github/workflows/admin-alert-retry.yml) · [retention-preview](https://github.com/franshessss2/flood-map-capstone/blob/master/.github/workflows/retention-preview.yml) · [release](https://github.com/franshessss2/flood-map-capstone/blob/master/.github/workflows/release.yml)

### Issues audit (2026-12-28) — agent sandbox token is read-only for issues (`issues=read`), so the OWNER closes these in the UI

Already dealt with — close them (evidence comments were prepared by the agent; bulk-close is acceptable):

- #36 manual Pages dispatch bypass → claim-verified deploy: https://github.com/franshessss2/flood-map-capstone/issues/36
- #37 released photos broken on map → `public-photo` v3: https://github.com/franshessss2/flood-map-capstone/issues/37
- #38 bogus Turnstile burns quota → verify-before-reserve (live v8): https://github.com/franshessss2/flood-map-capstone/issues/38
- #39 six-char passwords → live min length 12 + password-changed mail on (HIBP stays Pro-gated): https://github.com/franshessss2/flood-map-capstone/issues/39
- #40 session expiry leaves private data on screen → `ppfm:auth-expired` sign-out path: https://github.com/franshessss2/flood-map-capstone/issues/40
- #42 leaving admin route kept session/state → route-leave sign-out + clear: https://github.com/franshessss2/flood-map-capstone/issues/42
- #43 stale submit-report queued quota first → redeployed v8, parse/validate/idempotency first: https://github.com/franshessss2/flood-map-capstone/issues/43
- #45 publication changes unaudited → `publication_updated_*` fields + append-only audit log live: https://github.com/franshessss2/flood-map-capstone/issues/45
- #48 Cloudflare creds job-scoped → step-scoped to the publish step only: https://github.com/franshessss2/flood-map-capstone/issues/48
- #44 email alerts not deployed → deployed + HST-09 passed 2026-12-31 (see Item 1 evidence in §2); **closed 2027-01-02** with resolution comment (owner UI): https://github.com/franshessss2/flood-map-capstone/issues/44

Leave OPEN (genuinely not done — do not close):

- #41 retention policy unenforced (preview ACTIVATED 2027-01-02; purge separately gated — item 2): https://github.com/franshessss2/flood-map-capstone/issues/41
- #47 no server-side session timeout/timebox (Pro-gated FREE exception — §3): https://github.com/franshessss2/flood-map-capstone/issues/47

### Google Drive (owner's account; sharing owner-only by decision — links work for the owner / shared viewers only)

- Canonical phone APK `PPFM.apk` (file ID `1ExZcNZeOGPC3-kzicNzahitLS5bipGIV`, SHA-256 `55653abc…b993` — **do not rebuild/replace/edit**): https://drive.google.com/file/d/1ExZcNZeOGPC3-kzicNzahitLS5bipGIV/view
- Panel evidence prep packet (file ID `1CJzhqIorLWCmeYD3fwfmLLfbNd5Aso3w`): https://drive.google.com/file/d/1CJzhqIorLWCmeYD3fwfmLLfbNd5Aso3w/view
- Drive copy of this handoff (file ID `1wE6dBC3mk6kTi4ejWlMWEQh9yhbKm5ZD`; refresh after status-changing merges — §3): https://drive.google.com/file/d/1wE6dBC3mk6kTi4ejWlMWEQh9yhbKm5ZD/view
- Source archive at PR #63 era (file ID `12SQzr0WXUnz-shLWZe0figyaGTD8PL7p`): https://drive.google.com/file/d/12SQzr0WXUnz-shLWZe0figyaGTD8PL7p/view

### In-repo docs on `master` (same folder as this file)

- Test cases / HST exhibits: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/TEST_CASES.md
- Retention policy: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/RETENTION_POLICY.md
- Release signing status & `v1.0.0` criteria: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/RELEASE_SIGNING.md
- Release process: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/RELEASE_PROCESS.md
- Accessibility checklist: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/ACCESSIBILITY_CHECKLIST.md
- Operator control (Pages switch): https://github.com/franshessss2/flood-map-capstone/blob/master/docs/OPERATOR_CONTROL.md
- Production rollout: https://github.com/franshessss2/flood-map-capstone/blob/master/docs/PRODUCTION_ROLLOUT.md
- Supabase operator README (activation order): https://github.com/franshessss2/flood-map-capstone/blob/master/supabase/README.md

## 1. Verified current state (parked 2026-12-28; Item 1 re-verified live 2026-12-31 / 2027-01-01; Item 2 preview activated 2027-01-02)

- **Master:** `5020ba7` (merge of PR #85, branch auto-clean rule). Previous syncs: PR #84 `eaa927a` (retry secret confirmed), PR #83 `708fabf` (Item 2 activation + table-first rule), PR #82 `0707b84`. Remote branches auto-cleaned 2027-01-02 at the 10-branch threshold (7 merged `arena/*` session branches deleted after GitHub PR-state verification): only `master` + `blood-experiment` remain. PR #68 (docs-only wipe-count sync in this file) is no longer open — merged before the 2026-12-31 resume check; §0 links updated accordingly.
- **Recent merged PRs:** #62 reviewer photo preview via `admin-photo` Edge Function · #63 docs pointer sync · #64 Auth FREE-plan exception docs (HIBP/session settings are Pro-gated; see §3) · #65 green backlog phase 1 (audit log, duplicate finder, server map clusters, alert outbox, retention preview schedule, build checksums) · #66 green phase 2 (dormant alert retry worker code + schedule, map KPI totals from cluster RPC, signing doc sync) · #74 future CDRRMO platform spec · #76 spec expansion (§7–7.18) + desktop `tar` fix · #77 root audit clean (`ws` override) + report request-id persisted across reloads + agent-docs corrections · #78 desktop `minimatch` override to 11.0.31 · #79 reload pin redraw no longer erases retry request id (+ Playwright reload-retry test) · #80 `alert_outbox` write-failure logging (status only) · #81 `alert_outbox` upsert request-shape fix + PostgREST error class in shared helper · #82 HANDOFF sync through PR #81 (Item 1 live) · #83 HANDOFF Item 2 ACTIVATED + AGENTS.md table-first docs rule · #84 retry secret confirmed set + verified working · #85 branch auto-clean at 10 remote branches (owner rule).
- **Live site:** `https://flood-map-capstone.pages.dev` (Cloudflare Pages from master). Deployed `js/api.js` verified to contain `possibleDuplicates()` and `publicMapClusters()` (PR #65); PR #66 map KPI change rides the normal Pages deploy.
- **Supabase project:** `lhpshpcdoxcaxpmanosr` (FREE plan, ACTIVE_HEALTHY).
- **Data:** wiped clean at the owner's request on 2026-12-28 (all 52 reports incl. the Masikap exhibits, the 1 expired advisory, both stored photos — verified zero in DB, Storage, and cluster RPC; reviewer allowlist of 1 admin deliberately kept). Since then, exactly **5 HST-09 test reports** were created on 2026-12-31 (4 owner-submitted via the live form + 1 agent-inserted via SQL to verify the outbox fix; the agent row's note reads `HST-09 agent outbox test - please delete`); **all 5 were deleted 2027-01-02 via the admin dashboard** (Pending 5→0, queue empty; deletion audit rows remain append-only). `alert_outbox` has 1 row (`sent`, for the agent test; the 4 form tests predate PR #81 and have no outbox rows). Audit log: 62 rows at last check (append-only; includes rows for the 5 test reports). Do not treat the pre-wipe 26/26 counts quoted in older PRs, packets, or the Drive evidence packet as live data — historical records only.
- **Migrations already applied live — do not re-apply blindly** (repo files are idempotent, but check `list_migrations` first): `publication_audit_fields`, `audit_log`, `report_duplicates`, `map_clusters`, `alert_outbox`.
- **Append-only audit log is live and proven:** a rolled-back probe transaction produced exactly `report_created` → `report_reviewed` → `publication_changed` rows, and a tamper `UPDATE` on `report_audit_log` was blocked by trigger. Historical reports have no audit rows (no backfill by design); recording starts from the migration forward.
- **Edge Functions deployed live (all `verify_jwt=false`, each self-validates; versions re-listed 2027-01-01):** `submit-report` v14, `public-photo` v9, `admin-photo` v7, `operator-control` v15, `deployment-verify` v9, `admin-delete-report` v7, **`admin-alert` v4 + `admin-alert-retry` v4** (deployed by the owner via CLI on 2026-12-31, with PR #80 logging and PR #81 upsert-fix redeploys the same day — see Item 1). No undeployed functions remain.
- **Auth settings (PR #64, FREE-plan exception — verified live):** signup disabled, minimum password length 12, TOTP MFA on, password-changed mail on, refresh-token rotation on, JWT expiry 3600s. HIBP breached-password screening and session inactivity/time-box are Pro-gated and off on FREE — accepted exception, never a pass; if upgraded to Pro, set HIBP on + inactivity 0.5 h + time-box 12 h and read back (see §3 Pro decision).
- **Secret names present in Supabase** (values never recorded here): `APP_ORIGINS`, `TURNSTILE_SECRET_KEY`, `IP_HASH_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `GITHUB_DEPLOY_TOKEN`, `GITHUB_DISPATCH_PROOF`, plus the Item 1 mail set added 2026-12-31: `REPORT_WEBHOOK_SECRET` (rotated once the same day after an owner-side screenshot exposure — name/timestamp verified, value never in chat or this file), `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALERT_TO_EMAIL`, `ADMIN_DASHBOARD_URL`. Both exposed tokens were **rotated 2027-01-02**: the GitHub fine-grained operator token was replaced (repo-only, Actions read/write; Supabase `GITHUB_DEPLOY_TOKEN` updated 2027-01-02T05:57:33Z; old token deleted; classic tokens: none exist) and the Cloudflare Pages token was replaced (Account → Cloudflare Pages: Edit; GitHub `ppfm-production` secret `CLOUDFLARE_API_TOKEN` updated; old token deleted); values never recorded here.
- **GitHub Releases:** `windows-build-2026-12-28` (unsigned EXE zip) and `android-build-2026-12-28` (asset `PPFM.apk`, 2,507,977 bytes, SHA-256 `55653abc0fea851ce2e4cede219e60bf820c2e439a9c454260a264672b04b993`). The APK asset is byte-identical to the Drive canonical copy and was uploaded by the owner via the web UI (sandbox cannot upload release assets — see §5).
- **Drive canonical APK:** `Application builds/PPFM.apk` (file ID `1ExZcNZeOGPC3-kzicNzahitLS5bipGIV`), owner-uploaded Google AI Studio build, on-device tested. **Do not rebuild, replace, or edit this file.** Its signing identity is unverified from this repo's source (`docs/RELEASE_SIGNING.md`).
- **Retry workflow:** `.github/workflows/admin-alert-retry.yml` runs every 15 minutes on master and warns/skips while `ADMIN_ALERT_RETRY_SECRET` is unset. **Secret confirmed set + verified working 2027-01-02:** manual run #18 invoke log returned `{"processed":0,"outcomes":{},"failed":0}` (function invoked, HTTP 200 — value matches `REPORT_WEBHOOK_SECRET`); the schedule is awake. (The agent sandbox token still cannot list Actions secrets, HTTP 403 — verification was via run logs.)
- **Test baseline:** at park time ESLint clean, Node unit 139/139, Deno check + tests 53/53 pass (fresh checkout: run `npm ci` first or ESLint is missing; Deno via `npx --yes deno@2.9.6`). Since resumed: unit tests 140/140 locally (Node 22; CI Node 24 authoritative), root `npm audit` 0 vulnerabilities (PR #77), desktop audit 0 (PR #78), and CI green on every PR through #85 (incl. the Playwright reload-retry test from PR #79 and the Deno function tests). Retention preview activated 2027-01-02: manual runs #1–#2 succeeded (read-only preview step ran, dormant-note step skipped, artifact `retention-preview` 397 bytes / 30-day expiry; owner eyeball of run #2 counts completed the same day) — see Item 2.

## 2. The four remaining items (do in this order)

### Item 1 — Activate email alerts: deploy `admin-alert` + `admin-alert-retry` + webhook

State: **DONE-LIVE on 2026-12-31 (HST-09 passed).** All five secrets set by the owner, both functions deployed (ACTIVE, v4 after PR #80/#81 redeploys), database webhook `ppfm_admin_alert` live (INSERT on `public.reports`; trigger verified in `information_schema.triggers`), and alert emails + outbox persistence verified end-to-end (evidence under step 6). No remaining owner action for Item 1 (the 5 HST-09 test reports were deleted 2027-01-02 — §1). (`ADMIN_ALERT_RETRY_SECRET` confirmed set + verified 2027-01-02 — see §1.) The steps below are kept as the activation recipe/audit trail.

1. Owner sets these five secrets in Supabase Dashboard (Project Settings → Edge Functions → Secrets) — values come from the owner/Resend, never from chat:
   - `REPORT_WEBHOOK_SECRET` — owner-generated random string, minimum 32 bytes. Keep a copy: the same value is reused in step 3.
   - `RESEND_API_KEY` — from resend.com API Keys (needs a Resend account; sending from a real domain needs that domain verified in Resend, otherwise `onboarding@resend.dev` only delivers to the Resend account owner — fine for a first smoke test).
   - `ALERT_FROM_EMAIL` — sender on the verified domain (or the onboarding address for the smoke test).
   - `ALERT_TO_EMAIL` — reviewer inbox(es); comma-separated is supported.
   - `ADMIN_DASHBOARD_URL` — exactly `https://flood-map-capstone.pages.dev` (handler validates an HTTPS origin root and appends `#admin`).
2. Agent verifies the five **names** now appear in `list_secrets`. Still missing → stop, item is not activatable.
3. Deploy both functions from an owner-authenticated machine with the Supabase CLI (functions are multi-file: `handler.ts` imports `../_shared/http.ts`; `admin-alert-retry` imports from `admin-alert/handler.ts`, so single-file dashboard/connector creates are **not** sufficient without bundling — the owner previously deployed `admin-photo` the CLI/dashboard route):
   ```sh
   npx supabase functions deploy admin-alert admin-alert-retry --project-ref lhpshpcdoxcaxpmanosr
   ```
   Re-check exact CLI syntax against current Supabase docs at resume time.
4. Create the database webhook (Dashboard → Database → Webhooks): table `public.reports`, INSERT event, HTTP POST `https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/admin-alert`, headers `Content-Type: application/json` and `x-flood-webhook-secret: <same REPORT_WEBHOOK_SECRET value>`. Restrict webhook management to trusted DB operators (`supabase/README.md` “Optional email-alert path”).
5. Owner sets GitHub Actions secret `ADMIN_ALERT_RETRY_SECRET` = same webhook-secret value (this wakes the 15-minute retry schedule from PR #66).
6. Verify **HST-09** (`docs/TEST_CASES.md`) end to end: submit/seed a test pending report → alert email arrives → `public.alert_outbox` row shows `sent` with attempt count. Then force one provider failure (or read the existing Deno handler tests) and confirm a `failed` row with `next_attempt_at` is retried by the worker within one schedule cycle. Only then may docs say automatic retries are active.
   - Note the honest fallback until this passes: reviewers use the authenticated realtime queue + pending dashboard (`supabase/README.md`). The handler is best-effort about the outbox (sends even if the table is unreachable) and the Resend idempotency key `pending-report/<id>` dedupes provider-side for 24h.
  - **2026-12-31 outcome (evidence):** five test reports (4 via the live form, 1 agent-inserted via SQL while the site was in maintenance — reference `CC52EEF4`) each produced an instant reviewer email; pg_net logged `200 {"status":"sent"}` for every webhook call. The first form tests exposed a real bug: **zero outbox rows** — emails sent, but the best-effort outbox writes failed silently, which would have left `admin-alert-retry` with nothing to retry. PR #80 (status-only failure logging) captured `Supabase request failed (400)` in the function logs; root cause was the upsert request shape (bare `?report_id=` filter on POST instead of `?on_conflict=report_id`). PR #81 fixed the shape and surfaced PostgREST error codes in the shared helper. Post-fix verification (agent test `CC52EEF4`): `alert_outbox` row present with `status='sent'`, `attempts=1`, `last_error` null. **Not yet exercised live:** a provider-failure → `failed` row → scheduled retry cycle (covered by Deno handler tests; observe on first real failure, or force one deliberately). Until that cycle is seen live, claim “alerts live”, not “automatic retries proven”.

### Item 2 — Wake the retention preview schedule (purge stays separately gated)

State: **preview ACTIVATED 2027-01-02** (purge still separately gated — §4). Owner set `RETENTION_DATABASE_URL` (session-pooler URI; DB password rotated the same day — values never recorded) and manually dispatched run #1: success — the read-only preview step ran against the live DB (dormant-note step skipped, proving the secret is present and correct; the agent cannot list Actions secrets directly) and uploaded artifact `retention-preview` (397 bytes, 30-day expiry). The weekly Monday 02:23 UTC schedule is therefore live. Owner artifact eyeball **completed 2027-01-02** on run #2 (as_of 2027-01-02T13:46:28Z): `expired_reports` 0, `expired_private_media` 0, `expired_public_media` 0, `retained_reports` 5 at eyeball time (the 5 test reports, deleted later the same day), `legacy_photo_rows` 0, queues small (notifications 5, idempotency 4, stale rate-limit 3); contents (private storage paths) never entered chat and local copies were deleted. Policy in `docs/RETENTION_POLICY.md`. Steps kept below as the activation recipe.

1. Owner adds GitHub Actions secret `RETENTION_DATABASE_URL` (Repo Settings → Secrets and variables → Actions). Value: the Supabase Postgres connection string from Dashboard → Project Settings → Database → Connection string (session pooler). The preview SQL is read-only, but the credential itself is powerful — least-privilege care, never commit or chat it.
2. Dispatch the workflow once (owner token; the agent sandbox token gets HTTP 403 on workflow dispatch — see §5) or wait for the Monday run.
3. Verify: run succeeds, artifact `retention-preview.txt` (30-day retention) downloads for the owner, counts look sane against live report counts. The workflow contains no delete/purge/truncate steps (guard-tested) — activation changes nothing in the database.
4. **Actual purge execution is a separate owner-approved operation, not part of this item:** follow `docs/RETENTION_POLICY.md` steps (approve lifetimes → dry-run preview → delete Storage objects via Storage API first → re-preview → delete expired rows → record counts). Execute only on an explicit owner go for a specific run.

### Item 3 — Real release signing, then (only then) a formal `v1.0.0`

State: Android CI builds are debug-key signed, Windows EXE is unsigned, Drive/Release APK signing is unverified from source. Full status table and commands: `docs/RELEASE_SIGNING.md`. Release packaging process: `docs/RELEASE_PROCESS.md` (tag `v<major>.<minor>.<patch>` → `.github/workflows/release.yml`).

1. Owner procures/holds credentials (never in repo/chat): Android release keystore (generate per `RELEASE_SIGNING.md`, back up offline twice, name a custodian, rehearse restore) stored as Actions secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; Windows Authenticode certificate or cloud-signing subscription.
2. Agent makes the mechanical workflow change: `signingConfigs.release` from env, `assembleRelease` instead of `assembleDebug`, CI `apksigner verify --print-certs` pinned to the expected certificate SHA-256; `signtool sign`/`verify` in the Windows job. Keep `SHA256SUMS.txt` steps.
3. Tag `v1.0.0` only when **all** criteria in `RELEASE_SIGNING.md` → “Versioning” pass: signing live (this item), email alerts live with HST-09 (item 1 — **satisfied 2026-12-31**), retention preview activated + scheduled (item 2 — **activated 2027-01-02**, owner artifact review pending; purge per its own approval), and human evidence complete (item 4). Bump `package.json`/`package-lock.json` version, add a `CHANGELOG.md` entry, run `npm run release:check`, push the annotated tag. Dated tags (`windows-build-2026-12-28`, `android-build-2026-12-28`) remain build snapshots — do not present them as semver releases.

### Item 4 — Human panel evidence rounds (people and devices, agent only preps/files)

State: prep packet already built and uploaded — Drive `Application builds/Panel-evidence-prep-packet-2026-12-28.md` (file ID `1CJzhqIorLWCmeYD3fwfmLLfbNd5Aso3w`, 59,818 bytes; local copy `evidence/panel-evidence-prep-packet-2026-12-28.md` may exist untracked in a checkout). It contains: (A) accessibility criteria log, (B) HST evidence log, (C) Filipino review log + all 448 dictionary pairs (regenerated from the live `FILIPINO` export in `js/i18n.js`; supersedes the earlier 428-pair generation — the Drive upload named here is the stale original, the corrected copy is `docs/PANEL_EVIDENCE_PACKET.md` on master), (D) boundary owner one-pager.

1. **Accessibility:** work the 26 “Manual pending” criteria in `docs/ACCESSIBILITY_CHECKLIST.md` on real devices — screen reader passes (map controls, dialogs, mobile sheet), keyboard-only traversal, 200% text resize, text spacing, portrait/landscape, touch gestures, color-vision review. Record result, device, and date per criterion in the checklist/packet; fix findings via normal PRs.
2. **Filipino:** a native speaker reviews the draft dictionary (`js/i18n.js` `FILIPINO`) against appendix C of the packet; corrections land as a PR updating `js/i18n.js` (plus any new strings in both locales) and removing the draft warnings in `docs/USER_MANUAL.md` / `docs/UI_NOTES.md` only after review actually happened.
3. **HST exhibits:** complete the remaining hosted test exhibits in `docs/TEST_CASES.md` (HST-09 passed 2026-12-31 — see Item 1 evidence; HST-06c is already documented as the FREE-plan exception from PR #64). Store screenshots/recordings where the panel expects them (check the Drive `Review reports` / handoff structure at resume time) and tick the evidence log.
4. **Boundary sign-off:** obtain a named owner confirmation for the COD-AB v03 / 66-barangay dataset (`data/BOUNDARIES.md`: NAMRIA/PSA source via OCHA/HDX, CC BY 3.0; PSA roster CC BY 4.0) and record the name/date in that file. No geometry changes without re-running the boundary checks in `docs/PRODUCTION_ROLLOUT.md`.

## 3. Optional follow-ups (not blockers)

- **Supabase Pro decision (owner):** HIBP leaked-password protection and Auth session time-box/inactivity settings are Pro-gated on this FREE project (verified live in the PR #64 segment; dashboard saves are rejected/greyed). If the owner upgrades, the documented targets are HIBP **on**, inactivity timeout **0.5h**, time-box **12h** — Dashboard/Management-API only; the Arena connector cannot set those fields. Do not re-ask the owner to save them while on FREE.
- **Map phase-2 row-skip:** only when verified-report volume makes fetching all viewport rows (250/page) actually costly. At park time: 26 reports. A safe design must still serve the report list, barangay filter options, cluster-click focus, and zoom≥15 markers (rows are the source for all four today; KPIs already come from cluster totals when available). See the PR #66 description.
- **Drive handoff refresh:** Drive `handoff.md` (ID `1wE6dBC3mk6kTi4ejWlMWEQh9yhbKm5ZD`) was last refreshed at PR #64 state. Refresh it after the next merge that changes status (include PRs #65–#82, the Android GitHub Release, Items 1+2 live, and this file).
- **Source archive refresh:** a panel source zip exists in Drive `Source code repo` at commit `7b8b8b4…` (PR #63 era). Rebuild at current master only if the panel asks for a newer snapshot; follow the naming/SHA-256 pattern of the existing archive.

## 4. Hard gates — never cross without a fresh, explicit owner go

- No retention **purge execution** (item 2 preview activation ≠ purge approval — preview activated 2027-01-02; purge still needs its own explicit owner go per `docs/RETENTION_POLICY.md`).
- Item 1 gate **satisfied 2026-12-31** (secrets set, functions deployed, webhook live, HST-09 passed — see §2 Item 1). Further function/webhook changes still go through the normal PR + owner-approve loop; do not claim the retry *schedule* is proven until a failed-row → retry cycle is observed live.
- No `v1.0.0` (or any semver) tag/release claim before the `RELEASE_SIGNING.md` criteria all pass.
- Do not rebuild, rename, re-upload, or otherwise touch the Drive canonical `PPFM.apk` original; do not change its sharing (owner-only by decision). The same-file copy on the GitHub Release is an asset mirror only.
- Masikap test-report cleanup state stands: photo withheld, approximate public location retained, resident note `testing` retained. Teammate Drive sharing stays owner-only (deliberate owner decision).
- Never commit keystores, certificates with keys, `.env` files, or any secret value. `SHA256SUMS.txt` proves integrity, never publisher identity.

## 5. Sandbox/tooling limits discovered (save the next agent the rediscovery)

- Outbound network from the agent sandbox is allowlisted (GitHub/npm/PyPI-class hosts). Consequences seen repeatedly: `curl` to `pages.dev`/Supabase fails (HTTP 000); Actions artifact/log downloads die with EOF from `*.blob.core.windows.net`; **release-asset upload to `uploads.github.com` EOFs** (publish release assets inside Actions, as the Windows exe was, or have the owner upload via web UI as the APK was); **`gh workflow run` dispatch returns 403** with the integration token (owners dispatch manually).
- Live verification that *does* work from the sandbox: GitHub REST via `gh` (PRs, checks, release metadata/digests, job-step conclusions), Supabase connector SQL (read-mostly; multi-statement transactions ending in `ROLLBACK` work for trigger probes — note the barangay-boundary trigger rejects fake barangay names, use a real one such as Masikap with its real pin), Drive connector metadata, and `fetch_page` for live site files.
- Deno is not preinstalled: use `npx --yes deno@2.9.6` with tasks in `supabase/functions/deno.json` (`task check` lists entrypoints explicitly — add new functions there).
- Parallel `edit_file` calls on the **same file race** and silently overwrite. Edit same-file changes sequentially and grep-verify afterwards.
- SQL pitfalls: order public queries by `public_reported_at`, not `created_at`; qualify ambiguous `pg_proc.oid`; verify reviewer-only RPC output through the definer RPCs, not direct `authenticated` table reads.

## 6. Resume checklist for the next agent

1. Read this file; check the session branch note (branch/base may have rolled forward), `git status`, and open PRs.
2. Re-verify live state cheaply before trusting §1: `list_migrations`, `list_edge_functions`, secret **names** via `list_secrets`, report counts + cluster total via one SQL query, `gh release list`.
3. Ask the owner which of the four items to resume (default order 1 → 4). For items 1–3 the first move is an owner dashboard/secret action — give exact names/places, then verify and continue. For item 4, agent preps tracking and files whatever humans produce.
4. Land changes as small PRs through the approve → merge → verify loop; update this file (and `docs/RELEASE_SIGNING.md` where relevant) in the same PR whenever status changes.
