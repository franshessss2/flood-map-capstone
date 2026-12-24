# Accessibility checklist

Target: WCAG 2.1 Level AA. Automated browser checks are useful coverage, not certification. “Manual pending” means the criterion still needs human review; it is not a pass.

| Criterion | Status | Evidence or next step |
| --- | --- | --- |
| 1.1.1 Non-text Content | Manual pending | The report list provides a text alternative for visible map reports. Test it with a screen reader and review map controls and marker names. |
| 1.3.1 Info and Relationships | Passed | Axe tests `public views have no serious or critical axe violations at mobile and desktop sizes` and `the orientation page has no serious or critical axe violations at mobile and desktop sizes`; headings, landmarks, labels and groups are scanned. |
| 1.3.2 Meaningful Sequence | Manual pending | Check reading order across the map, report steps, admin dialogs and mobile sheet with assistive technology. |
| 1.3.3 Sensory Characteristics | Manual pending | Confirm instructions do not rely on shape, color, position or sound alone. Depth and status labels are textual. |
| 1.3.4 Orientation | Manual pending | Test portrait and landscape on real phones and tablets. |
| 1.3.5 Identify Input Purpose | Manual pending | Review browser autofill and accessible names on contact and admin sign-in fields. |
| 1.4.1 Use of Color | Manual pending | Status chips and depth legend include text; review charts and the map with color-vision simulations and users. |
| 1.4.3 Contrast (Minimum) | Passed | `tests/unit/theme.test.js` checks token text pairs; axe checks rendered public views across 48 locale, theme, width and view combinations. |
| 1.4.4 Resize Text | Manual pending | Test browser text enlargement to 200% without loss or overlap. |
| 1.4.5 Images of Text | Not applicable | The app uses live text for labels and headings; no images of text convey content. |
| 1.4.10 Reflow | Passed | Playwright tests check the public and reviewer shells at 320, 360, and 390 CSS pixels, plus the existing tablet/desktop matrix, in both themes. |
| 1.4.11 Non-text Contrast | Manual pending | Token tests cover declared focus, control-boundary and chart-depth pairs. Inspect map controls, selected markers and third-party map UI manually. |
| 1.4.12 Text Spacing | Manual pending | Apply the WCAG text-spacing overrides in a real browser and confirm no clipped or overlapping content. |
| 1.4.13 Content on Hover or Focus | Manual pending | Review map marker titles, browser tooltips and content that appears on hover or focus. |
| 2.1.1 Keyboard | Passed | Tests `the three-step report flow is operable with the keyboard`, `mobile map report sheet has three keyboard-operable snap heights`, and keyboard-operable dialog/toast tests. |
| 2.1.2 No Keyboard Trap | Manual pending | Dialog Escape and return focus are automated, but complete manual keyboard traversal is still required, including third-party challenge content. |
| 2.1.4 Character Key Shortcuts | Not applicable | The app defines no character-only keyboard shortcuts. |
| 2.2.1 Timing Adjustable | Manual pending | Toasts clear after five seconds and can be dismissed. Review whether all real users have enough time to read status messages. |
| 2.2.2 Pause, Stop, Hide | Manual pending | Skeleton shimmer, map marker, zone, and boundary motion pause when the tab is hidden, and reduced-motion sessions add no entrance or pan animation. Verify the behavior is sufficient for users who need motion controls. |
| 2.3.1 Three Flashes or Below Threshold | Not applicable | The app contains no flashing content. |
| 2.4.1 Bypass Blocks | Manual pending | The compact public-map header omits the former visible skip control. Manually assess sequential keyboard travel through the shared header and the direct-map route; decide whether an additional non-visible bypass is required before launch. |
| 2.4.2 Page Titled | Passed | Axe tests scan every routed public view and the orientation page; each document has a descriptive title. |
| 2.4.3 Focus Order | Manual pending | Keyboard report, sheet, photo dialog and review dialog flows are tested. Complete end-to-end review of every view manually. |
| 2.4.4 Link Purpose (In Context) | Manual pending | Axe checks link names. Review that every link's purpose is clear in its surrounding text. |
| 2.4.5 Multiple Ways | Manual pending | Header navigation, footer links and the map report list provide routes and alternatives; confirm the full site manually. |
| 2.4.6 Headings and Labels | Manual pending | Axe scans heading semantics and form names; verify the one-page heading hierarchy by sight and with a screen reader. |
| 2.4.7 Focus Visible | Manual pending | Unit and browser coverage verify focus-token contrast, including the high-contrast preference. Complete a keyboard-only visual review of every public, intro, and reviewer control before launch. |
| 2.5.1 Pointer Gestures | Manual pending | The map has alternatives for report locations and map zoom. Test touch gestures on supported devices. |
| 2.5.2 Pointer Cancellation | Manual pending | Verify touch and mouse cancellation behavior on devices. |
| 2.5.3 Label in Name | Passed | Axe test scans accessible names and form labels across all public views. |
| 2.5.4 Motion Actuation | Not applicable | The app does not use device motion or motion-based controls. |
| 3.1.1 Language of Page | Passed | The root `lang` changes between `en` and `fil`; Playwright checks the document language and axe scans both interface languages. |
| 3.1.2 Language of Parts | Manual pending | User-authored advisories and report content remain in their submitted language. Review mixed-language content with assistive technology and add language annotations where needed. |
| 3.2.1 On Focus | Manual pending | Confirm focusing any control does not unexpectedly change context. |
| 3.2.2 On Input | Manual pending | Filters refresh results in place. Confirm other inputs never trigger an unexpected context change. |
| 3.2.3 Consistent Navigation | Manual pending | The public navigation is shared across views; verify consistency in the live responsive layout. |
| 3.2.4 Consistent Identification | Manual pending | Review repeated controls such as Submit, Back, Retry and Dismiss across contexts. |
| 3.3.1 Error Identification | Passed | `out-of-area coordinates are explained beside the location map` and `report errors are associated with location and depth controls` check announced, associated errors and `aria-invalid`. |
| 3.3.2 Labels or Instructions | Passed | Axe scans form labels; location, depth, photo and notes controls have visible labels or instructions. |
| 3.3.3 Error Suggestion | Passed | Report location and depth errors include a specific correction beside the control. |
| 3.3.4 Error Prevention (Legal, Financial, Data) | Passed | Report review precedes submission; bulk admin review names the action and selected count and can be cancelled. See `admin bulk rejection preserves review details and exports only filtered rows` and `bulk verification requires confirmation and Escape returns focus`. |
| 4.1.2 Name, Role, Value | Passed | Axe test scans accessible control names and roles across public views; Playwright tests verify native dialog and disclosure behavior. |
| 4.1.3 Status Messages | Passed | `toast messages are dismissible, return focus, and expire after five seconds` checks the polite live region; map, report and stats loading states have status or alert roles. |

## Additional responsive checks

| Check | Status | Evidence |
| --- | --- | --- |
| Mobile target size (44 × 44 CSS px) | Passed | Phone shell assertions cover 320, 360, and 390 px; compact header, emergency, and walkthrough-link checks cover 320, 360, 390, and 600 px; the intro walkthrough progress segments use a 44px button around their slim visual bars. |
| User preference: increased contrast | Passed | Unit test `higher contrast preference keeps muted text, controls and chart marks distinct`; e2e test `high contrast preference loads stronger light and dark focus tokens`. |
| User preference: reduced motion | Passed | Unit test `map motion is gated by reduced-motion preference and pauses in hidden tabs` and E2E test `reduced-motion sessions skip marker entrance and pan animation`. |

## Not tested

- No physical iOS or Android device was tested.
- No real screen reader/browser pairing was tested (including VoiceOver, TalkBack, NVDA or JAWS).
- No keyboard-only audit of every public and admin screen was completed by a human.
- Browser zoom, text-spacing overrides, high-contrast operating-system modes and assistive technology were not tested on physical devices.
- Live Turnstile, Supabase authorization, and hosted Storage accessibility were not exercised by this browser audit.
- The orientation page still needs a screen-reader review of its reading order, links, and safety information.
- The orientation page is English-only until the Filipino copy receives native-speaker review.
