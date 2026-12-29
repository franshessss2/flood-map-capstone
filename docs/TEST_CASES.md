# PPFM validation matrix

The shared Supabase project is the source of truth. Browser tests mock public REST responses for repeatability; they do not create local records, demonstrate a reviewer password, or prove hosted intake. Record time-specific results in CI or a release record rather than changing this matrix.

## Source and static-build checks

| ID | Check | Expected result |
| --- | --- | --- |
| SRC-01 | Run `npm run lint` | JavaScript and test source pass linting. |
| SRC-02 | Run `npm test` | Unit tests for geometry, aggregation, identity, i18n, privacy, CSP, publishing, contrast, orientation-page routing, and PPFM icon assets pass. |
| SRC-03 | Run `npm run build` | The recreated `publish/` tree contains the configured public Supabase client, CSP-safe orientation page, self-hosted PPFM icons, live-data bootstrap, and no retired queue module. |
| SRC-04 | Run `npx playwright install chromium && npm run test:e2e` | The browser suite covers the plain-language orientation page, direct/reloadable routes, public-map behavior, localization, accessibility checks, and reviewer password recovery. |
| SRC-05 | Run `cd android && ./gradlew :app:assembleDebug` | The default Android wrapper packages successfully with its adaptive PPFM launcher artwork and hosted maintenance-page entry; `-PPPFM_MODE=deployed` selects the application-map entry without introducing a native report/review store. |
| SRC-05a | Run `cd android && ./gradlew :operator:assembleDebug` | The separate private controller APK packages with `com.ppfm.floodmap.operator`; it has no browser launcher, deployment token, or automatic live-mode request. |
| SRC-06 | Run `cd desktop && npm run prepare:runtime && npm run verify:runtime` | The Windows package is a hardened remote wrapper with the shared PPFM icon that begins at the hosted maintenance page and has no packaged local report runtime. |

## Browser behavior

| ID | Check | Expected result |
| --- | --- | --- |
| WEB-01 | Open the bare public entry | It redirects to the self-hosted maintenance page; direct application routes remain available for authorized use when deployed, and the fixed handoff marker never accepts an arbitrary destination. |
| WEB-01a | Switch the published marker from deployed to maintenance, then back to deployed | An open map/orientation document moves to maintenance on its next poll; an open maintenance document returns to the preserved orientation route or map route on its next poll/visibility check. |
| WEB-02 | Load the direct map route | `/map` rewrites to the shared `index.html` document without changing the clean browser path, bypasses the orientation page, remains reloadable, exposes **How it works** in the header, and reopens the orientation page from that action. Legacy `index.html#map` links remain supported. |
| WEB-03 | Load Map with an empty public REST response | Map shows zero verified reports and no fictional pins. |
| WEB-04 | Open Report, select a map point in a known barangay | The local boundary helper suggests the barangay; only unfinished location, barangay, depth, notes, and current step fields may be kept in session-only storage for the current tab. No photo file or local submission queue is created. |
| WEB-05 | Attempt submission before Turnstile/Edge deployment | Reporting fails closed with a secure-intake unavailable message; the unfinished session draft remains available until submitted or cleared. |
| WEB-09 | Leave a public page idle | Production uses a 10-minute idle period followed by a 30-second “Still there?” countdown; localhost/127.0.0.1 demo uses 20 seconds followed by 5 seconds. Staying returns to the public page; timeout stores only the public route/report step and opens the orientation page, where any click, including a link or walkthrough control, resumes it without a separate button. |
| WEB-09a | Leave an authenticated admin page idle | The same inactivity countdown signs the reviewer out after the warning period, clears private admin UI state, and returns focus to the admin sign-in form without resuming the reviewer session. |
| WEB-09b | Leave the authenticated reviewer route or simulate Auth sign-out/token-refresh failure | The reviewer session ends, private rows/details/selections/media are cleared, and returning to `#admin` requires sign-in again. A protected 401/403 uses the same cleanup path. |
| WEB-10 | Refresh an unfinished report, then choose **Clear unfinished report** | Location, barangay, depth, notes, and the current step restore in the same tab; a photo is not restored and must be selected again. Clear removes the session draft and resets the form. Admin routes never resume through the intro handoff. |
| WEB-06 | Open CDRRMO admin | Email/password login is shown; no browser-local practice password or auto-admin path exists. |
| WEB-07 | Reload after switching language | The default language returns to English; language choice is session-only and does not persist local client data. |
| WEB-08 | Inspect service-worker registrations and PPFM IndexedDB stores | Retired workers and legacy PPFM queues are removed. |

## Hosted production acceptance — required before public intake

| ID | Check | Expected result |
| --- | --- | --- |
| HST-01 | Verify `flood_private.report_city_boundary` after applying `supabase/city-boundary.sql` | Exact Puerto Princesa geometry exists and `insert_resident_report` rejects a known outside-city point. |
| HST-02 | Visit the deployed root, `/map`, direct legacy map, and orientation page | If maintenance activation is approved, the authorized host/CDN serves the maintenance page at the root and fixed handoff redirects preserve map versus orientation; after deployment, an open maintenance page returns to `/map` or the preserved orientation route. Otherwise hosted routing remains unchanged. `/map` remains a clean direct route, legacy `index.html#map` remains supported, **How it works** returns to the orientation page, and the header/PWA use the supplied PPFM artwork under the hosted CSP. |
| HST-03 | Use a fresh Turnstile token from `https://flood-map-capstone.pages.dev` | `submit-report` accepts one valid report and creates one pending row. |
| HST-04 | Submit an optional photo | Service stores one sanitized private JPEG within byte and dimension limits; metadata is stripped. |
| HST-05 | Retry an identical request ID | Intake is idempotent; no second report or photo object is created. |
| HST-06 | Sign in with the existing allowlisted reviewer | Reviewer can see pending reports and must choose an approximate grid-snapped location or withhold it. For a resident note, they must choose to withhold it, publish its original text, or enter a single-report redaction; they must also choose whether any photo is public. Only an approximate release has a public map pin; a withheld note is absent, a released entry shows a date without a precise time, and a withheld photo remains unavailable. A released photo loads through `public-photo`, while the private Storage route remains unavailable to anonymous callers. |
| HST-06a | Request `reports?select=lat,lng,note,photo_path,created_at,reviewed_at` as anonymous and as a non-allowlisted Auth user | Both receive a column-permission error; public map requests select only `public_lat`, `public_lng`, `public_note`, `public_photo_path`, and `public_reported_at` aliases. |
| HST-06b | Inspect a report released before phase two after applying the privacy migration | Its location, note, and photo start withheld. An allowlisted reviewer can deliberately update all release settings; exact coordinates, raw note text, precise timestamps, and private photo paths are never bulk-copied to public fields. |
| HST-06e | Apply `supabase/publication-audit.sql` to an existing privacy-release deployment | The migration is idempotent, adds `publication_updated_by` and `publication_updated_at`, and the `review_reports`, `set_report_publication`, and `admin_report_page` definitions assign/return the authenticated actor and server timestamp. No administrator or public release is created by the migration. |
| HST-06f | From the selected verified-report detail, type `DELETE` with a reason and confirm deletion in staging | Only the allowlisted AAL2 reviewer can invoke the endpoint. The function removes the exact private Storage photo through the Storage API first, then calls the one-report RPC; the row, cascaded notification/idempotency/legacy-photo records, and public-map reference disappear. A failed Storage step leaves the report row intact, a stale photo reference returns a clear refresh error, and no resident fields are written to the private deletion log. |
| HST-06c | Read the hosted Auth session settings after applying the reviewer policy | `sessions_inactivity_timeout` is 30 minutes and `sessions_timebox` is 12 hours; neither value is zero or missing. A staging session that crosses either configured boundary cannot refresh or call a protected reviewer RPC. |
| HST-06d | Run the retention preview and controlled staging reconciliation | Preview output contains only counts and private operator-only paths; confirmed orphan/expired objects are removed through the Storage API before their report rows, notification rows, and idempotency rows are removed. The run records dry-run/execute counts, leaves released objects protected until their report expires, and does not copy resident notes or photo bytes into the audit result. |
| HST-07 | Sign in with a non-allowlisted Auth user | Review, advisory management, and pending/private media access are denied. |
| HST-08 | Submit beyond rate limit from the same verified staging IP | Function returns `429` with `Retry-After`; a distinct staging egress is independently counted. |
| HST-09 | Check the default Realtime path and, only if approved, the optional alert webhook | The authenticated reviewer receives the pending queue notification and dashboard is the operational path. If email is configured, the signed webhook fires once without leaking private photo content; otherwise email is explicitly reported as unavailable, not silently assumed. |
| HST-10 | Build and launch Android/Windows replacements | Both begin at `https://flood-map-capstone.pages.dev/maintenance.html`, display the supplied PPFM artwork, and retain direct access to the same approved-origin application routes and hosted records as a browser. |

Playwright browser execution is environment-dependent because its Chromium binary is not present in this workspace. CI installs Chromium before running the suite.
