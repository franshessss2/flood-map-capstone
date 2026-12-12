# PPFM validation matrix

The application now uses the shared Supabase project as the source of truth. Browser tests mock only public REST responses; they do not create local records, demonstrate a local reviewer password, or validate production intake.

## Source and static-build checks

| ID | Check | Expected result | Status |
| --- | --- | --- | --- |
| SRC-01 | Run `npm run lint` | JavaScript and test source pass linting. | Passed locally |
| SRC-02 | Run `npm test` | Unit tests for geometry, aggregation, identity, i18n, CSP publish assets, and contrast pass. | Passed locally |
| SRC-03 | Run `npm run build` | Static publish tree includes the configured public Supabase client, CSP-safe `intro.html` walkthrough assets, live-data bootstrap, and no retired queue module. | Passed locally |
| SRC-04 | Run `cd desktop && npm run prepare:runtime && npm run verify:runtime` | Windows package is a hardened remote wrapper that begins at the hosted walkthrough with no packaged local report runtime. | Pending this update |
| SRC-05 | Inspect Android wrapper source | Only the approved HTTPS origin and hosted walkthrough path are embedded; no native report/review store, cleartext traffic, or file/content access is enabled. | Pending this update |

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
| HST-01 | Verify `flood_private.city_boundary` after applying `supabase/city-boundary.sql` | Exact Puerto Princesa geometry exists and `insert_resident_report` rejects a known outside-city point. |
| HST-02 | Use a fresh Turnstile token from `https://flood-map-capstone.pages.dev` | `submit-report` accepts one valid report and creates one pending row. |
| HST-03 | Submit an optional photo | Service stores one sanitized private JPEG within byte and dimension limits; metadata is stripped. |
| HST-04 | Retry an identical request ID | Intake is idempotent; no second report or photo object is created. |
| HST-05 | Sign in with the existing allowlisted reviewer | Reviewer can see pending reports, review one, and public browser sees it only after verification. |
| HST-06 | Sign in with a non-allowlisted Auth user | Review, advisory management, and pending/private media access are denied. |
| HST-07 | Submit beyond rate limit from the same verified staging IP | Function returns `429` with `Retry-After`; a distinct staging egress is independently counted. |
| HST-08 | Check Realtime and optional alert webhook | Reviewer receives pending notification; configured alert fires once without leaking private photo content. |
| HST-09 | Build and launch Android/Windows replacements | Both begin at `https://flood-map-capstone.pages.dev/intro.html`; visible walkthrough controls open the same approved-origin map and hosted records as a browser without autoplay. |

Playwright browser execution is environment-dependent because its Chromium binary is not present in this workspace. CI installs Chromium before running the suite.
