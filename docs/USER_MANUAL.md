# Puerto Princesa Flood Map · User guide

PPFM is a shared HTTPS service for community flood context in Puerto Princesa City. It is **not** emergency dispatch or an official warning channel. For immediate danger, call **911** first and follow official PAGASA and local-government guidance.

## Start, return to, or install PPFM

- Open `https://flood-map-capstone.pages.dev` to begin the guided walkthrough. It advances automatically; use Arrow keys or a swipe to move between steps, and tap/click the guide or press Enter to open the map.
- Open `https://flood-map-capstone.pages.dev/index.html#map` to go straight to the public map, or `https://flood-map-capstone.pages.dev/index.html#admin` for CDRRMO reviewer sign-in.
- From the public map, select **Intro guide** in the header to replay the walkthrough. The control stays available in the compact header.
- A supported browser may offer its standard install option after loading the hosted site. The installed PWA, Android app, and Windows app all open the same walkthrough and shared service; they do not contain a separate map or report database.

The map, verified reports, advisories, resident submissions, and reviewer decisions use the shared service. PPFM does not keep report drafts or review decisions on your device.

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

Reporting is intentionally unavailable when the protected production intake is not deployed or cannot be verified. The form fails closed instead of saving a device-local draft.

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
- It does not promise a review time, emergency response, route safety, weather warning, or flood forecast.
- Rainfall is a model estimate, not an official rain gauge or warning. Consult official PAGASA and local-government channels for emergencies and planning.
- Filipino interface text is a draft and needs native-speaker review before public launch.
- A map marker or recurring-report cell is community context. Always check current official guidance before making safety or travel decisions.
