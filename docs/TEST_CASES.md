# PPFM validation matrix

The shared Supabase project is the source of truth. Browser tests mock public REST responses for repeatability; they do not create local records, demonstrate a reviewer password, or prove hosted intake. Record time-specific results in CI or a release record rather than changing this matrix.

## Source and static-build checks

| ID | Check | Expected result |
| --- | --- | --- |
| SRC-01 | Run `npm run lint` | JavaScript and test source pass linting. |
| SRC-02 | Run `npm test` | Unit tests for geometry, aggregation, identity, i18n, CSP publish assets, and contrast pass. |
| SRC-03 | Run `npm run build` | The static publish tree contains the configured public Supabase client, CSP-safe walkthrough assets, live-data bootstrap, and no retired queue module. |
| SRC-04 | Run `cd desktop && npm run prepare:runtime && npm run verify:runtime` | The Windows package is a hardened remote wrapper that begins at the hosted walkthrough with no packaged local report runtime. |
| SRC-05 | Inspect Android wrapper source | Only the approved HTTPS origin and hosted walkthrough path are embedded; no native report/review store, cleartext traffic, file URLs, or unrequested WebView permissions are enabled. Report-photo selection uses an explicit image-only system picker with a temporary content URI and no storage/media permission; content URL access is reset on navigation. |

## Browser behavior

| ID | Check | Expected result |
| --- | --- | --- |
| WEB-01 | Load Map with an empty public REST response | Map shows zero verified reports and no fictional pins. |
| WEB-02 | Open Report, select a map point in a known barangay | The local boundary helper suggests the barangay; no report is stored in browser storage. |
| WEB-03 | Attempt submission before Turnstile/Edge deployment | Reporting fails closed with a secure-intake unavailable message; no local queue is created. |
| WEB-04 | Open CDRRMO admin | Email/password login is shown; no browser-local practice password or auto-admin path exists. |
| WEB-05 | Reload after switching language | The default language returns to English; language choice is session-only and does not persist local client data. |
| WEB-06 | Inspect service-worker registrations and PPFM IndexedDB stores | Retired workers and legacy PPFM queues are removed. |

## Hosted production acceptance — required before public intake

| ID | Check | Expected result |
| --- | --- | --- |
| HST-01 | Verify `flood_private.report_city_boundary` after applying `supabase/city-boundary.sql` | Exact Puerto Princesa geometry exists and `insert_resident_report` rejects a known outside-city point. |
| HST-02 | Use a fresh Turnstile token from `https://flood-map-capstone.pages.dev` | `submit-report` accepts one valid report and creates one pending row. |
| HST-03 | Submit an optional photo | Service stores one sanitized private JPEG within byte and dimension limits; metadata is stripped. |
| HST-04 | Retry an identical request ID | Intake is idempotent; no second report or photo object is created. |
| HST-05 | Sign in with the existing allowlisted reviewer | Reviewer can see pending reports and must choose an approximate grid-snapped location or withhold it. For a resident note, they must choose to withhold it, publish its original text, or enter a single-report redaction; they must also choose whether any photo is public. Only an approximate release has a public map pin; a withheld note is absent, a released entry shows a date without a precise time, and a withheld photo remains unavailable. |
| HST-05a | Request `reports?select=lat,lng,note,photo_path,created_at,reviewed_at` as anonymous and as a non-allowlisted Auth user | Both receive a column-permission error; public map requests select only `public_lat`, `public_lng`, `public_note`, `public_photo_path`, and `public_reported_at` aliases. |
| HST-05b | Inspect a report released before phase two after applying the privacy migration | Its location, note, and photo start withheld. An allowlisted reviewer can deliberately update all release settings; exact coordinates, raw note text, precise timestamps, and private photo paths are never bulk-copied to public fields. |
| HST-06 | Sign in with a non-allowlisted Auth user | Review, advisory management, and pending/private media access are denied. |
| HST-07 | Submit beyond rate limit from the same verified staging IP | Function returns `429` with `Retry-After`; a distinct staging egress is independently counted. |
| HST-08 | Check Realtime and optional alert webhook | Reviewer receives pending notification; a configured alert fires once without leaking private photo content. |
| HST-09 | Build and launch Android/Windows replacements | Both begin at `https://flood-map-capstone.pages.dev/intro.html`; the walkthrough advances automatically and its tap/click/Enter handoff opens the same approved-origin map and hosted records as a browser. |

Playwright browser execution is environment-dependent because its Chromium binary is not present in this workspace. CI installs Chromium before running the suite.
