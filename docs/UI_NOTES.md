# UI design and accessibility decisions

This note records durable interface decisions. It is not a release report; current automated and hosted verification belongs in [TEST_CASES.md](TEST_CASES.md) and the CI results.

## Design system

- `css/tokens.css` centralizes spacing, radii, shadows, typography, color roles, and z-index layers. Spacing uses 8 px steps.
- The approved public-map layer uses a civic forest-green, warm-cream, sage, and restrained-coral palette. It keeps the paper-like civic presentation in system dark mode; focus/control borders and depth-chart marks meet the lower non-text threshold used by the tests.
- Public Sans Regular is vendored with its SIL Open Font License 1.1. It covers the Latin script used for Filipino interface text; system fonts supply heavier weights.
- The supplied PPFM pin artwork is self-hosted as optimized raster assets for the public header, orientation page, PWA/browser icons, Android launcher, and Windows wrapper. Supplemental controls use inline SVG and CSS motion rather than a separate icon or animation library.

## Safety, trust, and data meaning

- The persistent safety panel directs life-threatening emergencies in the Philippines to 911 and links to PAGASA guidance. PPFM is not a dispatch service, an official warning channel, or a substitute for official advice.
- The default identity is deliberately non-official. A local hotline, seal, organization name, or office contact remains hidden until the project owner supplies authorized values in `js/config.js`.
- Open-Meteo precipitation is presented as a model estimate. Reported water depth and flood-prone cells are context from reports, not PAGASA warning levels or predictions.
- Reports are protected until an authorized reviewer makes a decision. Location selection uses published barangay boundaries as a selection aid; it is not an address lookup or proof of an exact location.
- The application keeps only unfinished resident-report fields in session-only storage for the current browser tab: location, barangay, water depth, notes, and the current step. A visible clear control removes the draft; successful submission and starting a fresh report remove it too. Photo files are never persisted and must be selected again after a refresh. Review decisions and an offline submission queue are not stored locally.

## Interaction and responsive behavior

- Public routes use a 10-minute production inactivity threshold and a 30-second warning. Localhost/127.0.0.1 uses a 20-second demo threshold and a 5-second warning; the runtime selects this only from the local hostname, so the short timer is not shipped to production. A public timeout records only the public route and report step in session-only state before opening the orientation page. While that valid state exists, any click anywhere on the orientation page resumes it without adding a resume button, including clicks on walkthrough controls and links. Admin routes stop the guard and cannot be resumed through the intro handoff; leaving the reviewer route signs out and clears private rows, details, selections, and media before the public route opens. Auth sign-out, token-refresh failure, or a protected reviewer request denial uses the same cleanup path.
- Geolocation runs only after an explicit user action. It is shown for the current map session and is not sent to PPFM storage or services.
- Resident-facing status, validation, and failure copy raised from script (map status, location and photo errors, submission failures) carries Filipino text as well, so an error never arrives in English after switching language.
- The map filters collapse to a disclosure on the phone layout, stay user-controlled on the tablet layout, and are pinned open with an inert summary on the two-column layout. JavaScript and CSS share the 760 px and 1024 px breakpoints so the toggle is only clickable where a close press can stick. The filter count badge reports only deliberate changes from the shipped 30-day default, so a fresh map shows no count, and clearing filters returns the period to that default.
- The map route shares its name with the MapLibre canvas, so a fresh visit would otherwise land with the view heading, rainfall estimate, and tool band above the fold. A visit now starts at the view heading once the browser's own fragment scroll has landed.
- The 24-hour rainfall estimate is a member of the map tool band, not a heading-side card: the band spans the full map workspace above the canvas and side information, shares its row with **My location**, **Barangay boundaries**, and **Legend**, hugs the band's right edge, and shrinks its estimate text before wrapping so the buttons keep the left end. Below the phone breakpoint it takes its own full-width row under the buttons. Tablet and desktop give this complete workspace 40px of breathing room below the explanatory heading; phones stay compact.
- An empty report list only blames filters when a filter was actually chosen; with the shipped defaults it reports that the area has no verified reports yet, and the clear-filters action only appears when there is something to clear. A chosen barangay filter also survives a viewport refresh that cannot rebuild the full boundary list.
- The legend starts open on the wider layouts and hidden behind the compact toolbar control on phones. A legend the resident closes stays closed when the viewport crosses back above the phone breakpoint; only an untouched legend returns with the wider layout.
- The boundary overlay and legend are optional. Boundary labels provide map context without changing a report’s selected barangay.
- The orientation page is a five-step timed walkthrough over the same resident-facing copy: 6.5 s per step, progress segments you can click, a step counter, and one motion graphic per step. Steps cross-fade in over half a second with the copy rising in behind, rather than snapping. There are no Back/Pause/Next buttons: the space bar holds it still (announced in the step counter), arrow keys and Home/End navigate, and the timer also stops for keyboard focus, a hidden tab, and reduced motion. Without the script the steps read as ordinary sections, and links leave for the map from any step.
- A dictionary entry only matches a text node after the page trims it, so a key must not begin or end with a space; `tests/unit/i18n-static.test.js` fails the build if one does, or if a multi-word string in the shell has no Filipino entry. Keep sentences in one text node instead of splitting them around an inline link.
- The advisories view has its own loading and failure states, matching statistics and the map: a failed request says so inline and offers a retry rather than leaving an empty list.
- When the browser reports no connection, a status strip above the views says so and repeats the intake rule: reports already loaded stay on screen and new reports cannot be submitted. It reuses the practice-notice styling, is translated, and stays off printouts.
- The mobile report action reserves page-end space and lifts status messages above the fixed quick-report bar so a toast never covers the action., navigation reflows for narrow screens, and the map list can operate as a keyboard-accessible bottom sheet. Visible map-marker hit areas meet the project’s 44 px touch-target goal.
- The admin queue labels page-scoped summaries as page-scoped. Bulk review confirms the action and selected count; rejection reasons remain editable. Photo enlargement uses a native dialog and returns focus to its trigger.
- Charts identify their values as report counts, present an accessible summary, and use the shared depth palette. Printing uses the browser’s print dialog and print media styles.

## Motion and accessibility

- Portal interactions use short CSS transitions. Focus and status announcements are immediate. Reduced-motion preferences disable nonessential fades, shimmer, and sheet transitions.
- The public orientation page uses plain language to explain safe reporting, review, and approximate public release before linking to the map or report form. It does not auto-advance or depend on decorative illustrations. The public-map header has a dedicated **How it works** action, including at compact widths, so map users can return to it.
- Map motion is CSS-only and gated by `prefers-reduced-motion: no-preference`. Report pins and clusters scale in once per fresh draw and never on pan or zoom; flood-prone zones, boundary lines, and the location accuracy circle fade in once; the boundary control pulses while its GeoJSON loads; and selecting a report from the list pans for 300 ms when the zoom is unchanged. Zoom changes and reduced-motion sessions stay instant, and hidden tabs pause the remaining animations.
- Automated accessibility checks cover public views at representative viewport sizes, themes, and interface languages. They do not replace assistive-technology testing, physical-device review, authenticated-admin review, or live third-party Turnstile testing. See [ACCESSIBILITY_CHECKLIST.md](ACCESSIBILITY_CHECKLIST.md) for the criterion-by-criterion record.
- Validation errors expose `aria-invalid`, associate their explanatory text through `aria-describedby`, and use live status where appropriate. Dialogs support Escape and focus return.

## Language and known limits

- The header language control translates static interface text and common generated counts for the current page session. It does not alter user-entered reports or advisory copy.
- Filipino strings require native-speaker review before a public launch.
- Input photos may be JPEG, PNG, or WebP. The browser enforces source limits, resizes and converts images before protected submission; the server independently validates and re-encodes accepted image bytes.
- `APP_UPDATED` is a project-maintained accessibility-review date, not an automated deployment timestamp or a public footer revision label.

## References

- [WCAG 2.1](https://www.w3.org/TR/WCAG21/)
- [`@axe-core/playwright`](https://www.npmjs.com/package/@axe-core/playwright)
- [Public Sans](https://github.com/uswds/public-sans) and its [license](https://github.com/uswds/public-sans/blob/develop/LICENSE.md)
- [Republic Act No. 10173](https://officialgazette.gov.ph/2012/15/republic-act-no-10173/)
- [Boundary provenance](../data/BOUNDARIES.md)
