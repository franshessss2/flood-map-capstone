# UI polish notes

## Design system

The interface keeps the existing teal as the operational color and uses deep navy for the header band, primary actions, and focus accents. Navy has a strong white-text contrast in both color schemes. Teal remains the map and chart accent. Spacing tokens use 8 px steps; radii, shadows, typography, and z-index layers are centralized in `css/tokens.css`.

| Role | Light token | Dark token | Use |
| --- | --- | --- | --- |
| Surface | `--surface` | `--surface` | Page background |
| Raised surface | `--surface-raised` | `--surface-raised` | Cards, forms, dialogs |
| Main text | `--ink` | `--ink` | Headings and body |
| Muted text | `--ink-muted` | `--ink-muted` | Supporting text |
| Primary teal | `--primary` | `--primary` | Map, links, data marks |
| Deep navy | `--accent` | `--accent` | Main actions, header, focus |
| Depth | `--depth-ankle` through `--depth-chest` | same fixed values | Map, legend, charts |
| Status | `--success`, `--warning`, `--danger`, `--info` | same roles | Status text and surfaces |

Public Sans Regular 2.001 is vendored from the official repository at commit `c7923167a592d941646f99fb7b5fba17aa7d69e1`. The upstream project describes it as Latin-only, which covers Filipino orthography; all Filipino copy still needs native-speaker review. The included license file is SIL Open Font License 1.1.

The contrast unit tests read light, dark and increased-contrast values from the CSS token blocks. They check text pairs against 4.5:1 and focus/control borders and depth-chart marks against 3:1. Public Sans is static Regular; the system stack handles heavier weights. The app uses inline SVG icons and CSS motion only; it adds no icon or animation library.

## Verification sources (checked 7 December 2026)

- WCAG 2.1 Recommendation and latest published version: <https://www.w3.org/TR/WCAG21/>
- `@axe-core/playwright` 4.14.1 package and MPL-2.0 license: <https://www.npmjs.com/package/@axe-core/playwright>
- Public Sans upstream, version and language coverage: <https://github.com/uswds/public-sans>
- Public Sans license: <https://github.com/uswds/public-sans/blob/develop/LICENSE.md>
- Republic Act No. 10173 published text: <https://officialgazette.gov.ph/2012/15/republic-act-no-10173/>
- COD-AB dataset, resource metadata, and license links are recorded in [data/BOUNDARIES.md](../data/BOUNDARIES.md).
- Pasted motion references are used for ideas only: <https://designspells.com>, <https://animista.net>, <https://uiverse.io>, <https://hyperui.dev>, and <https://footer.design>. No markup or code is copied.

## Safety and trust

A persistent safety panel keeps the emergency instruction above the application content: it directs life-threatening emergencies in the Philippines to 911 and links to PAGASA's public flood guidance. It explicitly says the service is not a dispatch channel and does not replace an official warning. This remains separate from the configurable CDRRMO identity: the service does not claim a local hotline, endorsement, or official status. A shared-service notice explains that reports and reviews use the hosted PPFM system. The weather card labels Open-Meteo rainfall as a model estimate, not a gauge reading or official warning.

The report flow now explains the review criteria and asks users to select a canonical barangay from the sourced boundary list. A matching boundary result remains suggested after the user pins a location; a non-matching typed value receives an adjacent error before the report can proceed. Depth choices retain their illustrations, state that their body-height references are only a safe approximation, and remind users not to enter or wade through floodwater to measure it. The map legend also states that depth markers show reported water depth, not PAGASA warning levels.

## Admin review

The admin queue summary uses only the already loaded page rows and explicitly labels the count and oldest-item age as page-scoped. Status chips pair their visible word with a decorative symbol. Bulk verification and rejection show the action and selected count before review; rejection keeps the reason editable after choosing a preset. The table stays keyboard-scrollable on narrow screens. Photo enlargement uses a native modal dialog and returns focus to its trigger; Playwright verifies the dialog with a local test Blob. The reviewer sign-in has a generic, non-enumerating password-reset request and a 12-character confirmation form reached only through a one-time Supabase recovery link. Recovery tokens stay memory-only, are removed from the address bar after parsing, and the reviewer must sign in again after changing the password. Hosted Storage access is still covered by staging case STG-03.

## Map utility controls

The Map view has a compact utility row for **My location**, **Barangay boundaries**, and **Legend**. My location uses the browser's permissioned Geolocation API only after an explicit tap; it draws a non-interactive location dot and accuracy circle for the current map session, then centers the map without saving coordinates to PPFM storage or sending them to the PPFM backend. Barangay boundaries reuse the shipped 66-feature GeoJSON only when the user enables the overlay. Boundary lines have hover/tap labels so the barangay filter has visible geographic context. The legend can be collapsed and starts collapsed on narrow screens to preserve map space. The shared-service status is disclosed above the map and in its data-status line without covering the map canvas.

## Statistics and print

Bars now show their count next to each named row, chart axes state that the values are report counts, and a short highest-value sentence is derived from the existing chart data. The depth chart uses the shared CSS palette; dark mode gets a brighter depth palette so each bar remains distinguishable from its track. `tests/unit/theme.test.js` computes all eight light/dark depth-to-track ratios and requires at least 3:1. Printing calls the browser's native print dialog and uses print media styles; browser verification used Playwright emulation, not a physical printer.

## Mobile layout

The mobile report CTA is fixed outside the Map and Report routes and reserves page-end space so the footer stays reachable. The primary navigation automatically changes from full labels to a four-item icon-and-short-label grid at 480 px and below, while retaining the full accessible names. The language toggle and report action become a full-width responsive grid; at 365 px and below they stack. The admin filters and report-step actions likewise reflow from two columns to one so controls remain readable and tappable. The map report list uses a small CSS height state with Peek, Half and Full buttons; it stays in the page flow until the map is at least half visible, then becomes a bottom sheet. A `visualViewport` resize handler recalculates the Half and Full sheet heights and tells Leaflet to resize visible maps after rotation or mobile browser-chrome changes. The disclosure summary also opens or closes it for keyboard users. Marker hit areas expand to 44 px while a centered pseudo-element keeps the visible pin small. The sheet transition is 150 ms and is disabled for reduced-motion users. Playwright checked the five main views at 320, 390, 768 and 1280 px in light and dark modes, and measured visible touch targets at 390 px.

## Motion

Motion uses CSS only: 120 ms button/focus feedback, a 150 ms view fade and report-sheet transition, a 1300 ms skeleton shimmer, and a selected-marker outline. Focus changes and status announcements happen immediately. Toasts remain for five seconds unless dismissed. The document pauses shimmer when hidden; reduced-motion mode removes the shimmer and view fade and disables sheet motion. The separate, optional five-page walkthrough also has slow semantic motion graphics—a map signal pulse, a safe-observation water readout, a CDRRMO review packet, and a reviewed-record distribution trace—to explain the protected handoff rather than decorate a live portal view. Stage labels, progress ticks, and pulsing dots communicate the handoff instead of directional arrow symbols. Every walkthrough animation has a reduced-motion static state. Reference token values above 250 ms are not applied to portal interface transitions because the project brief caps motion at 250 ms except for loading and the explanatory walkthrough. The portal itself has no parallax, automatic map movement, or looping decoration.

## Accessibility audit

`@axe-core/playwright` is pinned to 4.14.1 (MPL-2.0; package source and verification date are linked above). Axe runs against Map, Report, Statistics, Advisories, Privacy and Accessibility at 390 px and 1280 px in both color schemes and both interface languages after route fades finish. The test fails for serious or critical violations. Human review, physical devices and screen readers are not represented by that scan; see [ACCESSIBILITY_CHECKLIST.md](ACCESSIBILITY_CHECKLIST.md) for criterion-by-criterion results and remaining work. Report location and depth validation now exposes `aria-invalid` and keeps the related live error referenced by `aria-describedby`. Native modal dialogs provide modality and are tested for Escape and focus return.

Latest axe run: 48 public-view combinations scanned, zero serious or critical violations and zero lesser findings. The scan waits for the 150 ms view fade to finish. It does not include the authenticated admin dashboard or live Turnstile frame. The latest map CLS measurement is 0.0028 in Chromium Playwright.

## Language support

The header switch translates static interface text and common generated counts into Filipino. A `MutationObserver` applies translations to controls and content created after navigation, while original English text is retained so toggling back restores the exact label. User-entered notes, report details, and published advisory copy are marked to remain unchanged. The preference lasts only for the current page session and is not retained as client data. Filipino strings are a draft and require native-speaker review; server error details and user-authored copy remain in their submitted language.

## Assumptions and limitations

- The Map view uses the existing advisory and weather endpoints; it shows only the newest active advisory returned by the current API. Rainfall can be unavailable when Open-Meteo is offline or blocked.
- The first-screen Playwright performance observer measured map CLS at 0.0028 in the latest local Chromium run. This result is specific to the test browser and fixture.
- The photo helper reflects `js/report.js`: JPEG, PNG and WebP inputs are capped at 12 MB, resized to 800 px maximum dimension, converted to JPEG and bounded to 500 KB before protected submission.
- Reports show a shared-service reference ID only after protected submission succeeds. The site does not retain offline queue entries or drafts.
- The service remains non-official until its owner obtains written city authorization. No hotline, official seal, office contact, or endorsement has been supplied.
- The privacy summary explains collection and visibility and states that report drafts and reviews are not retained locally. Hosted retention duration is unspecified.
- `APP_UPDATED` will be a project-maintained date, not an automated deployment timestamp.
- Public Sans has no non-Latin glyphs. Filipino copy here uses Latin characters; a native speaker still needs to review it.
- Color contrast tests cover declared token pairs. They do not prove full WCAG conformance or replace testing with assistive technology.
- The axe e2e audit covers the six public views, not the authenticated admin dashboard or live third-party Turnstile frame. Admin dialogs have targeted keyboard tests; hosted and assistive-technology review remains pending.
- Axe scans run after the 150 ms route fade settles. They do not audit transient colors during the fade or serve as a manual visual review.
- Playwright admin photo behavior was tested with a local stub URL. It does not verify a hosted Supabase photo download or authorization policy.
- Screenshot files in `docs/screenshots/` are archived visual studies and do not represent hosted production records.
