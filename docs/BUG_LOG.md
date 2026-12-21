# Bug log — public map, report, and stats surfaces

Defects found and fixed on this branch, in the order they were closed. Each entry
names what a resident or reviewer actually saw, what caused it, and the test that
keeps it closed. Entries are grouped only to keep the table readable.

## Fixed

| # | What you saw | Cause | Fix | Guard |
| - | ------------ | ----- | --- | ----- |
| 1 | Pressing the filters "×" between 761 and 1023 px made the panel flicker and come straight back. | Above the phone breakpoint the panel was pinned open by CSS, but the toggle was still drawn as a close control, so the click closed a panel that the next sync reopened. | The toggle is only operable where the panel is a real disclosure, and the open state follows the same breakpoint as the toggle's own visibility. | `tests/e2e/flood-map.spec.js`: "the filter toggle closes and stays closed on the tablet layout". |
| 2 | The filters badge read **1** on a freshly loaded map. | The shipped 30-day period was counted as an active filter, so the badge reported a filter nobody had chosen. | The badge compares the controls against their defaults instead of counting non-empty values. | `tests/e2e/flood-map.spec.js`: "a fresh map hides the filter count and clearing filters returns to the shipped default". |
| 3 | The 24-hour rainfall estimate floated on its own between the heading and the map, far from the controls it belongs to. | It was a grid child of the view header rather than part of the map tool band. | It is now the last item in the map tool band, beside the three map buttons, and fills whatever width the row leaves (full row when it wraps). | `tests/e2e/flood-map.spec.js`: "rainfall estimate sits at the right end of the map tool band"; `tests/unit/public-map-redesign.test.js`. |
| 4 | A fresh visit to `#map` (or a nav click) started you at the Leaflet canvas instead of the view heading, so the title and status line were cut off. | The initial scroll was left to the browser's hash behaviour, which knows nothing about a sticky header or a canvas that resizes after layout. | The visited view is aligned to its heading after routing, and the panning test scrolls the canvas into view before it drags. | `tests/e2e/flood-map.spec.js`: "a fresh map visit starts at the view heading instead of the map canvas". |
| 5 | An empty report list said the filters were to blame even when no filter had been chosen. | The empty state always used the filtered copy. | The copy branches: no reports in view vs. no reports matching the filters you set. | `tests/e2e/flood-map.spec.js`: "the empty report list only blames filters when a filter was chosen". |
| 6 | A chosen barangay filter silently reset itself, and an empty map was labelled as a filter problem. | Rebuilding the barangay list from the viewport alone dropped a selection the boundary request could not confirm. | A chosen barangay is kept in the option list, and the empty-map message distinguishes "nothing nearby" from "nothing matches". | `tests/e2e/flood-map.spec.js`: "a manual barangay choice survives a later pin without a boundary match". |
| 7 | In Filipino, map status lines, location and boundary errors, submission failures, and validation messages stayed in English. | Those strings are raised from script, not marked in the HTML, so the translation pass never saw them. | 32 dictionary entries added (391 keys total), plus a coverage test that scans every string literal passed to `toast`, `setLocationError`, `setMapDataStatus`, `new Error`, and `new RequestError`. | `tests/unit/i18n.test.js` coverage test; e2e "status and error copy follows the selected language". |
| 8 | Editing a file and reloading the preview appeared to change nothing until a hard refresh. | The preview server sent `Cache-Control: no-cache`, which still lets a browser reuse a stored copy. | Every preview response now sends `Cache-Control: no-store`. | Manual: `curl -sI /index.html` shows `no-store`. |
| 9 | A legend you closed came back open as soon as the viewport grew past the phone breakpoint. | The viewport sync forced the legend open on every non-phone layout. | The legend follows the resident's own choice; only an untouched legend returns with the wider layout. | e2e "a legend the resident closed stays closed when the viewport grows"; unit contract. |
| 10 | The statistics chart labelled its bars with the raw aggregate key, so the monthly chart read **2026-12** and the takeaway said "Month with the most verified reports: 2026-11". | The chart rendered the `YYYY-MM` grouping key straight into the label. | The key is formatted as a month and year in the page language, for both the bar label and the takeaway sentence. | `tests/e2e/flood-map.spec.js`: "the monthly chart names the month instead of printing a raw date" (English `Dec 2026`, Filipino `Dis 2026`). |
| 11 | Reaching the review step with no connection, then reconnecting, left the security check unrendered — the resident could not send the report without reloading the page. | The challenge widget was skipped while offline and nothing retried it once the connection returned, so the only control left on the step was a check that was not on the page. | The widget is requested again when the connection returns while the review step is open, and pressing send forces one more attempt; an existing widget is reset rather than rendered twice. | `tests/e2e/flood-map.spec.js`: "the security check starts once the connection returns". |
| 12 | When the advisories view could not reach the service it looked like there were no advisories — an empty list, with only a passing toast to say otherwise. | The view threw the request error up to the router, which shows a toast; the view itself had no empty, loading, or failure state. | The view shows a loading line, and on failure an inline alert with a retry button that also moves focus back to the view heading when it succeeds. | `tests/e2e/flood-map.spec.js`: "the advisories view says when it could not load instead of looking empty"; `tests/unit/view-request-version.test.js`. |
| 13 | In Filipino, the accessibility page's explanation of the map canvas stayed in English, the phone nav still read "Stats" and "Alerts", and eleven dictionary entries could never take effect. | The page trims a text node before looking it up, so any entry whose key begins or ends with a space is unreachable; the explanation was also split across an inline link, so no single text node matched a sentence-sized entry. | The sentence is now one translatable unit with a standalone link label, the phone nav and reference label have entries, and the eleven unreachable keys are gone. | `tests/unit/i18n-static.test.js` (no key may carry edge whitespace; every multi-word static string must translate) plus e2e assertions in "status and error copy follows the selected language". |
| 14 | Status messages covered the fixed "Report a flood" bar on every phone view except map and report. | The toast sat 16 px from the bottom with a higher stacking order than the quick-report bar. | The toast clears the bar and its safe area whenever that bar is showing. | `tests/unit/public-map-redesign.test.js` contract. |
| 15 | At the desktop/tablet split, the rainfall card wrapped into the map column, leaving the filters and report list visually detached on the right and making the tool band feel misaligned. | The toolbar was nested inside the canvas column, so its flex row could never use the width of the side panel beside it. | The toolbar now spans the full map workspace above the canvas and side column; its buttons stay left and the rainfall card uses the remaining right-hand space. | `tests/e2e/flood-map.spec.js`: "the rainfall estimate sits at the right end of the map tool band"; `tests/unit/public-map-redesign.test.js`. |
| 16 | The desktop filter card had an empty strip on its right, making the selects look narrower than the card and leaving the red-boxed side panel visually unfinished. | A legacy `.map-filters` rule for the old floating desktop bar still supplied `max-width: calc(100% - 88px)`, `min-width`, `position`, and `z-index` inside the new side card. | The civic side-card layout resets those inherited properties so the filter body and controls fill the panel. | `tests/e2e/flood-map.spec.js`: "desktop filter controls fill the side card instead of inheriting the floating-bar width cap"; `tests/unit/public-map-redesign.test.js`. |
| 17 | The map controls, rainfall card, and filter stack sat too close to the explanatory heading after the workspace was moved into its final two-column layout. | The new grid started immediately after the heading's normal margin, with no layout-specific breathing room. | Tablet and desktop workspaces now get 40px of top padding as one unit; compact phones keep their existing tighter spacing. | `tests/e2e/flood-map.spec.js`: "a fresh map visit starts at the view heading instead of the map canvas"; `tests/unit/public-map-redesign.test.js`. |
| 18 | Trying to submit from the Arena/local preview showed "Security check unavailable" even while online, with no useful next step. | The production Turnstile site key is hostname-bound to `flood-map-capstone.pages.dev`; the preview host cannot complete that challenge, but the UI reported it as a network failure. | The preview detects the approved-origin mismatch and links to the published reporting site. Production still requires the real Turnstile token and the Edge Function still verifies it server-side. | `tests/e2e/flood-map.spec.js`: preview security-check assertions; `tests/unit/i18n-static.test.js`. |

## Checked and found clean

These passes ran against the built site with the live API mocked, and produced no
defects to fix. They are worth keeping in the report as evidence.

- **320 px layout** — the narrowest supported width — on map, report, and stats: no
  horizontal overflow, no clipped text, no control under 24 px, reflow intact.
- **Print** on map and stats: no page overflow; navigation, buttons, toasts, and the
  footer cards are suppressed as intended.
- **Runtime errors**: filters, report list, report selection, legend, boundary toggle,
  language switch, report validation, and navigation across map → report → stats →
  advisories → map, at 390 and 1280 px, produced no page errors and no console errors.
- **In-page navigation landing**: nav and footer links at 390, 430, 768, 900, and
  1280 px never leave a view heading under the sticky header.

## Known limits, kept on purpose

- **No offline cache.** The service worker is deliberately self-retiring and caches
  nothing; reports are never stored on the device. A lost connection is announced in a
  status strip above the views, the already-loaded reports stay on screen, and intake
  refuses a submission with an explanation.
- **Admin and reviewer surfaces are English-only.** Only the resident-facing surface
  is translated.
- **Map tiles need the network.** The canvas is a live tile layer; print output shows
  whatever is already loaded.
- **The orientation page is English only.** `intro.html` predates the language toggle and has
  no translated copy of its own; the toggle lives on the main page.
- **Advisory text is authored, not translated.** Advisories and resident notes render
  as written, as do barangay names.
