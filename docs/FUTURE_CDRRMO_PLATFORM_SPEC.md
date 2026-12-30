# Future CDRRMO Situational-Awareness Platform

**Status:** Planning only. This document does not change the deployed application, hosted Supabase project, Turnstile, or notification configuration.

**Input reviewed:** `20261229_152343.aac` uploaded to the private `PPFM Audio Recommendations` Drive folder. The recording is approximately 36 minutes long and appears to be an interview about CDRRMO operations, flood reporting, sensors, verification, exposure data, and notifications.

> The audio notes below were extracted with offline speech recognition. Several proper names, acronyms, place names, and long portions of the recording were unclear or repeated by the recognizer. The notes are planning evidence, not an authoritative transcript. Items marked **confirm** must not become fixed taxonomy or production behavior until a human validates them.

## 1. Direction

PPFM should grow from a flood-observation map into a **multi-source, multi-incident CDRRMO situational-awareness and operations platform**. Flood reporting remains the first capability. The platform should help an authorized office receive signals, establish what is happening, assign or coordinate a response, and publish only information that has passed review.

The core rule remains:

> **AI and external feeds may detect or suggest; an authorized human reviewer verifies and publishes.**

A candidate signal is not an incident, and a map layer is not a single undifferentiated risk score.

## 2. Audio-derived operational findings

### High-confidence findings to carry into the design

- Reports are received by an operations function or operations manager, then coordinated with other agencies or response partners.
- Verification can begin while speaking with the caller or source. After verification, the office identifies or coordinates the appropriate responder.
- Situational reports are used to record incidents and support operational coordination. The public product should preserve incident history and an operational audit trail.
- Water-level or flood early-warning sensors cover some low-lying/barangay areas, but there are areas with no sensor coverage. The dashboard therefore needs to show sensor coverage and coverage gaps rather than imply that sensor readings cover the whole city.
- Flood conditions vary with location, terrain, rainfall, drainage, rivers/catchments, and duration. A static susceptibility layer and a live observation must remain distinguishable.
- The interview strongly supports collecting the following in a flood report: exact or best-known location, photo/evidence, water depth, observation time, and who or what submitted the report. A geotag is useful for verification.
- Wrong locations, false or incomplete reports, large rural barangays, and poor/no signal are operational problems. Reviewers need a way to correct or refine a location and residents need a safe fallback when connectivity is weak.
- Historical records and sensor-related records are kept in a mixture of paper and digital forms. Authorized import, provenance, and a clear source timestamp are needed before historical data is placed on the map.
- The interview describes risk bands such as low, medium, and high, plus household/family exposure data from a comprehensive household information system. Exposure statistics should be aggregated and access-controlled; individual household locations must not automatically become public.
- Email alone may not be sufficient for operations; the interview supports configurable email plus a second message/notification channel. The exact channel must be confirmed before implementation.
- Useful statistics include reports by barangay and time period, water-depth distribution, and affected households/families.

### Items that remain uncertain

- The exact names and acronyms of the operations unit, partner agencies, early-warning system, emergency center, and notification systems.
- The exact number and locations of installed sensors. The recording sounds like it may say roughly eleven areas, but this is not reliable enough to encode.
- The exact historical-record format and the names of the listed barangays/locations.
- The exact depth choices residents should use. The recording includes an unclear example that may refer to body-reference levels. Do not invent a “trickles” category or silently convert the unclear wording into ankle/knee/waist bands.
- Which official Facebook pages, APIs, feeds, or partner systems are authorized for ingestion.
- Which roles may view reporter identity, household exposure information, raw media, and operational notes.

## 3. Proposed incident and signal model

All sources should enter a common signal model, while retaining their original source semantics.

```text
Signal
  id
  incident_type                 flood | crash | blocked_road | other (extensible)
  source_kind                   resident | reviewer | sensor | official_advisory |
                                official_feed | community_observation | model_candidate
  source_reference              source system, post URL, sensor ID, or report ID
  observed_at                   when the event was observed
  received_at                   when PPFM received it
  location                     point/area plus precision and geolocation method
  raw_description
  media/evidence references
  measured_depth                numeric value/unit when available
  body_reference                resident-selected descriptor, when defined
  severity                      controlled value with documented meaning
  confidence                    score plus reason/evidence
  verification_state            candidate | needs_review | verified | rejected |
                                stale | resolved
  assigned_team/responder       restricted operational field
  public_visibility             private | reviewer_only | public_approximate
  provenance/audit history
```

The model must keep these separate:

1. **Live community observations** — what a person reports seeing.
2. **Sensor observations** — instrument readings with sensor identity, health, and freshness.
3. **Official advisories** — authoritative notices with issuer, issue time, expiry, and link.
4. **NOAH context** — simulation, satellite, or historical hazard context; not a live resident measurement.
5. **MGB susceptibility** — susceptibility category and duration context; not a current incident.
6. **AI/model candidates** — unverified suggestions that require review.

## 4. MVP roadmap

This preserves the existing P0–P2 direction while incorporating the interview findings.

### P0 — Trusted intake and review foundation

1. **Resident and authorized intake**
   - Keep flood reports, depth/body-reference labels, photos, timestamps, QR access, and accessibility requirements.
   - Capture exact location when possible; provide a manual map pin, barangay/landmark fallback, and location precision indicator.
   - Preserve reporter/source identity privately for reviewers; do not expose unnecessary personal information publicly.
   - Support a draft/queued submission path for weak connectivity, with clear pending status rather than pretending the report was received.

2. **Reviewer queue and verification**
   - Show freshness, source, location uncertainty, evidence, confidence, and duplicate candidates.
   - Let authorized reviewers correct/geolocate, request more information, merge duplicates, mark false/incomplete, verify, reject, assign, and resolve.
   - Keep an immutable audit record of reviewer decisions and publication changes.
   - Public display and alerts require the verification gate; model candidates and unreviewed external posts never publish directly.

3. **Public map safety**
   - Show only CDRRMO-verified observations as public incidents.
   - Keep NOAH, MGB, official advisory, sensor, and community-observation layers visually distinct, with visible badges and timestamps.
   - Use approximate public locations where exact location could identify a resident or household.

4. **Operational notifications**
   - Notify the authorized operations channel when a report arrives and when its review state changes.
   - Design a provider-neutral notification interface so email and a second approved channel can be added without coupling the incident model to one vendor.

### P1 — Situational dashboard and exposure context

1. **Updating incident view**
   - Add a heat map that can filter by incident type, severity, freshness, location, confidence, and verification state.
   - Support flood, crashed vehicle, blocked road, stranded person/vehicle, infrastructure issue, and other reviewer-approved types without hard-coding a misleading taxonomy.
   - Offer list, map, timeline, and barangay summaries so the heat map is not the only operational view.

2. **Sensor and coverage view**
   - Add an adapter boundary for authorized water-level/rainfall/early-warning data.
   - Show sensor ID, last reading, last-seen time, health/staleness, threshold state, and coverage gaps.
   - Do not fill an unsensed area with a sensor-derived value; label interpolation or modeling explicitly if it is ever approved.

3. **Risk and exposure**
   - Display low/medium/high risk only with a documented source and definition.
   - Add controlled, aggregated statistics for reports per barangay/month, depth distribution, and affected households/families.
   - Keep household-level data restricted to authorized roles and record the legal/consent basis for any import or sharing.

4. **Historical records**
   - Provide an authorized import workflow for paper-to-digital or existing digital records.
   - Require source, record date, import actor, transformation notes, and confidence; never present an imported historical record as a live observation.

### P2 — Assisted multi-incident intelligence

1. **AI-assisted candidate detection**
   - Analyze submitted media or authorized feeds for possible flooding, crashed vehicles, blocked roads, and other approved types.
   - Produce a candidate with evidence, model/version, confidence, timestamp, and location uncertainty.
   - Require reviewer confirmation before public display, dispatch, or alerts. Store false positives and reviewer corrections for evaluation.

2. **Authorized official-source ingestion**
   - Ingest only public, authorized official pages or supported APIs/feeds, subject to the source owner's permission and platform terms.
   - Preserve original attribution, post time, source link, ingestion time, and deletion/update state.
   - Do not access private content, scrape around access controls, or imply a partnership that has not been authorized.

3. **Response coordination**
   - Add responder/team assignment, operational status, acknowledgement time, escalation, and resolution/closure.
   - Keep internal response notes separate from the public narrative.

4. **Evaluation and governance**
   - Measure geolocation accuracy, duplicate rate, verification latency, false-positive rate, stale-signal rate, and alert correctness before increasing automation.
   - Provide an emergency disable switch for an ingestion source or model without deleting the underlying evidence or audit history.

## 5. Acceptance criteria for a future implementation

- A report can be submitted with a best-known location, observation time, evidence, depth information when known, and source identity protected by role.
- A reviewer can see why a signal entered the queue, how fresh it is, where it may be uncertain, and whether similar signals already exist.
- A reviewer can correct a location, merge duplicates, verify/reject, assign a response, and leave an auditable reason.
- No unverified AI candidate, social post, sensor anomaly, or community observation appears as an authoritative public incident.
- A public map user can tell whether a layer is a live observation, sensor reading, official advisory, NOAH context, MGB susceptibility, or model candidate.
- Heat-map filters do not silently combine unlike sources into one unexplained risk score.
- Notification delivery records show the channel, time, result, and retry state without exposing secrets.
- Aggregated exposure statistics can be shown without publishing individual household identity or exact sensitive locations.
- The system remains usable when a resident has weak connectivity or when a sensor/source is stale.
- The unresolved “trickles” wording and the depth-choice taxonomy are explicitly flagged for confirmation before release.

## 6. Clarifications needed before implementation

1. What exact depth choices should residents see, and what did “trickles” mean in the recording?
2. What is the official name/acronym and coverage inventory for the current flood early-warning/water-level system?
3. Which “message” channel is approved in addition to email: SMS, an official chat system, push notification, or another service?
4. Which CDRRMO roles may view reporter identity, raw photos, internal notes, and household exposure data?
5. Which official pages or feeds may be connected, and who will authorize/maintain each integration?

Until these are answered, the implementation should use extensible labels, make uncertainty visible, and avoid converting unclear audio into a permanent incident category.

## 7. Additional ideas added after the initial PR #74 draft

These items were added after the first audio-derived draft. They are proposed additions, not changes to the deployed app, and they should be validated for data rights, source quality, and CDRRMO workflow fit before implementation. Apply this section after the base PR #74 spec is merged so the added value stays easy to review.

### 7.1 Hazard-context overlay (NOAH/MGB) with tap verdict

- Add optional, separately toggled hazard-context layers for flood hazard, landslide susceptibility, and storm-surge inundation where authoritative public or licensed data is available.
- Prefer downloadable datasets or services that PPFM is licensed to use (for example MGB susceptibility services or NOAH datasets obtained under their terms), with visible source, publisher, vintage/update date, and license/attribution text. Do not hotlink NOAH Mapbox tiles, copy NOAH branding/design assets, or imply official endorsement.
- When a user or reviewer taps a point, show a plain-language verdict per hazard (for example: “Simulated 100-year flood hazard: High — this is model context, not a live observation”), kept separate from the latest verified resident report and its observed depth.
- Keep hazard classes tied to documented return periods/definitions (for example 5-, 25-, or 100-year flood simulations where available) and never collapse flood, landslide, storm surge, live reports, and sensor readings into one unexplained risk score.
- Show observed depth from a verified report beside the simulated hazard class so responders can distinguish “water is currently knee-deep here” from “this location is inside a modeled high-hazard zone.”

### 7.2 Critical-facilities context

- Where authoritative facility lists are available, optionally show nearby critical facilities (evacuation centers, hospitals/clinics, barangay halls, fire/police stations) for a tapped location, with source and last-updated date.
- Treat facility locations as reference data only; do not publish sensitive operational details or household-level exposure.

### 7.3 Map interaction requirements

- Map panning and zooming should feel continuous (including pinch/wheel zoom) rather than snapping between whole zoom levels, while preserving accurate pin placement, clustering counts, and reviewer correction workflows.
- Hazard, sensor, advisory, and verified-report layers need distinct legends/badges/timestamps and must remain toggleable. Use colorblind-safe palettes and keep touch targets at least 44 px where controls are interactive.
- On weak connections or low-end devices, prioritize verified reports and reviewer queues; hazard/context layers may load lazily and degrade with a clear “context unavailable” state instead of blocking the core reporting flow.

### 7.4 Data-rights and safety checks before any hazard layer ships

- For each layer, record: source owner, license/terms, attribution string, update cadence, spatial resolution/precision, disclaimer text, and whether redistribution/caching is allowed.
- Complete a privacy review: hazard/exposure context must be aggregated or generalized on public views and must not expose individual households, reporter identity, raw photos, or internal notes.
- Hazard context may help prioritize review, but it must never auto-verify, auto-publish, or override the human reviewer gate.

### 7.5 Naming research and conditional PPFM → GPP rename

- Current name stays **PPFM** (Puerto Princesa Flood Map) for the existing flood-reporting module until CDRRMO/school stakeholders explicitly approve a broader system name. Do not rename the production app, repository, package IDs, signing identity, QR targets, or public URLs for a codename alone.
- Candidate umbrella name if a rename is approved: **GoProtectPuerto (GPP)** for the full situational-awareness system, with PPFM retained as the flood-reporting module/legacy alias inside GPP (for example: “GPP — GoProtectPuerto; flood reports powered by PPFM module”).
- Research snapshot (2026-12-28): exact-name web/GitHub/social searches found no existing “GoProtectPuerto” system, but plain **GoProtect** is crowded and could confuse search, panel review, and public adoption.
- Near-collisions to respect: Municípia’s GoProtect civil-protection/GIS operations app in Portugal (semantically closest), Touch ’n Go **GOprotect** insurance platform in Malaysia, UK **GoProtect** cleaning/sealing products, Philippine **GoProtect PH** safety-equipment distributor, and existing GOPROTECT trademark records for software/data protection (for example a live Canadian registration and a cancelled US registration). Palo Alto **GlobalProtect** also creates tech-search noise around “Go/Global Protect.”
- Before any public rename, complete clearance and secure assets: IPOPHL trademark search, domain registrar checks for `.ph`/`.com`/`.org`, GitHub organization/repo availability, Facebook/Instagram/TikTok/YouTube handles, Google Play/App Store name checks, and CDRRMO approval to use a protect-themed public name.
- If renamed, roll out gradually: keep old PPFM URLs/QR codes redirecting, preserve backward-compatible titles (“formerly PPFM”), update CDRRMO-facing print/QR materials, and only then consider changing app display names or package metadata. Preferred module structure: GPP umbrella → flood reports (PPFM), hazard context, sensors, advisories, facilities, response coordination.
- If GPP clearance fails or feels too crowded, shortlist less-colliding alternatives before printing materials (for example PuertoReady, ProtectPuerto, Ligtas Puerto, or Bantay Puerto) and validate them with the same checks.

### 7.6 Authorized Facebook/news sniffing: auto-detect incidents, never auto-publish

- Treat public Facebook/news posts (for example local Brigada/news pages posting a transformer/pole explosion, fallen lines, fire, crash, road closure, or flooding) as candidate signals, not verified incidents. The system may “sniff” approved sources and pop an alert in the operator/reviewer console, but public display still requires reviewer verification unless the source is an authorized official advisory channel.
- Use only compliant ingestion paths: official APIs/webhooks, partner/RSS/public feeds, authorized exports, or staff-forwarded links. Do not use fake accounts, login-walled scraping, CAPTCHA/access-control bypasses, or copy posts/photos beyond what license/terms and source permission allow. Before build, confirm current Meta/platform terms and any partnership/access requirements.
- Maintain a source registry with reliability tiers and owners: Tier 0 official (CDRRMO/PDRRMO, PNP/BFP, PAGASA, PALECO/Meralco, city/barangay official pages), Tier 1 established local news/community pages (for example Brigada/Palawan local news and PIA), Tier 2 unverified community tips. Tier affects queue priority and displayed confidence, never automatic publication.
- Ingestion pipeline: source adapter → normalized Signal → text/photo intake → extract incident type, time, location candidates (barangay/street/landmark), severity cues, and safety hazards → geocode-assist with uncertainty → deduplicate/merge with resident reports, sensors, and advisories → confidence plus reason codes → reviewer queue.
- “Pop-up” behavior is split by audience: operators get an immediate alert/badge/sound for high-risk or clustered signals; the public map either hides candidates until verified or, if policy allows a developing-signals layer, labels them loudly as unverified with source, timestamp, and “not yet confirmed by CDRRMO.” Never imply dispatch or official confirmation before verification.
- Worked example — exploded transformer/fallen pole: classify as electrical hazard, attach a safety warning (“stay away from fallen lines”), suggest responder tags (fire/police/electric utility/barangay), and prioritize review. If a resident report or sensor spike matches the same place/time, merge signals and raise priority automatically.
- Evidence/provenance: store source name, original URL, post time, ingestion time, adapter/version, extracted fields, reviewer decisions, and correction/deletion state. Prefer linking to the original post over re-hosting photos; if media is stored under permission, preserve attribution and handle faces/plates/privacy before public display.
- Corrections and staleness: if the source edits/deletes the post or a reviewer rejects it, mark the candidate stale/rejected and remove any public unverified marker. Measure false-pickup rate, geocode accuracy, duplicate rate, time-to-review, and source correction rate before expanding the watchlist.

### 7.7 Reference pattern: Spectee-style multi-source crisis intelligence (ideas only)

- External reference pattern (for example Spectee Pro): continuous aggregation from social media, weather/IoT sensors, and public cameras; AI filtering/classification to remove noise and flag high-urgency incidents; human-in-the-loop verification; then GIS visualization with location/severity and alerts. Use this only as an architectural reference — do not copy Spectee branding, assets, media, or proprietary data.
- GPP adaptation — multi-source inputs: resident reports (PPFM), approved FB/news signals from Section 7.6, official advisories, PAGASA weather/rainfall, river/rain gauges, authorized road/river/CCTV feeds, traffic/road status if shared, and utility incident/outage feeds if providers agree to share them.
- Localized incident taxonomy: flood (with observed depth), flash flood, river swelling, landslide, fallen tree/pole, transformer explosion/electrical hazard, fire/smoke, vehicle crash, blocked road, stranded person/vehicle, power outage, and infrastructure damage. Each type gets safety text, suggested responder tags, required evidence, and default severity cues.
- One-screen operator picture: map layers (verified incidents, operator-only candidates, sensors/health, rain radar/forecast, advisories, hazard susceptibility, facilities) plus a filterable feed by type/severity/freshness/area/confidence/verification state. Support saved watch areas (barangay, street, facility, river segment) with threshold alerts.
- Verification operations: AI is triage, not authority. Reviewers check poster/source credibility, timestamp, geolocation clues, duplicate/cluster matches, and cross-source corroboration under a time target for high-severity items (minutes, not hours, during active incidents). Every decision keeps an audit trail.
- Public feed pattern: a Spectee-homepage-style incident feed is acceptable only for verified items — category badge, time, place, concise summary, source link/attribution, and observed depth/severity where known. Unverified social/news candidates stay operator-only by default.
- Vendor/interop caution: if CDRRMO evaluates Spectee or a similar vendor, require open APIs/exports, data ownership and retention terms, audit logs, uptime/SLA, privacy/security review, local-language/FB coverage details, and an exit plan so Puerto Princesa is not locked into a black-box feed it cannot audit or replace.
- Philippines localization note: Spectee’s PH rollout was customized for Facebook-dominant usage (versus X-heavy use in Japan), launched with DICT/JICA involvement, uses public posts plus human credibility/sentence/image verification, and delivers through dashboard/notification/email alerts. For GPP, copy the localization lesson — Facebook/news pages, local place names, Filipino/Cuyonon wording, and barangay landmarks matter more than a generic global feed — while keeping the same reviewer gate and platform-terms checks.

### 7.8 Gap analysis: PPFM today vs Spectee/WebEOC-style systems

PPFM today is a strong single-purpose foundation: resident flood intake, protected submission, private photos, reviewer queue/verification, public verified flood map, advisories, cluster/KPI views, audit/deletion trails, operator/deployment controls, and automated tests. Compared with Spectee-style crisis intelligence and WebEOC/Everbridge/GDACS-class platforms, the main gaps are:

- **Multi-source sensing:** no FB/news/social sniffing, no weather radar/rainfall/river-gauge feeds, no CCTV/road/river cameras, no traffic/vehicle probe data, and no utility outage/incident feeds.
- **AI triage and credibility:** no NLP/image-classification pipeline, misinformation/credibility scoring, poster/source reputation, cross-source duplicate detection, or free-text/photo geocode extraction. PPFM intake is structured/manual today.
- **Verification operations at scale:** the reviewer queue exists, but there is no 24/7 verification rota/SLA, confidence reason codes, source-tier playbooks, or public metrics for false pickups, geocode accuracy, stale signals, and time-to-verify.
- **Common operating picture:** no unified GIS combining sensor health/coverage, cameras, weather/flood forecasts, hazard susceptibility, facilities, road closures, shelters, and resource status boards. PPFM mainly shows verified public flood reports/advisories.
- **Incident/response management:** flood-first taxonomy only. Missing multi-agency boards for assignments, responder acknowledgement, resource requests/inventory/deployments, shelter status/capacity, road closures, damage assessment, situation reports, and after-action review.
- **Alerting/dissemination:** no resident/operator watch-area alerting across SMS/push/voice/email/social with geo-targeting, templates, escalation, and delivery analytics. The email-alert path remains separately gated and is not the default notification route.
- **Prediction/forecasting:** flood-prone cells are retrospective report counts. Missing rainfall-runoff/river-level forecasting, nowcasting, impact estimation (people, roads, facilities exposed), and scenario layers.
- **Interoperability/coordination:** limited partner APIs/feeds; no Virtual-EOC-style multi-agency coordination space, satellite/damage-mapping workflow, or standard export/API contract for CDRRMO/PDRRMO/national systems.
- **Field/low-connectivity operations:** session draft recovery helps, but there is no offline-first queue/sync, SMS/USSD/voice intake, field mobile workflows, or degraded-mode handling for sensors/cameras.
- **Governance maturity:** external-feed licensing/source registry is specified above but not yet operational; no vendor/SLA model if adopting Spectee-like services, and no executive metrics beyond basic counts/KPIs.

Priority order for GPP: (1) finish trusted PPFM core plus email/second-channel alerting, (2) FB/news and official-feed candidates with reviewer SLA, (3) sensors/weather/camera layers with health/coverage views, (4) watch-area alerts to operators and residents, (5) response boards for tasks/resources/shelters/road closures/damage, (6) forecasting/impact estimation once sensor and history quality are proven.

### 7.9 AI triage detail: precise incident location from text/photo

- Goal: derive the best precise incident location possible from a post/report/photo, but never fake exactness. Every candidate pin carries an uncertainty radius and a location method; a reviewer confirms or moves the pin before public display.
- Inputs: post text/caption, OCR from signs/text in images, image-recognition cues (flood depth/body reference, smoke/fire, leaning/fallen pole, road closure barriers, river landmarks), reporter pin, EXIF GPS if present on the original (strip EXIF from public copies), matching sensor/camera spots, and duplicate reports for the same incident.
- Extraction: NLP named-entity/geocode assist for barangay, purok, street, river/road, landmark, facility, and common local aliases/spelling variants; rank candidate places by text evidence, distance/time consistency, source reliability, and corroborating signals; attach reason codes (“mentioned in text,” “visible landmark,” “EXIF,” “reporter pin,” “matches sensor/camera”).
- Output levels: exact point (reviewer-confirmed pin), street segment/pu­rok radius, barangay centroid fallback, or unknown. Public view generalizes exact household/reporter locations; operator view keeps the precise candidate plus radius for verification and dispatch planning.
- Worked example — “Abanico, San Pedro: electrical pole/transformer exploded”: classify as electrical hazard; extract **San Pedro** as barangay and **Abanico** as a street/area candidate; use photo cues (pole/transformer, wires, signage/landmarks) and any corroborating utility/resident signals to narrow the segment; if evidence is ambiguous, keep a street/barangay uncertainty radius, still pop the operator alert as “location uncertain,” and require reviewer pin confirmation before any public precise marker.
- Safety/privacy: electrical hazards get a “stay away from fallen lines” warning; blur faces/plates in public media; do not expose reporter identity or exact home location publicly; store original EXIF only under restricted reviewer access if legally/operationally needed.
- Quality metrics: median geocode error, percentage of AI-suggested pins accepted without reviewer movement, average reviewer correction distance, false-location rate by source tier, and time from post to confirmed pin.

### 7.10 Connected sensing + AI triage fast lane for verified FB news outlets

- Multi-source sensing and AI triage are one pipeline, not separate features: approved source adapters continuously sniff verified FB news/official outlets, then AI immediately classifies, geolocates, deduplicates, and risk-scores each new post for the operator map.
- Verified-outlet registry: CDRRMO-approved outlets (for example Brigada/local news and official pages confirmed by CDRRMO) are pre-trusted by source. A new post from a registered outlet does not need per-post admin pre-approval when it passes the fast-lane checks below; trust is granted to the outlet/registry, maintained by the source owner/admin, and revocable per source.
- Fast-lane checks before auto-pop: source is in the registry and in good standing; post is public and freshly ingested through a compliant path; incident-classification confidence is high; location extraction yields a pin with acceptable uncertainty (Section 7.9); timestamp is current/not a repost; no conflicting duplicate/correction exists; image/text cues are consistent; safety text is attached for hazards such as electrical incidents.
- Auto-pop behavior: passing posts immediately appear on the operator common picture and, if public policy enables it, as a source-attributed “developing incident” card (“Reported by [outlet] · [time] · auto-detected from verified outlet”) with a link to the original post. They must not be worded as CDRRMO-confirmed or as dispatch orders. Example: a verified-outlet post “Abanico, San Pedro — transformer exploded” auto-pops as an electrical hazard with the extracted area/radius and “stay away from fallen lines” warning.
- Human oversight shifts, not disappears: admins own the outlet registry, thresholds, spot-check sampling, corrections/takedown, and kill switches. Low-confidence, high-harm, exact-location-sensitive, or conflicting posts go to the reviewer queue instead of the fast lane. Resident/community reports still use the normal reviewer gate from Sections 7.6–7.9.
- Failure handling: if the outlet edits/deletes/corrects the post, or later signals contradict it, the card is downgraded/removed automatically and logged. Repeated false pickups reduce that outlet’s automation level (fast lane → per-post review → removal from registry).

### 7.11 International patterns that suit PPFM/GPP

- **Indonesia — InaRISK + Disaster Prevention Dashboard:** location-first risk knowledge (hazard, vulnerability, capacity) with before/during/after guidance for the user’s area, plus a multi-agency flood dashboard combining impact-based weather forecasts, river flood early warning, hourly river-water levels, hourly flood-incident reports, and radar updates. GPP fit: add a “my area / barangay risk” card (what hazards, who/what is exposed, what to do now) and a CDRRMO/PAGASA/river/utility one-screen feed with freshness timestamps; make alert cards shareable to FB/Messenger/Viber.
- **Bangladesh — FFWC + digital flood alerts:** open API for real-time/historical river water levels, warnings, 24–48h forecasts, and station geolocation; GIS/color flood-alert maps; rainfall-threshold flash-flood forecasting; push notifications hours-to-days ahead and toll-free SMS for non-smartphone users in flood-prone areas. GPP fit: publish a CDRRMO sensor/forecast API for partners, define color levels (normal/warning/flood/severe), set rainfall/river thresholds per creek/river segment, and add free-to-receive SMS/USSD or telco alerts for feature-phone barangays.
- **India — SACHET/CAP:** Common Alerting Protocol (CAP) as the universal alert format, with alert-generating agencies routed to authorizing agencies, GIS geofences for precise affected areas, local-language refinement, and dissemination via geo-targeted SMS/cell broadcast plus TV/radio/apps/social. GPP fit: adopt a CAP profile for GPP advisories/alerts (event, severity/urgency/certainty, area polygon or geocodes, instructions, source, expiry), use a CDRRMO authorizer workflow, geofence by barangay/street/river segment, and prepare Filipino/Cuyonon templates for SMS/FB/app channels.
- **Japan — MLIT river information / IDR4M pattern:** one-screen river view combining radar rainfall, warnings/advisories, river level colors, flood-danger/evacuation-decision/warning thresholds, live river CCTV where available, and municipality-focused decision support with clear water-level/rainfall criteria. GPP fit: build a “rivers & creeks” panel for Puerto Princesa with gauge levels mapped to actions (“monitor → ready responders → evacuation decision”), camera/sensor thumbnails only where authorized, and barangay-level thresholds instead of vague color-only warnings.
- Adopt in this order: CAP alert profile + “my area risk” card first (cheap, high trust value); FFWC-style sensor API/thresholds/SMS second; MLIT-style river decision panel third; heavier forecasting/satellite/cell-broadcast pieces only through national/telco partners. Avoid copying expensive vendor lock-in or national-scale systems that do not match CDRRMO staffing, budget, or Philippine connectivity/FB realities.

### 7.12 Second sniff: additional systems/patterns initially missed

- **Philippines alignment (do not rebuild national hazard science):** consume and attribute DOST/PAGASA/UP NOAH and GeoRiskPH products instead of duplicating them — flood inundation by 5/25/100-year return periods, landslide susceptibility, storm-surge advisory levels, point-and-click hazard query for one location, GeoAnalytics-style exposure context (people/schools/hospitals near hazard), GeoMapper-style LGU/barangay-contributed local data, and PAGASA basin flood bulletins/general flood advisories for live events. GPP should cache with vintage/source labels, show stale-feed states, and keep CDRRMO review authority for local publication.
- **South Korea — tiered cell-broadcast governance:** wireless emergency alerts are cell-broadcast (one-to-many, geo-targeted/geofenced), with national and local-government sending authority and jurisdiction-limited local alerts. The useful pattern is governance: tiered severity (safety guidance vs emergency vs top-tier life-safety), standard where/when/what/action/sender wording, thresholds by hazard, multilingual companion app, and anti-fatigue rules. GPP fit: define local alert tiers (advisory/watch/warning/evacuation) now; pursue telco/cell-broadcast only through national CDRRMO/OCD channels.
- **United Kingdom — subscribe-by-area + open flood API:** residents/organizations can sign up for flood warnings by area via call/text/email; the Environment Agency exposes open flood-monitoring data (warnings/alerts, flood areas, 3-day risk forecast, river levels/flows, stations) with attribution. Public wording is tiered (“be prepared,” “act,” “danger to life”) and ended warnings are timestamped/removed. GPP fit: let residents subscribe by barangay/address/river segment, publish a partner API with gauge age/staleness badges, and use plain action verbs instead of technical levels alone.
- **Ushahidi-style crowdsourcing:** multi-channel intake (web/app offline, SMS/email/social/messaging), geolocated/time-stamped reports, verification/triage roles, clustering and “verification by aggregation,” source-reputation signals, and alerts back by geography/category. GPP fit: borrow the intake/verification playbook for barangay digital volunteers and low-connectivity reports; train moderators, tag trust levels visibly to operators, and only publish verified or safely aggregated reports.
- Near-term priority from this second sniff: PH national-data alignment and UK-style area subscriptions first; Korea-style tier definitions in spec now but cell broadcast later via government/telco; Ushahidi patterns for offline/SMS/volunteer intake design. Revisit vendor systems only with data-export, audit, and exit requirements from Section 7.7.

### 7.13 Third sniff: operations, standards, and recovery systems still missed

- **Sensor interoperability (OGC SensorThings):** standardize rain/river/water-level feeds as Things/Datastreams/Observations/ObservedProperties with units, datum, calibration, battery, maintenance, and QA flags. GPP fit: one CDRRMO sensor registry/API for PAGASA/DPWH/barangay/DIY gauges (REST/MQTT where feasible, CSV/API fallback), stale-gauge badges in the operator picture, and no dashboard math on unflagged bad readings.
- **Evacuation routing + shelter operations:** precompute safe routes per barangay that avoid known flood choke points and update them from road-closure/incident layers; track evacuation centers as operational objects (open/closed, capacity vs occupancy, water/power/medical/comms status, accessibility, supplies, pet-friendly flag where applicable). Include transport requests for vulnerable residents under restricted access, and use the Netherlands lesson to reassess whether critical facilities themselves sit in vulnerable floodplain locations.
- **Damage, needs, and cleanup work orders (CrisisCleanup pattern):** after the live phase, convert verified incidents into deduped work orders (cleanup, debris hauling, muck-out, tarping, repair referrals) that accredited agencies/volunteer groups can claim, update, and close without duplicating the same household. Keep survivor contact details restricted, show case status privately to the requester, and never present volunteer cleanup as rescue/dispatch.
- **Offline needs/damage assessment (KoBo/ODK pattern):** use offline-capable structured forms for rapid damage and needs assessment (affected/displaced people, injuries/health, water/sanitation, food, shelter, schools/roads/power), with cascading questions, skip logic, geotagged photos, and API/dashboard export to CDRRMO situation reports. Standardize templates before disaster season so barangay/agency data can be merged instead of collected in incompatible spreadsheets.
- **Rumor-control desk:** when a viral FB/news claim is false, outdated, or mislocated, create a correction object linked to the original signal: verdict (confirmed / false / outdated / unverified), evidence links, correct location/time if known, and the same distribution channels used by the claim. Track reposts and repeat sources; feed outcomes back into source reputation (Sections 7.6/7.10).
- **Alert accessibility and local language operations:** templates in Filipino and locally used languages/dialects (including Cuyonon/Hiligaynon where appropriate), plain-language action verbs, voice-note versions, icon+text+color redundancy (never color-only), and barangay PA/bandilyo/community loudspeaker scripts for power/internet outages. Test comprehension with residents, not only office staff.
- **Responder/volunteer readiness:** accredited roster for barangay responders, BFP/PNP/PCG, Red Cross, utilities, and volunteer groups with skills, equipment, availability, training/expiry, and safety check-in status. GPP should task/acknowledge through this roster instead of relying on personal chat threads during incidents.
- Priority from this third sniff: SensorThings-style metadata/API and shelter/routing status fields are cheap spec wins now; KoBo/CrisisCleanup-style post-event modules come after the live verified-incident core; rumor-control and accessibility templates must be ready before any FB-sniffing fast lane goes live.

### 7.14 Fourth sniff: PH protocols, assistance pipeline, satellite activation, and island logistics

- **Two-way confirmation (PetaBencana/CogniCity pattern):** Jakarta's system replies to flood-keyword posts inviting the poster to confirm with depth and photo, collates sources in a Risk Evaluation Matrix, and gets BPBD expert review before the public map; usernames are hashed and text is stored only on confirmed reports. GPP fit (refines Sections 7.6/7.10): uncertain fast-lane posts trigger a compliant ask-back ("confirm water depth at [landmark]?") whose answer becomes a depth observation; non-responses stay candidate-only. Standardize depth by body/landmark references (knee/waist/chest, known landmarks) since residents judge flood height reliably even when exact addresses are fuzzy. Crowdsourced reports remain a second opinion beside gauges and official feeds, never the sole dispatch source; train operators on it pre-season and co-own it with the LGU agency, per the PetaBencana sustainability lesson.
- **Operation LISTO / PDRA checklist encoding:** DILG's LISTO manual defines critical actions by alert category (Alpha/Bravo/Charlie) across four timeframes (upon alert, before, during, after), mayoral authority for pre-emptive/mandatory evacuation, pre-disaster risk assessment (PDRA) convened by the LDRRMC, barangay-level Listo si Kap actions, and the family Gabay at Mapa. GPP fit: generate the operator task board from the LISTO checklist with owner and sign-off timestamps, attach the PDRA record to each event, and keep an evacuation decision log (who/when/why) for accountability and after-action review. Encode the national protocol instead of inventing a parallel workflow.
- **Satellite activation route pre-agreement:** Copernicus EMS Rapid Mapping, UNOSAT, and the International Charter deliver flood extent and damage grading within hours-days, but only authorized users can activate them (national focal point / OCD channel — verify the current Philippine request route before relying on it). Pre-register areas of interest now: flood-prone barangays, creek basins, ports, evacuation centers, critical road segments. SAR (radar) extent acts as a QA layer over resident reports, with stated limits: first-image cloud/partial coverage and the need for pre-event imagery. Prerequisites are the current critical-asset inventory (Section 7), base maps, and an agreed output format (GeoJSON/GIS-ready layers plus PDF situation report); exercise the request chain before the season.
- **Assistance pipeline linkage (DSWD):** Listahanan (NHTS-PR) identifies poor/near-poor households and 4Ps beneficiaries for priority targeting; DROMIC publishes situational reports, evacuation-center datasets, and relief stock status; Emergency Cash Transfer activates post-disaster on a calamity declaration plus RDANA needs assessment and functioning markets; families outside the database are profiled via DAFAC-IS. GPP fit: Section 7.13 assessment exports feed agency beneficiary lists, with per-household referral status (endorsed -> validated -> assisted) under strictly restricted access. GPP never determines eligibility and never holds payout data; link agency grievance channels (e-Reklamo pattern) from the resident case view. Vulnerable-household flags (PWD, elderly, solo parents, IP, GIDA) stay restricted and appear publicly only in aggregate.
- **Data-exchange standards for agency merging:** tag assessment/sitrep exports with HXL-style hashtags (#affected, #displaced, sex/age attributes) so LGU/DSWD/OCD/NGO spreadsheets merge without rework, but note OCHA is retiring the central HXL services (January 2026) — adopt the tagging practice, do not depend on hosted proxy/tooling. Pair standards by data type: CAP for alerts (7.11), SensorThings for sensors (7.13), HXL-style tags for tabular sitreps, GeoJSON for map exchange. No bespoke semantics.
- **Island/maritime and road-cut logistics (Puerto Galera reality):** PCG no-sail policies automatically cancel Batangas <-> Puerto Galera/Calapan trips (PPA/PCG advisories), stranding residents and tourists and cutting resupply — ports need status objects (open/no-sail, stranded passenger counts, rebooking guidance) fed by PCG/PPA/LGU advisories, and stranded-traveler shelter/food referral distinct from flood evacuation. Pre-accredit boat operators inside the responder roster (7.13) with vessel capacity/equipment for authorized runs only when PCG allows. Landslide closures on the national road (e.g. San Isidro-Aninuan boundary, Abra de Ilog-Puerto Galera road) are first-class road-status objects with clearing ETAs quoted only from DPWH/LGU sources; keep per-barangay alternate-route and water-transport contingency notes.
- **Upland and IP communities:** upland barangays face flash flood, landslide, and debris flow rather than riverine flooding, and Mangyan (Iraya/Alangan) communities in the highlands need alerts through NCIP-recognized IPMR channels in local-language/voice formats (7.13), with evacuation sites that do not force upland families down into lowland flood zones. Add upland hazard cards (MGB susceptibility plus rainfall thresholds), named community relays in the roster, and cultural-protocol fields in assessment forms (7.13).
- **Post-flood health and water advisories as feed objects:** DOH leptospirosis/diarrhea warnings triggered by floodwater wading, water-district turbidity/boil-water advisories, and health-facility status (open/closed, capacity) should arrive as templated advisory objects with source agency and expiry, distributed via area subscriptions (7.12) to affected barangays; cleanup work orders (7.13) carry PPE/disinfection guidance. Never operator-drafted medical advice beyond agency text.
- **Utilities restoration picture:** power (ORMECO franchise area), water, and telecom outage/restoration layers with source and timestamp badges; ETAs quoted only from the utility; evacuation-center power/water/comms status (7.13) fed from the same objects. Treat zero reports + zero sensor data + tower outage as a comms-loss flag, never as all-clear.
- **Pre-season exercises and after-action objects:** run LISTO-style drills and a simulated surge (synthetic FB flood posts, depth ask-backs, satellite-activation dry run, no-sail scenario) before the season, and file an internal after-action report per event (SLA metrics 7.8, decision-log review, correction log 7.13) that feeds registry/threshold updates and operator training (7.10 spot-checks). Exercises use synthetic data only, never live-system test incidents.
- Priority from this fourth sniff: LISTO checklist + decision log and the depth ask-back interaction are cheap spec wins now; pre-agree the satellite activation route and AOIs before next season; DSWD/DROMIC linkage is MOU-level design after assessment forms exist; the island/maritime status layer is a PPFM-specific differentiator — Puerto Galera is a port town first.

### 7.15 Fifth sniff (deep): anticipatory action, EOC continuity, shelter standards, and long-tail recovery

- **Anticipatory-action trigger board:** Philippine practice now runs forecast-based, pre-agreed triggers in stages (OCHA/CERF readiness window days before landfall, activation ~72 hours out on impact-based forecasts; Philippine Red Cross early-action protocols for shelter kits, livestock evacuation, and early harvest; DSWD/WFP anticipatory cash to 4Ps households before impact; anticipatory action has a national legal basis — verify the current issuance/IRR rather than hard-coding it). GPP fit: versioned trigger definitions per hazard with PAGASA bulletin references, automatic crossing logs, and a readiness checklist (preposition relief 7.14, secure boats 7.14, staff observers/comms checks 7.15 below). GPP tracks readiness and agency-reported assistance receipt only; eligibility and payouts stay with DSWD/agencies (7.14). Every activation gets a trigger audit (false alarm vs missed trigger) feeding threshold review.
- **Human sensor network + CBFEWS maintenance realism:** PAGASA's community-based flood early warning pattern installs rain gauges (often in schools), bridge water-level posts, sirens/warning posts, and barangay orientation under a monitoring/alert/warning ladder — but audit findings show the failure modes: SMS telemetry dies during storms and unmaintained stations rot (hundreds beyond repair in the COA-reported backlog). GPP fit: the sensor registry (7.13) must carry maintenance owner, last-service date, budget/spare-parts source, and comms path per device, with degraded sensors auto-badged and tasked, never silently stale. Add a trained human observer roster (manual gauges, escalation tree, VHF/radio fallback) whose readings enter as QA-flagged datastreams; per-creek decision thresholds (7.11) live in documented CDRRMO/PAGASA SOPs referenced by the system.
- **Barangay action levels (Japan 1-5 lesson):** JMA warnings and municipal evacuation information share one 1-5 scale — vulnerable people move at Level 3, everyone evacuates at Level 4, Level 5 is emergency safety when evacuation may no longer be possible — with the weather authority and the municipality issuing different halves of the message. GPP fit: one resident-facing action card per barangay merging PAGASA warnings, gauge/report status, LISTO stage (7.14), and the LGU evacuation order, each element badged with its issuing authority. GPP displays and merges; the mayor/Punong Barangay orders (7.14). Icon+text+color and local-language/voice formats per 7.13; never color-only, never a GPP-invented order.
- **EOC continuity: shift logs, ICS forms, and PACE communications:** 24/7 operations fail at handover and at comms loss. Make the structured shift-handover log (situation, pending decisions, watch items) a first-class object; keep an incident-objectives board and resource-request/activity logs in ICS-compatible shapes (objectives, resource messages, unit logs) exportable to OCD/PDRRMO reporting. Every EOC position gets a PACE communications plan (Primary, Alternate, Contingency, Emergency — e.g. data/radio net, voice net, satellite kit/amateur-radio emergency service, runner + barangay loudspeaker/bandilyo), exercised in drills (7.14); comms-check results are timestamped, and loss of the primary path raises an operations alert (extends the comms-loss flag in 7.14).
- **Shelter minimum-standards checklist (Sphere/CCCM):** add standards fields to the shelter object (7.13/7.14) — covered living space per person (Sphere warm-climate floor 3.5 m2/person), water quantity (15 L/person/day established minimum practice), latrine ratio (1 per 20 people) with sex-segregated, lockable, lit CRs, PWD access, child-friendly corner, health post, charging, and cultural/prayer space where relevant. Deficits auto-generate work orders (7.13) and water-trucking/sanitation requests; the public badge shows compliant/needs-support without naming-and-shaming, details stay operator-only. Standards must be contextualized: stricter Philippine/DSWD camp-management standards prevail where they exist, per Sphere's own guidance. Schools used as centers carry a conflict object (classes disrupted, reopening condition/date) so education continuity is planned, not discovered.
- **Missing/unaccounted persons and family reunification (restricted):** a case board for unaccounted-person reports (last known place/time, reporter relationship, evac-center registration matching) with referral to Philippine Red Cross Restoring Family Links and PNP/PCG search coordination; closure states (located safe, located in a center — family notified privately, referred). Public surface shows only the hotline and aggregate counts — no names or locations — under strict role access and full audit. Fatality figures come only from official channels (OCD/PNP), never crowdsourced counts.
- **Mutual aid, typed resources, and private-sector MOUs:** type-screen the roster (7.13) into ICS-style resource types (rescue-boat classes, water tanker, medical team, chainsaw crew, generator capacity, truck capacity) with owning LGU/agency/private entity. Formalize the request path barangay -> MDRRMO -> PDRRMO -> OCD regional (MIMAROPA) with approval, staging-area objects, and demobilization logs. Pre-register private MOUs as typed resources with activation contacts and expiry review in exercises: hotels/resorts as surge shelter (7.14), fuel stations for priority allocation, hardware/lumber suppliers, banks and cash agents (see next bullet). All requests timestamped and auditable (deepens the WebEOC gap in 7.8).
- **Cash/services continuity layer:** post-event "what is functioning" objects residents actually need: markets open, ATM/bank and GCash/Maya cash-out agent availability, fuel stock/queues, pharmacy open, water-refilling stations, port operations (7.14). This feeds DSWD Emergency Cash Transfer market-readiness logic (7.14) and avoids sending people across town for services that are down. Operator-stamped with expiry badges; crowdsourced hints enter only as tiered candidates (7.6).
- **Advisory authenticity and impersonation defense:** maintain a canonical channel registry (official CDRRMO/LGU/PAGASA/PDRRMO accounts and radio partners) shown in-app and printed on templates; every advisory carries incident ID, issuing office, timestamp, and a verification shortcode/URL so residents can confirm a screenshot is real. Fake suspension/evacuation-order posts enter the rumor desk (7.13) with a takedown runbook (platform reporting plus referral to national cybercrime channels — define exact channels in SOP) and a pre-drafted "fake advisory alert" template. Republication of evacuation orders requires a logged duty-officer confirmation.
- **Long-tail recovery monitoring and PDNA-ready exports:** most platforms vanish after response week. Add 30/90/180-day recovery objects per barangay (households returned home, water/power restoration timelines, classes resumed, debris cleared, livelihoods restarted) and classify damage/loss PDNA-style (social, infrastructure, productive sectors) from the 7.13 assessments so national post-disaster needs assessment teams can consume GPP exports instead of re-surveying. Publish a recovery-progress page that persists after the event; validated economic-loss figures only, with sector attribution. Lessons feed after-action reviews (7.14) and trigger-threshold tuning (this section).
- **Retention classes and equity audit (governance deepening):** define the retention schedule in spec before any activation — public advisories and anonymized aggregates archived permanently; reporter personal/contact data on short retention with the purge workflow (execution remains a gated, parked item per HANDOFF — spec only); photos tied to case retention; access/audit logs long-retained. Run a privacy impact assessment per sensitive module (fast lane 7.10, AI geolocation 7.9, missing-persons board above). Review an equity metric per event — reports, sensors, and alerts received vs hazard exposure by barangay — to hunt for invisible upland/low-connectivity communities (7.14): silence is investigated, never assumed safe.
- Priority from this fifth (deep) sniff: cheap now — action-level card spec, trigger-board logging, structured shift handover, retention classes. Pre-season — CBFEWS observer SOP + PACE comms test, shelter-standards checklist adopted with DSWD camp-management standards, mutual-aid resource typing under MOU. Long-tail recovery objects and PDNA exports only after the assessment pipeline (7.13) proves itself on a real event.

### 7.16 Sixth sniff (deep): livelihoods, debris, education continuity, household readiness, and AI assurance

- **Livelihoods damage categories + insurance-ready evidence (RSBSA/PCIC):** the DA Registry System for Basic Sectors in Agriculture (RSBSA) is the master list of farmers/fisherfolk; PCIC premium-free insurance for registrants still requires per-season enrolment (registration is not coverage), and Notice-of-Loss deadlines are short and commodity-specific (fisheries shortest, rice/corn longest — encode the current DA/PCIC deadline table as versioned reference data, never hard-code stale values). GPP fit: livelihood modules in assessment forms (7.13) — crops (commodity, area, growth stage, % damage), livestock (species, heads lost/injured), fisheries (boats, engines, gear, ponds/cages), farm equipment — with timestamped photo-evidence prompts sized for adjusters, MAO referral objects, and household deadline reminders sourced from official DA/PCIC advisories. Consent-based export to MAO/PCIC only; GPP never underwrites, adjusts, or promises payouts. Pre-season RSBSA/PCIC enrolment drives ride the household module below.
- **Pre-identified debris staging sites + segregation:** FEMA/EPA practice is to pre-identify temporary debris management sites before the disaster — public land preferred, avoiding floodplains, wetlands, water sources, schools/hospitals and residential disruption, with baseline photos, truck ingress/egress, and stream segregation (vegetative, construction/demolition, white goods, household hazardous waste). GPP fit: debris-site objects registered pre-season with LGU/MENRO operator, accepted streams, capacity, access constraints, and permit status; post-event open/closed + fill status; haul routes avoiding evacuation routes (7.13) and closed roads (7.14); household segregation and cleanup-safety guidance (gloves, wound/tetanus care via the health desk in 7.14) inside work orders (7.13); anti-dumping/anti-burning rules with a reporting path. Site closure/restoration logged as recovery objects (7.15).
- **Infrastructure rapid-inspection objects:** bridges, culverts, low-water crossings, water systems, and school buildings get engineer assessment states (pass / restrict load / closed) with inspector identity, timestamp, and re-inspection triggers after further heavy rain. Municipal/provincial engineering sign-off is the authority; road status (7.14) displays it and routing (7.13) reroutes accordingly. Temporary structures (bailey bridges, pontoon crossings) are typed resources (7.15) with install/removal dates. No operator-invented "passable" — unknown stays unknown.
- **Education continuity + suspension-rule display (DepEd):** the current framework tiers class suspensions — automatic (by PAGASA signal/rainfall/storm-surge thresholds), localized (mayor/LCE), and granular (school head on a documented site risk assessment) — with earlier announcement deadlines and resumption only after safety assessment; the rules changed between the 2024 order and the 2026 joint circular, so encode the rule table as versioned reference data with source issuance and effective date, never hard-code thresholds into logic or UI copy. GPP fit: per-school/per-area education-status objects showing basis (warning reference / LCE declaration / head's assessment) and issuing authority, suspension/resumption timestamps, learning-continuity mode (modular/distance), and school-as-evac-center reopening readiness linking the 7.15 shelter-conflict object and the inspection objects above. GPP never declares suspensions — it displays the applicable rule and the authoritative decision.
- **Household preparedness module (resident self-serve):** go-bag/72-hour checklist aligned to Gabay at Mapa (7.14), family evacuation plan (destination and a route avoiding flood choke points, 7.13), emergency contacts and buddy, pets/livestock plan, and a document pouch list (IDs/certificates — see referrals below). Add a voluntary opt-in evacuation-assistance registry tier (needs a vehicle or physical assistance to evacuate, powered medical equipment) under restricted access and short retention per 7.15 classes; pre-season drill reminders with private completion tracking (no public shaming or leaderboards). Household data never appears at identifiable level on the public map (7.9 privacy rules).
- **Convergence and donations management:** a curated public needs-list object (specific item, quantity, drop-site, hours, fulfilled status) run by the operator with DSWD/MSWD to stop unsolicited-goods floods (bags of old clothes) at evacuation centers; donation drop-off physically separate from shelters; spontaneous-volunteer check-in desk — register, safety brief, task via roster/work orders (7.13), check-out and hours logged for liability trace; corporate in-kind offers triaged against the needs list; cash-first messaging consistent with ECT logic (7.14).
- **Legal identity and documents-replacement referrals:** lost birth/marriage certificates, IDs, and land/fishery documents block assistance (7.14) and insurance (this section) alike. Assessment forms (7.13) flag documents lost; referral objects route households to LGU civil registrar / PSA mobile registration and DSWD case teams, with priority handling for pregnant/newborn/unaccompanied minors (7.15) and fisherfolk boat-registration replacements through the proper issuers (verify current issuances). Status tracked privately per household (requested/issued); only aggregates public.
- **Psychosocial and protection desk inside centers (deepens the 7.15 shelter checklist):** psychological first aid by trained BHW/DSWD psychosocial teams with a licensed-clinician referral path — operators never counsel beyond PFA scope; child-friendly spaces and learning/play routines; discreet GBV and women-and-children protection referral (MSWDO/WCPU contacts posted safely, never survivor lists); unaccompanied/separated children pass to MSWD custody immediately, linked to the 7.15 reunification board; elder/PWD assistance corners and generator allocation for medical devices (utilities layer, 7.14). Case-level data restricted; the public surface shows service availability only.
- **AI evaluation harness and model governance (extends 7.9/7.10 and the human-publishes rule):** public crisis benchmarks exist for extraction/classification (CrisisLex informative + humanitarian categories; CrisisMMD multimodal text+image with damage severity) but are English-language, global, and dated — GPP needs local golden sets built from (a) synthetic exercise streams (7.14) and (b) anonymized replay of past real events under legal/privacy review. Per-module acceptance metrics gate any automation: geolocation error distribution and uncertainty-radius calibration (7.9), dedupe false-merge rate (7.6), fast-lane precision/false-pop rate (7.10), extraction accuracy by language (Filipino plus Cuyonon/Hiligaynon variants, landmark nicknames and abbreviations per barangay). Model registry: version, data sources, change log, rollback target, human-override capture; drift/quality alerts to admins; go/no-go thresholds signed off with ops + privacy review (7.15 DPIA) before enabling.
- **Seasonal readiness calendar (ties the 7.14 LISTO board to year-round operations):** a pre-season campaign scheduler for habagat/typhoon season — gauge servicing (7.15), observer refreshers (7.15), RSBSA/PCIC enrolment drives (this section), school drills and household-module prompts (above), debris-site registration/permits (above), PACE comms tests (7.15), satellite AOI refresh (7.14) — each task owned and signed off like the LISTO board, readiness shown to leadership as percent-complete by workstream, tasks tagged as preparedness spending for LDRRMF visibility (preparedness vs response). Off-season is the maintenance and escalation window, not dormancy.
- Priority from this sixth (deep) sniff: cheap now — livelihood modules + PCIC deadline reference data, debris-site registry spec, education rule-table versioning, household-module spec (privacy review required for the opt-in registry). Pre-season — RSBSA/PCIC enrolment drives, debris-site permits, AI golden-set build-out and metric baselines before any fast-lane automation (7.10). Legal-documents desk and psychosocial-desk designs get built with MSWDO/DSWD partners before the next activation.
