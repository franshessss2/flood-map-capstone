# User manual

## Start the website

Open the shared HTTPS website or start the local preview with `npm start` and open [http://127.0.0.1:4173](http://127.0.0.1:4173). A yellow banner identifies the demo. Demo entries are stored on the current browser. If someone is in immediate danger, call **911**. [National emergency hotline directory](https://ehotlines.e.gov.ph/).

## View the map

1. Open **Map** and choose a period, barangay or water depth.
2. Select a numbered circle to zoom in on a group. Select an individual dot to open the report. The legend identifies the four depth levels and the red shading for repeated reports.
3. Use **Reports in this view** below the map to browse recent matching reports with the keyboard. Use the map zoom buttons or the plus and minus keys when the map has focus.
4. Open **Statistics** to see barangay and month totals, water depth distribution, verification rate and average time to verify. **n/a** means the summary has insufficient data or is unavailable.

## Report a flood

1. Click **Report a flood** on the map or choose **Report flood** in the navigation.
2. Tap the flood location on the map, choose **Use my location** and grant permission, or enter latitude and longitude. To place a pin with the keyboard, focus the map, pan with the arrow keys, then choose **Use map center**.
3. Confirm the suggested barangay or enter it manually. Select the water depth. You can add a JPEG, PNG or WebP photo and a brief note. Leave out names, contact details and identifying photo details.
4. In live mode, complete the security check and choose **Submit report**. A sent report remains pending until CDRRMO verifies it.
5. If offline, the report stays on your device under **Saved reports**. Keep the site open and reconnect. In live mode, return to **Report flood** and complete the security check. Choose **Retry saved reports** if needed. You can discard an unsent draft from the same page.

Open **Advisories** for notices that are still active. The website shows expiry times in Manila time. Open the **Privacy notice** in the footer for more about report visibility and browser storage.

## Review reports as CDRRMO admin

1. Open **CDRRMO admin**. Use your authorized email and password in live mode, or `cdrrmo-demo` in the demo.
2. Review the pending total and new-report badge. Choose **Refresh reports** if live notifications are unavailable. The rainfall tile reports the most recent 24 completed hours of model data at the city reference point, when available.
3. Apply status, barangay and date filters. The through-date includes the whole date in Manila. Use **Previous** or **Next** to move across pages.
4. Select a report's barangay name in the table to open the location, note and photo. Select **Verify** to publish the report on the map or **Reject** and enter a reason. For several pending reports on the current page, use the checkboxes and one of the bulk actions.
5. Open a reviewed row to see its reviewer, time and rejection reason when present. Choose **Export filtered CSV** to download the matching reports, including audit fields. Keep the CSV within authorized review channels because it can include pending reports and notes.
6. Choose **Log out** when done.

## Manage advisories

Scroll to **Manage advisories** on the admin dashboard. Enter a title, message, severity and a future expiry in Manila time. Choose **Publish advisory**. Use **Edit** and **Save advisory** to update a notice, or **Delete** and confirm to remove it. Expired notices remain available to administrators and disappear from the public page.

## Install the web app

Open the site over HTTPS or localhost and look in your browser menu for **Install**, **Install page as app** or **Add to Home Screen**. Install options depend on the browser. After the first successful load, the app interface can reopen offline. The basemap depends on its online tile service.
