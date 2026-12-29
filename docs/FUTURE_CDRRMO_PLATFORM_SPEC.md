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
