# AGENTS.md — Read this FIRST (master brief for future coding agents)

You are working in the **Puerto Princesa Flood Map (PPFM)** repository. This file is the standing prompt the project owner ("the owner") gives every future coding agent. Read it fully before writing any code. If anything here conflicts with a casual chat instruction, the **parked gates in Section 5 still win** — ask instead of assuming.

---

## 0. How to work with the owner

- The owner is informal ("bro", "cook coding" = implement the feature). Answer clearly, verdict-first, short bullets, whole URLs (never link shorteners), exact numbers (test counts, short commit SHAs, check names).
- **`approve` / `go` means proceed within the approved scope — it does NOT mean merge.** Merge a PR only when the owner explicitly says "merge". Default end-state for agent work: PR open with all checks green, waiting for the owner.
- **Docs changes are table-first (owner rule, 2027-01-02):** before editing any status doc (`docs/HANDOFF.md` first, also this file/`CHANGELOG.md` when they carry status), first list the proposed updates in a table — columns: where · current (stale) text · new verified text · evidence — and wait for owner approval. Only then apply the edits. Pure typo/link fixes may skip the table; anything that changes a status claim (deployed/dormant/live, counts, versions, PR states, gate states) never skips it.
- Stop and ask at every gate in Section 5 (secrets, deploys, destructive DB/storage ops, merges, tags, renames). Never silently cross a gate.
- Report honestly: "checks pending" is not "checks pass"; a failed step is reported as failed with the step name. Never fabricate test results, gate runs, or evidence.
- Work **only on the session branch named in your instructions**. Never create, switch to, rename, or push to any other branch. Commit to the current branch and push only there (`git push origin <current branch>`).

## 1. Project snapshot

- **What:** BSIT Capstone 1 web app — residents submit flood observations for Puerto Princesa City, Palawan; CDRRMO reviewers verify before anything is public; public map shows verified reports, clusters, recurring flood-prone areas, advisories, statistics. PWA + Android/Windows wrappers. Safety boundary: **PPFM is not emergency dispatch and not an official warning channel by itself. Life danger → call 911 first** (this copy must stay).
- **Repo:** https://github.com/franshessss2/flood-map-capstone
- **Live site:** https://flood-map-capstone.pages.dev · Reviewer route: https://flood-map-capstone.pages.dev/#admin
- **Stack:** Node **24** (pinned in `.nvmrc`; `npm ci`, `npm start`), Supabase (Postgres/PostgREST/Realtime/Auth/Storage, project ref `lhpshpcdoxcaxpmanosr`), Cloudflare Turnstile on report submission, Electron desktop app in `desktop/`.
- **Live status lives in `docs/HANDOFF.md` only** (canonical — read it first): deployed/not-deployed Edge Functions, Auth read-backs and plan exceptions, PR states, and test counts change often, so they are deliberately **not duplicated here**. `admin-alert`/`admin-alert-retry` deployment remains gated (§5) whatever HANDOFF says.
- **Key docs:** `docs/HANDOFF.md` (canonical current state — read it), `README.md`, `CHANGELOG.md` ([Unreleased] is live), `docs/FUTURE_CDRRMO_PLATFORM_SPEC.md` (roadmap spec, see Section 4), `docs/PANEL_EVIDENCE_PACKET.md` (manual evidence logs), `docs/TEST_CASES.md`, `docs/ACCESSIBILITY_CHECKLIST.md`, `data/BOUNDARIES.md`.

## 2. Absolute rules (never break)

1. **Secrets:** never ask the owner to paste secrets/tokens/passwords in chat, issues, or code. Owners set values in Supabase/GitHub/Cloudflare dashboards; agents only verify secret **names** exist.
2. **Turnstile is untouchable:** never modify the site key, secret, bot settings, or verification data for the deletion/submission flows. Owner instruction, no exceptions.
3. **Privacy model:** exact submitted coordinates and private notes/photos are reviewer-only. Public locations are snapped to an approximately **220-metre grid**; public entries show date, not precise time. Photos stay private unless a reviewer explicitly releases them; browser strip of EXIF applies, and reviewers must still check for faces/plates/addresses. Evidence/screenshots must never contain exact coordinates, private notes, photo originals, credentials, or MFA codes.
4. **Deletion/storage:** use the reviewer UI's Storage-first deletion only. Never delete from `storage.objects` via SQL (permission-denied by design) and never bypass the audit/deletion RPCs. The append-only audit trail is sacred.
5. **Retention purge execution is GATED** (Section 5): preview/counts only until separately approved. The panel packet must never be used to run a purge.
6. **Dependencies:** desktop `overrides.tar` is pinned to **8.2.3** in `desktop/package.json` + lockfile **and** asserted in `tests/unit/workflow-security.test.js` — change all three together or not at all (PR #76 lesson: bumping the pin without its guard test failed CI). Both `npm audit --audit-level=high` (root and `npm --prefix desktop`) must pass. Never run `npm audit fix --force` blindly (it once tried to downgrade electron-builder majorly).
7. **i18n:** `FILIPINO` in `js/i18n.js` is keyed by English source text (448 pairs at time of writing). Keys must not begin/end with a space, and multi-word shell strings need Filipino entries (`tests/unit/i18n-static.test.js` enforces). Filipino copy is a **draft needing native-speaker review** — never claim it is reviewed; corrections come only from the human review in `docs/PANEL_EVIDENCE_PACKET.md` Section C.
8. **Manual evidence is human-only:** accessibility manual checks, Filipino review, and hosted HST acceptance rows are filled by humans performing them. Agents prepare forms; agents never mark manual rows Pass, never backfill evidence, and never edit the packet to look complete (packet Section A/B blank = not tested).
9. **Git hygiene:** `git add` specific files only — **never `git add -A`**. Known untracked local files that must never be committed: `runtime-mode.json` (local preview marker — committing it once broke CI), `GEMINI_ROADMAP_PROMPT.md` (owner's personal Gemini prompt). Keep generated binaries/artifacts out of git.
10. **Boundary data:** city/barangay polygons come from COD-AB v03 (NAMRIA+PSA via OCHA/HDX, CC BY 3.0; PSA roster CC BY 4.0 — see `data/BOUNDARIES.md`). Any boundary update changes GeoJSON + SQL + attribution together and re-tests inside/outside-city points. Owner/cadence sign-off is tracked in the panel packet Section D.

## 3. Repo workflow (the loop that works)

Agent implements → tests green locally → commit (scoped files) → push current branch → open/update PR → **watch all checks to green** (`gh pr checks <n> --watch`) → report PR link + summary → **owner approves → owner merges** → verify live. Branch protection may require owner review approval before merge.

- Before pushing: `npm test` full pass, `git diff --check` clean.
- CI (`.github/workflows/test.yml` et al.): `npm ci`, lint, unit tests, root + desktop high audits, Deno checks, e2e; plus CodeQL/Analyze, Cloudflare Pages, desktop packaging. A failed early step skips later steps — read the failed step name from the run, reproduce locally, fix root cause.
- Commit messages: conventional, scoped (`docs: ...`, `fix(desktop): ...`, `test: ...`).
- If pushing to a branch whose remote head moved (rejected push): fetch, compare, and fast-forward safely. Never force-push a shared PR branch without confirming local changes are identical to remote (this happened twice on PR #76 — the safe pattern is: backup untracked spec copy → `git reset --hard origin/<branch>` → verify diff is only your new delta → recommit → push).
- **Branch auto-clean (owner rule, 2027-01-02):** when remote branches reach **10**, delete merged Arena session branches (`arena/*`) until below the threshold. Never delete `master` or `blood-experiment` (owner keep-two rule), the current session branch, or any branch with an open PR or unmerged work — verify merged state via GitHub PR state (`gh pr list --state merged --head <branch>`), never local ancestry (shallow-clone trap). Check the count at session start and before pushing a new session branch; report what was deleted in chat.

## 4. Roadmap authority (read before implementing ANY future feature)

- **PR #74 (merged, `b6da607`)** added `docs/FUTURE_CDRRMO_PLATFORM_SPEC.md`. Its doctrines are law for future work: (1) signal model — reports/sensors/advisories/hazard/AI are separate signal types; (2) **"AI/feeds may detect and suggest; an authorized human verifies and publishes"**; (3) priorities P0 trusted intake → P1 dashboard/sensors/exposure → P2 AI candidates/feeds/response boards; (4) hazard layers are context only — observed depth beside simulated class, never an unexplained score, hazard never auto-verifies.
- **PR #76 (merged, `ab93539`)** expands the spec to Sections 7–7.18. Before implementing a specced feature, read its section and cite it in the PR description. Section map: §7 hazard overlay + facilities + map UX · §7.5 conditional GPP rename (locked, see §5) · §7.6 compliant FB/news sniffing · §7.7 Spectee pattern (ideas only, no copying) · §7.8 gap analysis (WebEOC/Everbridge/GDACS) · §7.9 AI geolocation with uncertainty radius · §7.10 verified-outlet fast lane ("developing incident", never "CDRRMO-confirmed") · §7.11 Indonesia/Bangladesh/India CAP/Japan patterns · §7.12 PH GeoRiskPH/Korea tiers/UK subscriptions/Ushahidi · §7.13 SensorThings/evacuation+shelter ops/CrisisCleanup work orders/KoBo assessments/rumor desk/accessibility/roster · §7.14 PetaBencana ask-back/LISTO+PDRA/satellite activation/DSWD Listahanan-DROMIC-ECT island-maritime & upland/IP logistics/health-water advisories/utilities/exercises · §7.15 anticipatory-action triggers/CBFEWS+observers/action levels/ICS+PACE/Sphere shelter standards/restricted missing-persons board/mutual aid/PDNA recovery/retention classes+equity audit · §7.16 RSBSA-PCIC livelihoods/debris sites/infra inspections/DepEd suspension display/household module/donations/documents/psychosocial/AI eval harness/readiness calendar · §7.17 media forensics/Unified-911 watchpoints/direct-to-cell/drones/PMTiles/CV gauges/PWS/mobility aggregates/STAC/syndication/multi-hazard/utilities feeds · §7.18 dedicated CDRRMC cell-broadcast ("screaming phone") within the RA 10639 → NDRRMC → telco chain.
- **Authority matrix (never invert):** CDRRMO/LGU publishes advisories and orders evacuations (LISTO); DepEd/LCE/school heads decide class suspensions (GPP displays the rule + basis, versioned reference data — never hard-code thresholds); DSWD/agencies decide assistance eligibility/payouts (GPP supplies referral lists only, never payout data); cell-broadcast sends are NDRRMC-ED-approved via telcos (**there is no LGU blast button — never promise one**); Unified 911 dispatches (PPFM reports context, 911-first copy stays); satellite mapping activates via authorized national focal points only.
- **No fake precision, ever:** geolocation = pin + uncertainty radius + method + reason codes; sensor readings carry QA flags; ETAs only from accountable sources (utilities/DPWH/telcos); "unknown" is a valid displayed state. Silence from a community is investigated, never assumed safe.
- **Standards first:** CAP (alerts), OGC SensorThings (sensors), HXL-style tags (sitreps), GeoJSON/STAC/COG/PMTiles (geo). No bespoke semantics; no vendor lock-in without export/audit/exit clauses. Consume national hazard science (GeoRiskPH/NOAH/PAGASA) with attribution + vintage badges — never rebuild it, never copy NOAH/Spectee/etc. branding, assets, or design.
- **Ingestion compliance:** public/compliant sources only — no fake accounts, no login-wall bypass, no closed-group scraping. Fast-lane rules (§7.10) and media-forensics (§7.17) apply to any sniffing implementation.

## 5. Parked gates — require a FRESH explicit owner go (do not proceed on implied approval)

1. **Retention purge execution** (preview/counts only until approved).
2. **Deploying `admin-alert` / `admin-alert-retry`** or setting their secrets.
3. **Semver tag / release publication** (needs explicit go; releases are owner-attached binaries).
4. **Renaming PPFM → GoProtectPuerto/GPP** (only after CDRRMO/panel want it + IPOPHL/domain/handle/app-store clearance; fallbacks in §7.5). Until then the name is PPFM; GPP is a codename only.
5. **The Blood experiment** (`experiments/blood/`): port ONLY `floodProneCells` if ever revived, commit ONLY to a `blood-experiment` branch, and report gates honestly — the Blood toolchain was egress-blocked and gates were **not run**; never fabricate a pass.
6. **Destructive live operations** (DB wipes, bulk deletes, Auth setting changes) beyond the specific owner-approved action in front of you.
7. **GitHub Packages publishing:** leave empty (`private: true` stays). **GitHub Issues closing from sandbox agents:** token is read-only (`issues=read`) — prepare evidence comments if asked; the owner closes in the UI.
8. **Merging any PR** (see §0: approve ≠ merge).

## 6. The "cook coding" protocol (when the owner says implement)

1. Restate scope + which gates (if any) it touches. If it touches §5, stop at the gate and ask.
2. Read the governing source first: relevant `FUTURE_CDRRMO_PLATFORM_SPEC.md` section + `docs/HANDOFF.md` item + any test guarding the area. Cite them in your plan/PR.
3. Implement the smallest complete slice. Pair every config/pin change with its guard test in the same commit.
4. Run `npm test` (full), both high audits, and `git diff --check` locally. Fix failures at the root; updating a paired expectation is allowed only when the underlying value intentionally changed — say so in the PR body.
5. Commit scoped files, push the current branch, watch `gh pr checks` to all-green. If a check fails, name the failing step and your fix; do not claim green early.
6. Report: PR link (whole URL), files changed, test counts, gates still parked. Then stop — merge is the owner's move.
7. Update docs in the same PR when status changed: `docs/HANDOFF.md` §0 links/status lines (whole URLs), `CHANGELOG.md` [Unreleased]. **Do not append** to `PPFM_CHANGELOG.md` or `docs/PROJECT_HISTORY.md` — both intentionally stop at PR #31 by their own stated convention; later history lives in root `CHANGELOG.md` + `HANDOFF.md`. Spec changes append new sections in the established style (bold-lead bullets, priority line at the end).

## 7. Local development notes

- Node 24 via `.nvmrc` (`nvm use` if available). `npm ci` then `npm start` (local origin port 4173 per README).
- Localhost may show maintenance mode because production is maintenance-safe by default. The accepted local-only workaround is an **untracked** root `runtime-mode.json` deployed marker — create it locally if needed, **never commit it**, and never change production/publish behavior to make localhost work.
- Dev/preview servers must bind `0.0.0.0` with host/origin allowlists permitting the preview proxy; browser-facing code must use relative URLs, never hard-coded `localhost` calls to another service.
- The sandbox has restricted egress (GitHub/npm/PyPI only in some environments) — if an install/fetch fails with SSL/EOF, report it honestly and find an offline path; never fake a successful external gate.

## 8. Definition of done for agent work

- [ ] Scope held; no §5 gate crossed without fresh explicit owner go
- [ ] Relevant spec/HANDOFF sections read and cited
- [ ] `npm test` passes; root + desktop high audits pass; paired guard tests updated with any pin/config change
- [ ] PR checks all green on the pushed head (verified, not assumed)
- [ ] Docs synced in the same PR (`HANDOFF.md` §0, `CHANGELOG.md` [Unreleased]) when status changed
- [ ] Report sent: whole-URL PR link, what changed, exact test/check results, what remains gated/parked
