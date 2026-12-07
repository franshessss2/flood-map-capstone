# Capstone test cases

The local validation used Node.js 26.13.1, ESLint 10.16.0, Playwright 1.65.2 with Chromium, and Deno 2.9.6 on Windows. GitHub Actions uses Node.js 24.23.0 on Ubuntu 24.04. Browser tests run in isolated demo contexts with scripted geolocation, stub tiles, and an unavailable weather request. The static server exercises the production CSP header and real bundled boundary data.

```sh
npm ci
npx playwright install chromium
npm run lint
npm test
npm run test:e2e
npx --yes deno@2.9.6 task --config supabase/functions/deno.json check
npx --yes deno@2.9.6 task --config supabase/functions/deno.json lint
npx --yes deno@2.9.6 task --config supabase/functions/deno.json test
```

## Implemented checks

| ID | Scenario and procedure | Expected result | Actual result |
| --- | --- | --- | --- |
| DEM-01 | Open the archived ES-module split at commit `545af92`. Use the map, submit a report, verify it as demo admin, then open Statistics. | The map and seeded reports load. Pending reports stay off the map. Verification adds the report, and statistics render. | Passed in Chromium. The public count stayed at 12 after submission and rose to 13 after verification. Statistics rendered with zero uncaught page errors. |
| REP-01 | Submit a demo report with scripted GPS in San Manuel and review it from the admin table. Open the public marker through the reports list. | The report starts pending. The verified count increases by one after review, and the visible marker opens the new report. | Passed in Playwright. The public count stayed unchanged until verification, then increased by one and the popup showed the submitted note. |
| SEC-01 | Submit literal HTML characters in a report note. Review it and open the map popup. Read the local preview response headers. | The note renders as text. The preview sends a CSP without inline script or evaluation exceptions and serves only published assets. | Passed in Playwright and unit tests. The popup showed the literal text, had zero injected elements, and the strict CSP was present. Requests for `.git/config` and `.env.example` returned 404. |
| GEO-01 | Load the source geometry and test a San Manuel point. Simulate the geometry request failing. | The point selects San Manuel. A load failure preserves all official names for manual use. | Passed in Node and Playwright. The local file indexed 66 barangays and the failure path retained all 66 options. |
| MAP-01 | Count nearby verified, pending, old and future reports with the flood-prone cell helper. | Only verified reports in the requested time window count. The zone appears at the configured threshold and is centered on the contributing reports. | Passed in Node, including the exact 90-day boundary and a four-report threshold excluding the three-report cell. |
| VAL-01 | Call report validation with valid data, swapped coordinates, out-of-area or nonnumeric values, invalid depth and overlong text. | Valid fields are normalized. Bad fields are rejected. | Passed in Node. Tests also verified Manila midnight and rejection of an impossible calendar date. |
| ADM-01 | Filter for pending records, bulk reject them with a reason, filter for rejected, open the review detail and download CSV. | The pending view clears. Audit fields and reason appear. The CSV contains the filtered rows only and uses safe quoting. | Passed in Playwright and Node. The downloaded file had the filtered row count, audit columns and the submitted reason. |
| ADM-02 | Leave demo admin open and submit a new report in a second tab using the same browser profile. | The admin badge increments, opens the refreshed pending list, and clears when opened. | Passed in Playwright using browser storage events. Hosted Supabase Realtime is covered by STG-04. |
| ADV-01 | Publish a future advisory as admin, read it publicly, edit it, and delete it. | Public content reflects the create, edit and delete operations. | Passed in Playwright. The public page showed the advisory, displayed the edited message, and returned to the empty state after deletion. |
| PWA-01 | Go offline after the service worker controls the page. Submit a demo report, reload offline, and reconnect. | The static shell loads offline and the queue retains the report. Reconnection delivers it once. | Passed in Playwright. One draft survived reload, the queue emptied on reconnect, and the matching pending report appeared once. |
| PWA-02 | Request the manifest and every referenced icon from the preview. | The standalone manifest and PNG icons are served successfully. | Passed in Playwright. OS installation and offline live-mode challenge completion are staging checks. |
| UI-01 | At 390 px in dark mode, tab to the skip link, activate it, and read computed colors for the map's main action. | The map page fits without horizontal overflow, focus is visible, skip moves focus to the main region, and action text has at least 4.5:1 contrast. | Passed in Playwright. This is a targeted keyboard and contrast check. |
| UI-02 | Publish a current demo advisory, return to Map, compare the advisory, rainfall readout, filters, map and KPI order, then use the keyboard skip-map link. | The visible content follows that order. The skip link opens and focuses the report-list disclosure. | Passed in Chromium Playwright after the focus fix; targeted test `the map screen orders its advisory, rainfall, filters, map and KPIs`. |
| UI-03 | Start demo mode with an empty local report list and open the report-list disclosure. | It states `No verified flood reports match these filters.`; Clear filters is available and works. | Passed in Chromium Playwright; test `zero results show the requested clear-filters action`. |
| UI-04 | Observe layout-shift entries from the first demo Map render through font load and data display. | Cumulative layout shift stays below 0.1. | Passed in Chromium Playwright. Measured CLS: 0.0235 in the latest run. |
| UI-05 | Complete Location, Details, Review and send using keyboard navigation only. Confirm the final summary and receipt. | The step heading receives focus after each transition, radio depth is operable, the report is delivered, and a reference ID is shown. | Passed in Chromium Playwright; test `the three-step report flow is operable with the keyboard`. |
| UI-06 | Enter coordinates outside the Puerto Princesa reporting area. | A readable inline message appears beside the location map and no toast is used. | Passed in Chromium Playwright; test `out-of-area coordinates are explained beside the location map`. |
| WTH-01 | Request Open-Meteo for the configured coordinates. Load the demo admin page with the provider unavailable. | The endpoint returns hourly precipitation in millimeters with Manila timestamps. Admin review stays usable with missing rainfall. | Passed. The live API returned 48 timestamps and 48 precipitation values. With the browser request blocked, admin showed `n/a` and review still worked. |
| IMG-01 | Re-encode a JPEG with a metadata comment and try malformed and oversized-dimension bytes. | Valid pixels and dimensions are preserved. Metadata, invalid bytes and excessive dimensions are rejected or removed as applicable. | Passed two local Deno tests. The Edge type check and lint also passed. |

## Hosted staging acceptance

Use a separate Supabase project and test-only account identities. Create records expressly for testing and clean them up after the checks. Record the project, date, operators and outcomes in the Actual result column during acceptance.

| ID | Scenario and procedure | Expected result | Actual result |
| --- | --- | --- | --- |
| STG-01 | Check public, authenticated non-admin, and allowlisted admin behavior with a pending report. Disable public signups. | Public and non-admin sessions cannot read pending rows or moderate reports. The allowlisted admin can review. Signup remains closed. | Database policies and review behavior passed local database checks. Hosted Auth and PostgREST acceptance pending. |
| STG-02 | Submit a Turnstile-verified report, retry its existing submission ID, submit an equivalent nearby report within 15 minutes, and check rate-limit behavior from controlled networks. | Successful intake creates one pending report. Retries retain the original ID. Separate equivalent submissions are rejected. The sixth intake attempt in one IP window receives HTTP 429. | Local database checks passed duplicate suppression, stable retry IDs and throttling. Hosted Turnstile and trusted ingress behavior pending. |
| STG-03 | Upload a test photo, request it as public and admin while pending, and request it again after verification. | An admin can review the pending photo. Public access opens only after verification, through the Storage policy. Invalid or oversized media is refused. | JPEG sanitizer tests passed. Hosted Storage and its policy enforcement pending. |
| STG-04 | Open two browser sessions and submit a valid pending report while watching the admin badge and webhook results. | Supabase Realtime updates the badge. The configured Resend recipient receives one pending-report alert. | Demo cross-tab notification passed. Hosted Realtime and email delivery pending. |
| STG-05 | Test three admin result pages using date and barangay filtering. Verify selected pending records and export the filtered set. | Paging and count are consistent, review preserves audit fields, and export contains the filter across every result page. | Demo bulk review and filtered export passed. Hosted multi-page acceptance pending. |
| STG-06 | Install the app from the HTTPS site on the target desktop and mobile browsers. Queue a live report offline, reconnect, and complete a fresh Turnstile challenge. | The installed shell starts, the queue survives reconnect, and one pending report is created after challenge verification. | Demo shell, offline storage, and reconnect delivery passed in Chromium. OS installation and live challenge flow pending. |
| STG-07 | Run CI on the hosted GitHub repository and check the actual run result. | The pinned jobs run lint, both unit suites, and Chromium browser tests. | Equivalent local commands executed successfully. Hosted workflow run pending. |
