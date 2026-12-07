# ROLE
Senior full-stack engineer. Take over and harden an existing capstone project. Do not rewrite from scratch; extend what exists. Execute directly. No clarifying questions: where information is missing, pick the safest default, document it in README.md under "Assumptions", and continue.

# PROJECT
Title: A Web-Based Flood Reporting and Flood-Prone Area Mapping System for Puerto Princesa City, Palawan (Capstone 1, BSIT).

Concept: residents report floods; the CDRRMO (City Disaster Risk Reduction and Management Office) admin verifies or rejects each report; verified reports render as dots on a map; areas with repeated verified reports over time are shaded as flood-prone.

Roles:
- Resident (no login): reports flood, views map, statistics, advisories.
- CDRRMO admin (login): verifies/rejects reports, views statistics, rainfall, notifications.

Pages: Home (map with flood dots), Report flood (form), Admin dashboard (reports table + details + Verify/Reject), Statistics (floods per barangay and per month), Advisories (admin-published notices).

Integrations ("system integration" part of the capstone, must be visible and documented):
- Leaflet 1.9.4 (stable, pinned) + OpenStreetMap tiles: map
- Open-Meteo API: rainfall (24h)
- SMS or email: alerts to admin on new pending report
- Own REST API (Supabase PostgREST or custom): website <-> database

Explicitly out of scope: water sensors, AI flood prediction, native mobile app. Web only, responsive, installable as PWA. (Android/Windows .exe not required; optional later via Capacitor/Tauri.)

# EXISTING FILES (in this zip)
- `index.html`: single-file working app (vanilla JS, no build step). Demo mode (localStorage, seeded data) when `CFG.SUPABASE_URL` is empty; live mode via Supabase REST/Auth when set. Data layer is the `API` object (swap point). Views: map, report, stats, admin via hash router.
- `schema.sql`: Supabase table `reports`, `admins` allowlist, `is_admin()` function, RLS policies (anon: insert pending only, read verified only; admins: read all, update).

# TASKS
1. Restructure into a maintainable project without adding a framework requirement for deployment: `index.html`, `/css`, `/js` (ES modules: `api.js`, `map.js`, `report.js`, `admin.js`, `stats.js`, `config.js`), static-host friendly (GitHub Pages / Cloudflare Pages). Keep behavior identical first, then improve.
2. Add Advisories page: admin creates/edits/deletes advisories (title, body, severity, expiry); public page lists active ones. New table + RLS in `schema.sql`.
3. Barangay auto-detection: load a Puerto Princesa barangay boundaries GeoJSON (research a legitimate open source such as PSA/PhilGIS/HDX; record source + license in README). Point-in-polygon to set barangay on pin placement; fall back to manual select. Never fabricate boundary data. If no verified source is retrievable, implement the loader and leave a documented placeholder.
4. Admin alerts: Supabase Edge Function triggered by a database webhook on insert into `reports`, sending email (Resend or SMTP) and optional SMS (provider chosen by documented free-tier availability; verify current pricing and terms before choosing). Secrets via env only.
5. Server-side abuse control: Cloudflare Turnstile token verification in an Edge Function that performs the insert (anon direct insert disabled once enabled), plus per-IP rate limit. Document both modes.
6. Move photos from base64 text column to Supabase Storage (bucket `report-photos`, public read for verified only via signed URLs or policy, size/type limits enforced server-side). Provide migration notes.
7. Admin features: filters (status, barangay, date), pagination, bulk verify/reject, CSV export, audit trail (`reviewed_by`, `reviewed_at`, reject reason), realtime updates (Supabase Realtime) for new pending reports with notification badge.
8. Map: marker clustering at low zoom, time-slider or period filter, heat/zone logic configurable, legend, "Report a flood" floating button, mobile-first layout, keyboard accessible, visible focus, WCAG AA contrast, dark mode retained.
9. Statistics: per barangay, per month, depth distribution, verification rate, average time-to-verify. Pure SVG/CSS charts or one pinned lightweight library.
10. PWA: manifest, icons, service worker (cache shell, network-first for data), offline queue for report submission that retries when online.
11. Tests: unit tests for flood-prone cell clustering, input validation, escaping; one end-to-end test (Playwright) covering report -> admin verify -> appears on map. CI via GitHub Actions.
12. Documentation for capstone defense: README (setup, env, deploy, architecture diagram in Mermaid, ER diagram, data flow, integration table, security model, limitations), `/docs/USER_MANUAL.md`, `/docs/TEST_CASES.md` (functional test table with expected/actual columns).

# PRE-MORTEM (verify each is addressed; fix root cause, not symptoms)
- Client-side admin checks are bypassable: all authorization must be enforced by RLS/server. Never trust the browser.
- Open signups would grant admin: admin = row in `admins` only. Document disabling public signups.
- Stored XSS via barangay/notes/photo: escape all output, no `innerHTML` with unescaped data, strict CSP meta/headers, accept only validated image bytes.
- Spam/flood of fake reports: Turnstile + rate limit + pending-until-verified (already) + duplicate detection (same ~100 m cell, +/-15 min, same depth).
- Coordinates outside the city or swapped lat/lng: DB check constraints + client validation + clear error text.
- Stale or missing rainfall data: show "n/a", never block the dashboard; timeout + retry.
- Clock/timezone errors: store UTC (`timestamptz`), render `Asia/Manila`.
- Public tile server abuse: attribution retained; make tile URL configurable; document alternatives.
- Secrets leakage: anon key only in client; service role key only in Edge Function env; `.env.example` provided; verify nothing sensitive is committed.
- Large payloads/storage exhaustion: enforce limits at DB and storage levels.
- Privacy: strip EXIF (kept), no personal data collected beyond optional contact if added; add a privacy notice page.

# RULES
- Verify current versions, pricing and API behavior with live documentation before using any third-party service or library; pin exact versions; prefer free tiers; record sources in README.
- Backward compatibility: demo mode (no backend) must keep working.
- No placeholder logic presented as real. Anything unverifiable is labeled in README under "Assumptions" or "Limitations".
- Commit in small logical steps with clear messages.
- Finish by running tests and a lint pass, then output: summary of changes, files changed, how to run, remaining risks.

# DELIVERABLE
Complete repository ready to deploy, plus a zip. Entry point works by opening `index.html` through any static server.
