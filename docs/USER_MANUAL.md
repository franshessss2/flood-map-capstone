# Puerto Princesa Flood Map · User guide

PPFM is a shared HTTPS service for community flood context in Puerto Princesa City. It is **not** emergency dispatch or an official warning channel. For immediate danger, call **911** first and follow official PAGASA and local-government guidance.

## Start, return to, or install PPFM

- Open `https://flood-map-capstone.pages.dev` to read a short orientation page about safe reporting, review, and approximate public map releases.
- Open `https://flood-map-capstone.pages.dev/map` to go straight to the public map, or `https://flood-map-capstone.pages.dev/index.html#admin` for CDRRMO reviewer sign-in. Legacy `index.html#map` links remain supported.
- From the public map, select **How it works** in the header to return to the orientation page. The control stays available in the compact header.
- A supported browser may offer its standard install option after loading the hosted site. The installed PWA, Android app, and Windows app all open the same orientation page and shared service; they do not contain a separate map or report database.

The map, verified reports, advisories, resident submissions, and reviewer decisions use the shared service. While you work, PPFM keeps only unfinished report fields in session-only storage for the current browser tab so a refresh can restore the location, barangay, depth, notes, and current step. Use **Clear unfinished report** to remove it; submission and **Report another** also start clean. Photo files are never saved in the tab and must be selected again after a refresh. Review decisions and an offline submission queue are not kept on your device.

If a public page is inactive for 10 minutes in production, PPFM shows a 30-second **Still there?** countdown. Select **Stay on this page** to continue. The localhost/127.0.0.1 demo uses 20 seconds of inactivity and a 5-second warning so the flow can be tested quickly. A timeout returns only public routes to the orientation page; click anywhere on that page, including its links or walkthrough controls, to reopen the last public route and report step. Authenticated reviewer pages use the same warning and sign the reviewer out after the countdown; leaving the reviewer route also signs out immediately. Auth session loss or a denied protected request uses the same cleanup, so private admin state is cleared and the sign-in form is shown again.

## Public map

1. Select **Map** to view CDRRMO-verified flood observations and recurring flood-prone cells.
2. Narrow the display by time period, barangay, or water depth. These filters change only what you see; they do not alter shared records.
3. Enable **Barangay boundaries** for geographic context. Boundaries help select a barangay but do not prove an exact report location.
4. Use **My location** only if it is safe and you want map context. Your browser or app asks before providing location, and PPFM does not store that device location merely because you viewed the map.
5. Read a report from the map or the report list. A visible pin is an approved approximate release, not an exact submitted coordinate, a prediction, or an official warning level.

## Reporting a flood

1. For immediate danger, call **911** first. Do not enter floodwater or delay emergency action to make a report.
2. Select **Report flood**, place a pin or enter coordinates, and check the suggested barangay. Correct it manually if needed.
3. Select the closest water depth that you can safely observe. Do not enter floodwater to measure it.
4. Add a short note or safe photo only when useful. Avoid faces, vehicle plates, names, phone numbers, house numbers, addresses, and other personal information.
5. Review the details, complete the security check, and submit. A successful submission receives a reference ID and remains pending until a reviewer verifies or rejects it.

Reporting is intentionally unavailable when the protected production intake is not deployed or cannot be verified. The form fails closed instead of creating an offline submission queue; an unfinished form can still be recovered in the current tab after a refresh.

## Reviewer workflow

1. Open **CDRRMO admin** and sign in using an existing authorized Supabase Auth account.
2. Accounts must also be in the reviewer allowlist. A valid login alone does not grant moderation access.
3. If a reviewer forgets a password, choose **Forgot password?**, enter the reviewer email, then use the one-time link sent to the approved PPFM web origin. Choose a new password with at least 12 characters and sign in again. The request message does not reveal whether an email belongs to a reviewer account.
4. Review pending reports, inspect an authorized private photo when present, and verify or reject with a clear reason.
5. Before verification, explicitly choose a roughly 220-metre grid-snapped public location or keep the location off the map. Exact submitted coordinates remain reviewer-only, and public entries show only a reporting date rather than an exact submission time.
6. For a resident note, explicitly choose **Withhold**, **Publish original**, or **Publish a redacted note**. Redact one report at a time and remove names, phone numbers, house numbers, addresses, faces, plates, and other identifying details.
7. Keep every photo private unless its visible content is safe for public release; check for faces, vehicle plates, house numbers, addresses, and other identifying details. A photo can be public only with an approximate map release. Use **Change public release** to review these choices for an existing verified report.
8. Only the approved approximate location, deliberately released note, reporting date, and deliberately released photo can become publicly readable. Pending, rejected, and withheld report details remain restricted.

## Privacy and limits

- PPFM sends a resident submission to the shared service only after protected intake validation.
- Unverified or rejected reports are kept for up to 30 days. Verified reports and any approved public map release are kept for up to 24 months; private photos follow the same report period. The operator retention run also removes short-lived idempotency and rate-limit records according to the [retention policy](RETENTION_POLICY.md).
- It does not promise a review time, emergency response, route safety, weather warning, or flood forecast.
- Rainfall is a model estimate, not an official rain gauge or warning. Consult official PAGASA and local-government channels for emergencies and planning.
- Filipino interface text is a draft and needs native-speaker review before public launch.
- A map marker or recurring-report cell is community context. Always check current official guidance before making safety or travel decisions.
