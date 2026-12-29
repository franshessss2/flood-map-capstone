# PPFM project history

> **Superseding note (2026-12-28):** This history intentionally ends at PR 31. Later work — notably PR #62 (`admin-photo` reviewer-photo proxy, merge commit `7f1c172cc83f09aa385a976a4a5923a29518daea`) and the Dec 28 hosted verification — is summarized in `CHANGELOG.md`, `README.md`, `docs/BUG_LOG.md` #52, and `docs/PRODUCTION_ROLLOUT.md`, and supersedes the “Overall state at PR 31” section if it is read as current.

## Scope and evidence standard

This internal history records PR 1 through PR 31 in chronological order. The review considered each pull-request title and description, changed-file areas, implementation patches, stated validation, available check-run results, comments, reviews, and merge status. Source references in this document are limited to PR 1 through PR 31.

All PRs 1 through 31 are recorded as merged. The audit found no submitted pull-request reviews. Where a comment was present, it was a deployment-service comment rather than a human review. A merged pull request or successful check does not by itself prove physical-device use, production operation, or successful service delivery.

PPFM is described by the reviewed material as a community flood-reporting and context system. It is not documented here as emergency dispatch or as an official warning service. The public application and the private operator controller are separate applications. The only supported release modes are `maintenance` and `deployed`.

## Chronological history

### PR 1 — UI/government polish

PR 1 made a broad public and reviewer-interface polish pass. The changed-file areas covered the README and user-facing guides, accessibility and test documentation, shared styles and design tokens, local font assets, public and reviewer pages, service-worker assets, publishing and local-serving scripts, and unit and browser tests. The available record does not provide a detailed PR description, so more specific intent is not asserted.

The change was merged. The available evidence does not establish a hosted release, physical-device acceptance, or production operation.

### PR 2 — Harden flood map before capstone defense

PR 2 hardened the pre-defense web and service baseline. Its changed-file areas covered environment examples, Node and workflow configuration, map and statistics code, shared HTTP helpers, the report function, aggregation SQL and tests, publishing tests, and browser configuration. The description says that pre-defense hardening and hosted staging checks were being reviewed; it does not prove that staging was independently accepted.

The change was merged. Automated validation and any hosted staging claim remain distinct from production deployment and real-device acceptance.

### PR 3 — Polish PPFM Phase 1 design system

PR 3 refreshed the shared visual foundation, including headers, navigation, controls, cards, tables, and the demo notice. It replaced the regular Public Sans asset with a locally vendored variable font, kept the font license, removed an unused prompt and superseded font asset, updated the service-worker asset list, and added font-focused tests. The PR description reported lint, unit, build, and browser checks as passing and stated that no hosted services were deployed or configured.

The change was merged. The reported browser preview and automated checks are not physical-device or production evidence.

### PR 4 — Clarify flood observation safety context

PR 4 was a cumulative safety and platform-wrapper change. It clarified that residents should not enter or wade through floodwater to estimate depth, restored a safe-place reminder for photos, distinguished reported depth markers from warning levels, labeled map freshness as fetch time, and retained English and Filipino coverage. It also added or refined the public Android wrapper and Windows wrapper, their build workflows, hosted-origin restrictions, platform permissions, packaging, and rollout documentation.

The available implementation includes Android cleartext, file-access, TLS, and WebView-debugging safeguards. The Windows wrapper restricts the hosted origin, navigation, embedded webviews, and permissions. The PR body said it was open for review and should not yet be merged, while the GitHub record reports it merged. This conflict is retained rather than resolved by assumption.

The available evidence does not establish Android or Windows installation, physical-device acceptance, a hosted release, or a live-mode change.

### PR 5 — Fix Android WebView viewport and walkthrough overlap

PR 5 addressed Android 15 edge-to-edge insets and the mobile walkthrough layout. It separated the walkthrough illustration and text into intrinsic rows, allowed scrolling only on genuinely short phones, matched system-bar contrast to the hosted route, and added source-contract coverage for the inset guard. The PR description reported unit, lint, and build checks as passing, while local Android compilation and Playwright execution were unavailable in that environment.

The change was merged. It is not evidence of phone installation or acceptance.

### PR 6 — Fix Android WebView status inset and scroll glow

PR 6 applied system-bar and display-cutout insets directly to the Android WebView, disabled WebView overscroll glow, and extended source-contract tests. It also carried related hosted-service and security-header changes in its changed files. The PR description reported lint, unit, and build checks and stated that Android compilation was delegated to CI because Java was unavailable locally.

The change was merged. CI or source-contract validation does not prove device behavior.

### PR 7 — Prevent Android WebView launch crashes

PR 7 added handling for crashed or killed Android WebView renderers, a recoverable native guidance screen when a WebView cannot start, safer lifecycle cleanup before initialization, and an Android hotfix version change. Its changed-file areas included the Android wrapper, configuration, report bundle build, rollout notes, and regression tests. The description reported lint, unit, build, and Deno checks, while noting that the Android build was pending at the time of the PR description.

The change was merged. The available evidence does not establish a successful installation or field run.

### PR 8 — Polish CDRRMO walkthrough and add reviewer password recovery

PR 8 refined the walkthrough and reviewer sign-in recovery. The implementation described in the PR adds a generic, non-enumerating password-reset response, an allowlisted redirect, one-time URL cleanup, memory-only recovery handling, invalid-callback handling, and a 12-character recovery minimum. It also shares in-flight barangay-boundary loading, waits for clustered markers before opening a selected report, avoids browser caching for direct service and private-media requests, removes stale local-queue copy, and prevents recovery URLs from reaching subresources through referrer headers.

Changed-file areas included the public pages and styles, Android and desktop wrapper documentation and verification, schema and service tests, reviewer and map code, photo handling, publishing, and focused unit and browser tests. The PR description reported lint, unit, build, dependency-audit, GitHub Actions, and Cloudflare Pages checks as passing. The change was merged. Those results do not prove configured production authentication or physical-device acceptance.

### PR 9 — Enable Android report photo picker

PR 9 added the Android WebView file-chooser callback for report-photo selection. The picker path restricts accepted content types and temporary read access while keeping file URLs and broad storage or media permissions disabled. Changed-file areas included the Android wrapper, report and introductory pages, publishing documentation, and photo, identity, accessibility, and browser tests. The PR description reported lint, unit, build, dependency-audit, and local static checks, and noted that Android compilation required CI.

The change was merged. Photo-picker source coverage is not physical-device acceptance.

### PR 10 — Remove retired static assets and styles

PR 10 removed an unreachable large image from the published icon area and retired local-queue, loading, and unused error-page styles. It preserved the Supabase Deno lockfile against a broad lockfile ignore rule and added regressions for retired selectors and the lockfile rule. Changed-file areas were the ignore rule, headers, styles, the icon asset, the index page, and static security/workflow tests.

The PR description reported lint, unit, build, desktop verification, dependency audits, and local static checks, and explicitly stated that no production deployment was performed. The change was merged.

### PR 11 — Keep map content stable while panning

PR 11 kept public-map markers, report rows, and KPIs visible while a drag completed. It refreshed only report rows for the new viewport, retained the city-wide prone-zone layer instead of requesting it on every pan, and added localized freshness or fallback status. Changed-file areas covered map and localization code plus unit, browser, and no-local-queue tests.

The PR description reported lint, unit, build, and browser-test discovery; full browser execution was assigned to GitHub Actions. The change was merged. The available evidence does not establish a production map service or field use.

### PR 12 — Keep barangay validation ready and compact the phone map

PR 12 initialized the resident-report barangay list synchronously from the built-in city list and reconciled it with boundary data when available. It rejected arbitrary barangay text during a slow or unavailable boundary request, compacted phone map controls into accessible icon-led controls with 48-pixel touch targets, added a native filter disclosure and active-filter count, and added restrained motion with reduced-motion and page-visibility handling.

Changed-file areas covered styles, index and application code, map/report/localization code, and browser and unit tests. The description reported delayed-boundary, phone, Filipino, and accessibility coverage, plus lint, unit, build, browser-listing, GitHub Actions, and Cloudflare Pages checks. The change was merged.

### PR 13 — Fix oversized mobile map filter icon

PR 13 gave the compact map filter icon an explicit size and non-growing flex behavior, preventing Android WebView from applying a large default SVG size. It extended phone-map regression coverage and also touched shared API, DOM, geography, statistics, and timeout-test areas. The PR description reported lint, unit, build, and browser-test discovery, with full browser execution assigned to CI.

The change was merged. It is not evidence of physical-device acceptance.

### PR 14 — Harden native external navigation

PR 14 rejected credential-bearing HTTPS URLs before handing hosted-app links to Android or the Windows system browser, while retaining supported HTTPS, telephone, and email handoffs. It added or preserved corresponding Android and desktop regression coverage. The PR description reported lint, unit, build, desktop runtime verification, browser-test discovery, and diff checks.

The change was merged. The source guard is not proof that every deployed configuration has been independently assessed.

### PR 15 — Keep phone depth choices within their cards

PR 15 fixed narrow Android/WebView report-depth cards so native radio controls did not consume label space. It retained four compact two-column choices, illustrations, and full-card tap targets, and added a 320-pixel phone regression. The PR description reported lint, unit, build, and browser-test discovery, with full browser execution assigned to CI.

The change was merged. It does not establish phone installation or acceptance.

### PR 16 — Trim duplicate documentation and correct walkthrough copy

PR 16 replaced stale browser-local demo wording with shared-service wording and reduced the README to overview, local setup, architecture, validation, and links to authoritative project guidance. It kept rollout, service, accessibility, and user-operating material in dedicated documents. The PR description reported lint, unit, build, and browser-test discovery, with local Chromium unavailable.

The change was merged. Documentation wording does not prove the described service is deployed.

### PR 17 — Harden public report privacy

PR 17 separated exact reviewer-only coordinates and private media paths from approximate public map fields. It required explicit reviewer decisions for map-location and photo release, including existing verified reports, replaced raw-report realtime events with a safe queue signal, and moved private reviewer reads behind checked RPCs. It also documented fail-closed migration and hosted privacy acceptance checks.

Changed-file areas included schema, aggregation and verified-metrics SQL, reviewer and map code, rollout and user documentation, and privacy and metrics tests. The description reported lint, unit, build, and attempted browser tests, noting that Chromium was not installed locally. It also stated that existing verified reports start with public location and photo withheld until reviewer release review.

The change was merged. The privacy design is source evidence; production migration and hosted acceptance are not verified from the available PR evidence.

### PR 18 — Refine compact map experience and public aggregation

PR 18 added a phone-focused compact redesign for the public map, controls, report sheet, and form surfaces. It also routed public flood-prone cells through a narrow security-definer aggregate so public callers receive aggregate cells without raw timestamp access. The PR description reported lint, unit, build, and diff checks and called the work a shared staging PR not to be merged until the combined scope was ready.

The change was merged according to the GitHub record. The staging note does not prove a production release or cloud-storage change.

### PR 19 — Integrate redesigned PPFM introduction

PR 19 replaced the legacy introductory walkthrough with the approved PPFM redesign while retaining keyboard, pointer/swipe, reduced-motion, visibility-pause, and same-origin map handoff behavior. It removed specified visible controls, standardized the mark, added self-hosted asset allowlists, and removed injected recording, analytics, and preview-picker blocks. Changed-file areas included the introduction assets, publishing and serving scripts, and unit and browser tests.

The PR description reported lint, unit, build, and local route/asset/CSP checks, and noted that browser execution was unavailable locally. The change was merged.

### PR 20 — Integrate redesigned PPFM public map

PR 20 ported the approved civic visual system onto the existing public map. It described preserving shared-service map and report behavior, reviewer flow, privacy-safe public projection, self-hosted assets, responsive map-first layout, English and Filipino labels, reduced-motion feedback, and removal of preview instrumentation, analytics, illustrative reports, and new remote dependencies. Changed-file areas included public-map styles, pages, identity and application code, native artwork, documentation, and map redesign tests.

The PR description reported lint, unit, build, dependency audits, and local route/asset/CSP/source-safety checks, while noting that the browser suite could not start locally. Its body said “Not merged; ready for review,” but the GitHub merge record reports it merged. This conflict is retained. Production availability and physical-device acceptance are not established.

### PR 21 — Refresh PPFM documentation

PR 21 aligned README, user, rollout, accessibility, test, Android, and desktop documentation with walkthrough, direct-route, PWA, generated-publish, self-hosted-artwork, and native-wrapper behavior. It also corrected accessibility and Windows guidance and adjusted related public-map code and tests. The PR description reported lint, unit, build, Markdown-link validation, and diff checks.

The change was merged. Documentation and local checks do not prove a deployed service.

### PR 22 — Keep compact header actions together

PR 22 prevented the phone header's action grid from splitting at compact widths. It kept the Intro guide, language, and report controls aligned when space permitted and added static and Playwright regression coverage for compact layouts. The changed files were the public-map stylesheet and redesign tests. The description reported lint, unit, build, published-output responsive assertions, and diff checks, with the full browser, Android, Windows, and Pages checks assigned to CI.

The change was merged.

### PR 23 — Harden resident reporting, review, and map accessibility

PR 23 preserved wide filters after keyboard interaction, routed legacy map anchors to the public map, preserved a resident-confirmed barangay when later geometry disagreed, restored focus after reviewer and advisory actions, improved copy-reference fallback cleanup, ordered location requests so stale results could not replace newer choices, canceled pending map-location requests on navigation, and preserved accessible control sizes. It added unit and browser coverage for those regressions.

Changed-file areas included public-map styles, introduction routing, application, reviewer, advisory, map, and report code, plus focused accessibility, admin, and idempotency tests. The description reported lint, unit, build, source and publish assertions, and diff checks, with full browser and wrapper checks assigned to CI. The change was merged.

### PR 24 — Replace the generated walkthrough with a plain orientation page

PR 24 replaced the generated slideshow with static semantic orientation content. The new page has direct map and report actions, safety guidance, “before you report” and “what happens next” content, map context, privacy and navigation information, a content security policy, no auto-advance, no decorative-illustration dependency, and no external requests. It removed the confirmed-unused generated walkthrough assets and related allowlist entries, renamed the map action, removed stale barangay fallback data, and retained same-origin wrapper and route behavior.

Changed-file areas included the public entry pages, styles, routing and map code, Android and desktop wrapper guidance, publishing and serving scripts, documentation, and accessibility/browser/unit tests. The description reported lint, unit, build, and local HTTP smoke checks, while noting that CI browser checks, human screen-reader review, and native-speaker Filipino review remained follow-up items.

The change was merged. The stated follow-ups are not treated as completed acceptance.

### PR 25 — Fix the map filter toggle flickering above the phone breakpoint

PR 25 aligned JavaScript filter behavior with the existing CSS breakpoints. The implementation distinguishes phone, intermediate tablet/landscape, and wide layouts so the intermediate filter can stay closed, while wide layouts pin it open. It added browser and unit regressions and updated UI notes. Changed-file areas included public styles, application, map, report, session, introduction, reviewer, advisory, and test documentation.

The PR description reported lint, unit, build, and the three-range browser regression, with browser execution assigned to CI. The change was merged.

### PR 26 — Harden admin sessions and report intake

PR 26 added HSTS, strengthened admin inactivity handling, prevented malformed or oversized report bodies from consuming the report-rate-limit budget, recorded public-release reviewer and timestamp metadata, capped large admin CSV exports, and updated documentation and tests. Changed-file areas included headers, index and reviewer code, service schema and handler, rollout/user documentation, and session, privacy, API, domain, inactivity, and security tests.

The PR description reported lint, 80 unit tests, build, and a root dependency audit. It also explicitly retained follow-up work for desktop transitive advisories and authorized staging/database verification of service policies; no production probing, credentials, or live database writes were used. The change was merged.

### PR 27 — Add standalone maintenance page

PR 27 added a standalone, no-script maintenance page, included it in the static publish and serving allowlists, and added accessibility, content-security, publishing, rollout, and maintenance documentation. The PR explicitly stated that it did not activate hosted maintenance routing, change service or production-hosting settings, or perform the authorized activation step.

The description reported unit, lint, build, and diff checks as passing. The merge-commit audit shows a successful Cloudflare Pages check but a failed GitHub Actions `test` check. The change was merged despite that failed check. It is not evidence of maintenance activation or production deployment.

### PR 28 — Add terminal build modes for maintenance and deployed releases

PR 28 added terminal build commands and mode selection for static output, Windows packaging, and Android packaging. It kept `maintenance` as the safe default, generated `deployed` artifacts without changing source files, added focused mode tests and operating documentation, and explicitly stated that no hosted routing, production configuration, service state, credentials, query-string bypass, or live-target testing was changed.

The merge-commit audit shows a successful Cloudflare Pages check but a failed GitHub Actions `test` check. The change was merged. Build-time mode support is not live-mode activation or production deployment.

### PR 29 — Restore the approved light-only maintenance page

PR 29 restored the approved light-only maintenance page layout and icon artwork, retaining standalone no-script behavior and excluding service, map, anti-automation, analytics, third-party, query-string, and live-routing changes. The description reported unit, lint, maintenance-build, diff, and local preview checks as passing and stated that no production, hosting, service, or database state was touched.

The merge-commit audit shows a successful Cloudflare Pages check but a failed GitHub Actions `test` check. The change was merged. The local preview and build do not prove hosted activation.

### PR 30 — Fix E2E expectation for maintenance-first startup

PR 30 updated the orientation end-to-end expectation so the bare entry opens the standalone maintenance page first and the direct orientation route continues through the existing flow. It preserved accessibility, responsive, walkthrough, and no-prototype assertions. The description reported unit, lint, and diff checks, while noting that local Playwright execution was unavailable because Chromium could not be downloaded.

The merge-commit audit shows successful Cloudflare Pages and GitHub Actions `test` checks. The change was merged. This test correction does not prove a hosted mode change.

### PR 31 — Add protected PPFM master-controller APK

PR 31 added a separate private Android operator-controller module, a protected server-side operator-control function, a server-side workflow-dispatch release path, and CI packaging and source-boundary checks. The changed-file areas included the controller Android module and manifest, controller client and activity, network-security resources, operator documentation and tests, deployment workflow, shared function configuration, and desktop dependency metadata.

The design authenticates an existing allowlisted operator, sends an HTTPS control request to the server-side function, and uses fixed repository/workflow/reference values. It keeps deployment credentials server-side, does not permit arbitrary destinations, does not open deployment URLs, and supports only `maintenance` and `deployed`. The release workflow is dispatch-only and builds from the approved repository reference.

The PR description reported 88 unit tests, lint, Deno check/lint/test, maintenance and deployed builds, diff checks, and a CI Android build because local Java was unavailable. The audited checks succeeded for the public Android wrapper, private controller, Windows packaging, main test workflow, and Cloudflare Pages. These are automated results only.

Source inspection found maintenance/deployed controls and a `requestMode()` method in `OperatorActivity.kt`, but no visible mode-button click listener connecting those controls to `requestMode()`. Sign-in and sign-out listeners are visible. The operator unit test is contract/static coverage, not proof that a controller button could activate a release. PR 31 is therefore documented as implementation scaffolding and CI verification, not as a verified functional live controller.

The PR body explicitly stated that no deployment was dispatched, no hosted mode was changed, and no live service endpoint was probed. The available evidence does not establish configured credentials, a successful provider dispatch, production publication, phone installation, physical-device acceptance, or live-mode activation.

## Overall state at PR 31

By PR 31, the repository contained a public web application with Android and Windows wrappers, a private operator-controller application, privacy and release safeguards, and automated validation workflows. The available evidence supports the release-mode vocabulary `maintenance` and `deployed` only. It does not support a claim of live-mode activation, production deployment, physical-device acceptance, or replacement of cloud storage with another storage system.

Where a behavior, configuration, or operation is not directly supported by the reviewed PR evidence, the correct status is: Not verified from the available PR evidence.
