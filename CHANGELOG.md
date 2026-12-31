# Changelog

All notable changes to the Puerto Princesa Flood Map are documented here.

The repository currently reports version `1.0.0`. The release date is filled in when the version is tagged and published through the protected release workflow.

## [Unreleased]

### Fixed

- Reviewer pending-photo preview now uses the `admin-photo` Edge Function (origin, reviewer session, `is_admin()`, and exact `photo_path` checks) instead of a direct browser-to-Storage download that failed with `42501`. The `report-photos` bucket remains private; released photos still load publicly only through `public-photo` after an explicit reviewer release. See `docs/BUG_LOG.md` #52.
- Root dependency audit is clean at high severity: `ws` pinned to patched 8.23.4 via npm `overrides` (clears the wrangler → miniflare → `ws` high findings without `--force`; wrangler itself stays 4.176.1) and `minimatch` updated; root `npm audit` now reports 0 vulnerabilities. Desktop audit-high still passes (10 moderate findings via the electron-builder chain remain; non-gated).
- Report retries survive a reload: the report request UUID is stored with the session draft and cleared whenever report details change, so an unclear network failure after a server commit cannot create a duplicate on retry within the same tab. Still session-only — photos are never persisted and the draft dies with the tab.

### Documentation

- Future CDRRMO platform specification (`docs/FUTURE_CDRRMO_PLATFORM_SPEC.md`) expanded in PR #76 with post-merge planning ideas, Sections 7–7.18 (including modern-stack depth and the dedicated CDRRMC cell-broadcast phone-alert section): hazard-context overlays, compliant social/news sniffing with verified-outlet fast lane and AI geolocation, gap analysis vs international systems (Spectee, WebEOC, Everbridge, GDACS, CAP, SensorThings), evacuation/shelter operations, CrisisCleanup/KoBo recovery patterns, PH alignment (LISTO, DSWD Listahanan/DROMIC/ECT, satellite activation, island-maritime and upland/IP logistics), anticipatory action and EOC continuity, shelter standards, and livelihoods/debris/education/household-readiness/AI-assurance depth. Also includes a desktop dependency fix: `tar` override bumped to patched 8.2.3 (clears the high-severity desktop audit finding; guard test updated). Specification only — no production app behavior changed. Handoff links in `docs/HANDOFF.md` Section 0 updated to match.
- Doc drift corrected after external review: PR #76 marked merged (`ab93539`) in `AGENTS.md` and `HANDOFF.md`; HANDOFF merge loop corrected to owner-only merges (matching `AGENTS.md`); Filipino pair count corrected 428 → 448 against the live `FILIPINO` export; volatile live status de-duplicated out of `AGENTS.md` into `HANDOFF.md` only.

## [1.0.0] — Release candidate

### Product

- Public flood map for verified reports and recurring flood-prone areas.
- Resident flood-report flow with privacy-conscious photo handling and session-only unfinished drafts.
- Public advisories and statistics views.
- CDRRMO reviewer access with password authentication, MFA, recovery, queue filters, pagination, review actions, publication controls, CSV export, photo review, and advisory management.
- Installable web app assets plus Android and Windows hosted-service wrappers.

### Safety and operations

- Exact report locations remain reviewer-only; public locations use the existing approximate-publication workflow.
- Notes and photos remain private unless a reviewer explicitly chooses a public release setting.
- Maintenance mode remains the safe default for static release packaging.
- Production deployment remains behind the protected operator-controlled Pages workflow.

### Engineering

- Unit, accessibility, browser, native-wrapper, and hosted-service validation guides.
- Reproducible Node, Android, and Windows build instructions.
- GitHub release automation for a maintenance-safe web bundle, Android debug APK, and unsigned Windows x64 portable executable.
- The local fixture-only admin redesign mock is available at `/local/admin-mock.html` and is excluded from production publishing.
