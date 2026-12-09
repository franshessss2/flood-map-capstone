# User manual

## Start the website

Open the shared HTTPS website or start the local preview with `npm start` and open [http://127.0.0.1:4173](http://127.0.0.1:4173). A practice-mode notice explains that sample entries are fictional and stored only in the current browser. This capstone prototype is not monitored as an emergency channel. For urgent situations, follow local official emergency instructions; the [national emergency hotline directory](https://ehotlines.e.gov.ph/) is an official reference.

Choose **Filipino** in the header to translate the interface. Choose **English** to return. The current browser remembers this choice. Report notes and published advisory content are shown as entered.

## View the map

1. Open **Map**. Read the current advisory and rainfall estimate if available, then choose a period, barangay or water depth.
2. Select a numbered circle to zoom in on a group. Select an individual marker to open the report. The legend names the depth levels and explains the configured flood-prone zone threshold.
3. Use **Reports in this view** below the map to browse recent matching reports with the keyboard. Use the map zoom buttons or the plus and minus keys when the map has focus.
   On a phone, choose **Peek**, **Half** or **Full** to resize the report-list sheet; the controls work by touch and keyboard. The mobile **Report a flood** bar appears on Statistics, Advisories, Admin and legal-information views, and is hidden on Map and Report.
4. Open **Statistics** to see barangay and month totals, water depth distribution, verification rate and average time to verify. Each chart gives its report count, scale label and a short summary of the highest value. Choose **Print this page** for a black-on-white print layout. **n/a** means the summary has insufficient data or is unavailable.

## Report a flood

1. Click **Report a flood** on the map or choose **Report flood** in the navigation.
2. In **Location**, tap the map, choose **Use my location** and grant permission, or open **Enter coordinates manually**. Choose **Next: Details**.
3. Confirm the suggested barangay or enter it manually. Choose a water-depth radio option. You can attach a JPEG, PNG or WebP image up to 12 MB; the browser resizes it and sends a re-encoded JPEG up to 500 KB. Add a short note without names or contact details. Choose **Review and send**.
4. Review the barangay, coordinates, depth, note and photo. Go back to change a detail, or choose **Submit report**. When delivery succeeds, copy the displayed reference ID if needed. The report remains pending until CDRRMO verifies it and appears on the public map only after review.
5. If offline, the report stays on your device under **Saved reports**. Keep the site open and reconnect. In live mode, return to **Report flood** and complete the security check. Choose **Retry saved reports** if needed. You can discard an unsent draft from the same page.

Open **Advisories** for notices that are still active. The website shows expiry times in Manila time. Open the **Privacy notice** in the footer for more about report visibility and browser storage.

## Review reports as CDRRMO admin

1. Open **CDRRMO admin**. Use your authorized email and password in live mode, or `cdrrmo-demo` in the local practice environment.
2. Review the pending total and new-report badge. The queue summary shows the pending count and age of the oldest item on the currently loaded page. Choose **Refresh reports** if live notifications are unavailable. The rainfall tile reports the most recent 24 completed hours of model data at the city reference point, when available.
3. Apply status, barangay and date filters. The through-date includes the whole date in Manila. Use **Previous** or **Next** to move across pages.
4. Select a report's barangay name in the table to open its location, note and photo. Select the photo to open a larger preview. Select **Verify** to publish the report on the map or **Reject** and enter a reason. For several pending reports on the current page, use the checkboxes and one of the bulk actions; confirm the affected count before proceeding. Rejection reason presets can be edited before submission.
5. Open a reviewed row to see its reviewer, time and rejection reason when present. Choose **Export filtered CSV** to download the matching reports, including audit fields. Keep the CSV within authorized review channels because it can include pending reports and notes.
6. Choose **Log out** when done.

## Manage advisories

Scroll to **Manage advisories** on the admin dashboard. Enter a title, message, severity and a future expiry in Manila time. Choose **Publish advisory**. Use **Edit** and **Save advisory** to update a notice, or **Delete** and confirm to remove it. Expired notices remain available to administrators and disappear from the public page.

## Install the web app

Open the site over HTTPS or localhost and look in your browser menu for **Install**, **Install page as app** or **Add to Home Screen**. Install options depend on the browser. After the first successful load, the app interface can reopen offline. The basemap depends on its online tile service.
