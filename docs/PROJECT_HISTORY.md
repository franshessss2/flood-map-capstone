# PPFM project history

> **Superseding note (2026-12-28):** This summary intentionally records merged work only through PR 31. PR #62 and the Dec 28 hosted verification (deployed `admin-photo`, successful Pages release, live Masikap end-to-end test, publication-audit migration) supersede the PR 31 “scope boundaries” below if they are read as current status.

This document records the merged work completed through PR31. It is an internal project summary and intentionally contains no external links or credentials.

## Merged pull requests

| PR | Delivered work |
| ---: | --- |
| 1 | Polished the UI and government-facing presentation. |
| 2 | Hardened the flood map before the capstone defense. |
| 3 | Added the Phase 1 UI design system and visual foundations. |
| 4 | Clarified flood-observation safety context and user guidance. |
| 5 | Fixed Android WebView viewport and walkthrough overlap. |
| 6 | Fixed Android WebView status-bar inset and scroll-glow issues. |
| 7 | Prevented Android WebView launch crashes. |
| 8 | Improved the CDRRMO walkthrough and added reviewer password recovery. |
| 9 | Enabled Android flood-report photo selection. |
| 10 | Removed retired static assets and obsolete styles. |
| 11 | Kept map content stable while users pan. |
| 12 | Improved barangay validation and compact phone-map layout. |
| 13 | Fixed the oversized mobile map-filter icon. |
| 14 | Hardened native external navigation and URL handling. |
| 15 | Kept phone flood-depth choices inside their cards. |
| 16 | Removed duplicate documentation and corrected walkthrough copy. |
| 17 | Hardened public flood-report privacy. |
| 18 | Refined compact-map behavior and public aggregation. |
| 19 | Integrated the redesigned PPFM introduction. |
| 20 | Integrated the redesigned public flood map. |
| 21 | Refreshed project documentation. |
| 22 | Kept compact-header actions together on small screens. |
| 23 | Hardened resident reporting, reviewer flows, and map accessibility. |
| 24 | Replaced the generated walkthrough with a standalone plain orientation page. |
| 25 | Fixed mobile map-filter toggle flickering above the phone breakpoint. |
| 26 | Hardened admin sessions and report intake. |
| 27 | Added the standalone maintenance page. |
| 28 | Added terminal build modes for maintenance and deployed releases. |
| 29 | Restored the approved light-only maintenance page. |
| 30 | Fixed the end-to-end expectation for maintenance-first startup. |
| 31 | Added the protected private PPFM master-controller Android application. |

## PR31 controller scope

PR31 added a separate private operator application with the package name `com.ppfm.floodmap.operator`. It is separate from the public PPFM application.

The controller provides:

- Supabase Auth password sign-in for an existing allowlisted operator.
- Authenticated HTTPS requests to the protected operator-control function.
- Exactly two control modes: `maintenance` and `deployed`.
- A generated UUID request identifier for every control request.
- Response validation for status, mode, and request identifier.
- In-memory handling of passwords and access tokens.
- Screen protection, disabled cleartext traffic, and strict endpoint validation.
- No browser launch, WebView, arbitrary deployment URL, or embedded deployment credential.
- Server-side validation through the existing administrator allowlist.
- Server-side dispatch of the protected release workflow.

All deployment credentials remain server-side. No production deployment or live mode switch was triggered by building, testing, merging, or installing the controller.

## Validation status at merge

The merged work passed the repository and CI validation required for PR31:

- JavaScript unit tests: 88 passed.
- End-to-end checks: 63 passed.
- JavaScript lint: passed.
- Supabase function type checking: passed.
- Supabase function linting: passed.
- Supabase function tests: 17 passed.
- Main Android build: passed.
- Private controller Android build: passed.
- Official Android alignment and signature verification in CI: passed.
- Windows build: passed.
- Dependency audits: passed after the desktop transitive dependency pins were updated.
- Repository working tree: clean after the merge.

The final phone-installation check remains a device-level acceptance check. A successful build and signature check does not itself press either live control or change the hosted mode.

## Scope boundaries

The following were intentionally not changed as part of the PR31 merge:

- Public application behavior outside the controller addition.
- Supabase database contents or schema activation.
- Cloudflare production configuration.
- Live maintenance or deployed mode.
- Server-side deployment credentials.
- The existing replacement APK file in cloud storage.
