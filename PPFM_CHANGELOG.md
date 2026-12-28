# PPFM changelog

> **Post-audit update (2026-12-28):** This changelog intentionally stops at PR 31. PR #62 (reviewer private-photo preview via `admin-photo`, merge commit `7f1c172cc83f09aa385a976a4a5923a29518daea`) and the Dec 28 hosted verification are recorded in the root `CHANGELOG.md` [Unreleased] section and `docs/BUG_LOG.md` #52.

This changelog covers PR 1 through PR 31 only. It records repository changes and evidence limits in chronological order. All PRs 1 through PR 31 are recorded as merged. The audit found no submitted pull-request reviews; available comments were deployment-service comments. A merged PR is not treated as proof of production operation. Any claim not directly supported by the reviewed PR evidence is: Not verified from the available PR evidence.

## PR 1 — UI/government polish

Broad public and reviewer-interface polish across the pages, shared styles and tokens, local font assets, service-worker assets, publishing scripts, accessibility and user documentation, screenshots, and unit/browser tests. The PR description is empty, so further intent is Not verified from the available PR evidence.

## PR 2 — Harden flood map before capstone defense

Hardened the pre-defense web and service baseline across environment and workflow configuration, map and statistics code, HTTP helpers, report handling, aggregation SQL, and related tests. Hosted staging was mentioned in the description, but staging acceptance is Not verified from the available PR evidence.

## PR 3 — Polish PPFM Phase 1 design system

Refreshed the shared visual foundation, vendored a variable Public Sans font and license, removed obsolete prompt/font assets, updated service-worker assets, and added font-focused tests. The description reported lint, unit, build, browser, and local-preview checks and stated that hosted services were not deployed or configured.

## PR 4 — Clarify flood observation safety context

Clarified safe flood-observation behavior, separated reported depth from warning levels, labeled freshness as fetch time, retained English and Filipino coverage, and added or refined public Android and Windows wrappers and their build and rollout safeguards. The PR body said it was open for review, while the GitHub record reports it merged. Physical-device acceptance and a hosted release were not established.

## PR 5 — Fix Android WebView viewport and walkthrough overlap

Fixed Android edge-to-edge and system-bar behavior, reflowed the mobile walkthrough to avoid overlap, and added source-contract coverage. Local Android compilation and Playwright execution were unavailable in the described environment.

## PR 6 — Fix Android WebView status inset and scroll glow

Applied Android system-bar and display-cutout insets to the WebView, disabled overscroll glow, and extended wrapper tests. Android compilation was delegated to CI in the description.

## PR 7 — Prevent Android WebView launch crashes

Added recovery for crashed or killed WebView renderers, a native guidance screen when WebView startup fails, safer lifecycle cleanup, and an Android hotfix version. The description reported web and service checks and noted that the Android build was pending at that point.

## PR 8 — Polish CDRRMO walkthrough and add reviewer password recovery

Refined the walkthrough and reviewer recovery flow with generic reset responses, allowlisted redirects, URL cleanup, memory-only recovery, invalid-callback handling, and a recovery minimum. Hardened map loading, private-media caching, referrer handling, and stale local-queue behavior. The description reported lint, unit, build, dependency, GitHub Actions, and Cloudflare Pages checks.

## PR 9 — Enable Android report photo picker

Added the Android WebView photo-picker callback with constrained content types and temporary read access while keeping file URLs and broad storage/media permissions disabled. The description reported web checks and noted that Android compilation required CI.

## PR 10 — Remove retired static assets and styles

Removed an unreachable large icon image and retired local-queue, loading, and unused error-page styles. Added regressions for retired selectors and the lockfile ignore rule. The description reported lint, unit, build, desktop verification, audits, and static checks, and explicitly stated that no production deployment was performed.

## PR 11 — Keep map content stable while panning

Kept markers, report rows, and KPIs stable during panning, refreshed only viewport report rows, retained the city-wide prone-zone layer, and added localized freshness/fallback status. Added unit and browser regressions.

## PR 12 — Keep barangay validation ready and compact the phone map

Made the full barangay list available before boundary data resolves, rejected invented barangay values during delays, compacted phone controls with accessible names and touch targets, added a filter disclosure and count, and respected reduced-motion and page visibility. The description reported focused browser, Filipino, accessibility, CI, and Pages checks.

## PR 13 — Fix oversized mobile map filter icon

Set explicit compact filter-icon sizing and flex behavior to prevent Android WebView's oversized SVG default. Extended phone-map regression coverage.

## PR 14 — Harden native external navigation

Rejected credential-bearing HTTPS URLs before native handoff, retained supported HTTPS, telephone, and email handoffs, and added Android and desktop regression coverage.

## PR 15 — Keep phone depth choices within their cards

Fixed narrow report-depth cards so native radio controls no longer consumed label space, retained compact choices and full-card targets, and added a 320-pixel regression.

## PR 16 — Trim duplicate documentation and correct walkthrough copy

Replaced stale browser-local demo wording with shared-service wording and reduced the README to project essentials while retaining dedicated rollout, service, accessibility, and operating guidance.

## PR 17 — Harden public report privacy

Separated exact reviewer-only coordinates and private media paths from approximate public fields, required explicit release decisions for location and photos, replaced raw report realtime events with a safer notification signal, and moved private reads behind checked RPCs. Existing verified reports were described as starting with public location and photo withheld pending review. Production migration and hosted privacy acceptance are Not verified from the available PR evidence.

## PR 18 — Refine compact map experience and public aggregation

Added a phone-focused compact map/report/form experience and a narrow security-definer aggregate for public flood-prone cells without raw timestamp access. The PR body called it a shared staging change not to merge until combined scope was ready; the GitHub record reports it merged. Production deployment and cloud-storage changes are Not verified from the available PR evidence.

## PR 19 — Integrate redesigned PPFM introduction

Replaced the legacy introductory walkthrough while retaining keyboard, pointer/swipe, reduced-motion, visibility-pause, and same-origin map handoff behavior. Removed specified visible controls and injected recording/analytics/preview blocks, and added self-hosted publishing and serving allowlists.

## PR 20 — Integrate redesigned PPFM public map

Applied the civic visual system to the existing public map, preserving described report, reviewer, privacy, and shared-service behavior while adding responsive map-first styling, English and Filipino labels, reduced-motion feedback, self-hosted assets, and source-safety checks. The body said “Not merged; ready for review,” while the GitHub record reports it merged. Browser execution was unavailable in the described sandbox.

## PR 21 — Refresh PPFM documentation

Aligned README, user, rollout, accessibility, test, Android, and desktop guidance with walkthrough, direct-route, PWA, generated-publish, self-hosted-artwork, and native-wrapper behavior. Added or updated related public-map documentation and tests.

## PR 22 — Keep compact header actions together

Kept phone header actions together across compact widths and added responsive static and Playwright regression coverage. The description reported lint, unit, build, published-output, and diff checks; full browser and wrapper checks were assigned to CI.

## PR 23 — Harden resident reporting, review, and map accessibility

Improved keyboard focus restoration, public-map routing, barangay preservation, stale-location cancellation and ordering, copy-reference fallback cleanup, advisory actions, filter availability, and accessible target sizes. Added unit and browser coverage for the regressions.

## PR 24 — Replace the generated walkthrough with a plain orientation page

Replaced the generated slideshow with static semantic orientation content, direct map/report actions, safety guidance, privacy/navigation information, a content-security policy, and no auto-advance or external requests. Removed unused generated assets and stale barangay fallback data while retaining wrapper and route behavior. Human screen-reader and native-speaker Filipino review remained follow-up items in the description.

## PR 25 — Fix the map filter toggle flickering above the phone breakpoint

Aligned JavaScript with the existing CSS breakpoints so phone, intermediate, and wide filter behavior no longer conflicts. Added the tablet/landscape regression and documented the three-range behavior.

## PR 26 — Harden admin sessions and report intake

Added HSTS and stronger admin inactivity handling, excluded malformed or oversized report bodies from rate-limit consumption, recorded release-review metadata, capped large admin CSV exports, and updated tests and documentation. The description retained follow-up for desktop dependency advisories and authorized service-policy verification and stated that no production probing, credentials, or live database writes were used.

## PR 27 — Add standalone maintenance page

Added a standalone no-script maintenance page and static publish/serve support with accessibility, content-security, rollout, and activation documentation. The PR explicitly did not activate hosted maintenance routing or change service or production-hosting settings. The merge-commit audit shows a successful Cloudflare Pages check and a failed GitHub Actions `test` check.

## PR 28 — Add terminal build modes for maintenance and deployed releases

Added terminal mode selection for static, Windows, and Android builds, with `maintenance` as the safe default and `deployed` as an explicit build output. Added mode regression tests and operating documentation. The PR explicitly did not change hosted routing, production configuration, service state, credentials, query-string bypasses, or live-target testing. The merge-commit audit shows a successful Cloudflare Pages check and a failed GitHub Actions `test` check.

## PR 29 — Restore the approved light-only maintenance page

Restored the approved standalone light-only maintenance layout and icon artwork without adding service, map, anti-automation, analytics, third-party, query-string, or live-routing behavior. The description reported maintenance build, unit, lint, diff, and local-preview checks and stated that production, hosting, service, and database state were not touched. The merge-commit audit shows a successful Cloudflare Pages check and a failed GitHub Actions `test` check.

## PR 30 — Fix E2E expectation for maintenance-first startup

Updated the orientation end-to-end expectation so the bare entry opens the maintenance page first and the direct orientation route continues through its existing flow. The description reported unit, lint, and diff checks and noted unavailable local Chromium. The merge-commit audit shows successful Cloudflare Pages and GitHub Actions `test` checks.

## PR 31 — Add protected PPFM master-controller APK

Added a separate private Android operator-controller module, a protected server-side operator-control function, a fixed workflow-dispatch release design, and CI packaging/source-boundary checks. The design keeps deployment credentials server-side, rejects arbitrary destinations and deployment URLs, and accepts only `maintenance` and `deployed`.

The description reported web, Deno, build-mode, and diff checks and stated that no deployment was dispatched, no hosted mode was changed, and no live service endpoint was probed. CI checks for the public Android wrapper, private controller, Windows packaging, main test workflow, and Cloudflare Pages succeeded. Source inspection found controls and `requestMode()` but no visible mode-button listener connecting the controls to that method. This is not documented as a verified live release control.

## Evidence boundary

No entry in this changelog establishes live-mode activation, production deployment, physical-device acceptance, or cloud-storage replacement. For any such claim: Not verified from the available PR evidence.
