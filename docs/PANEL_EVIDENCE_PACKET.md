# PPFM Panel Evidence Prep Packet — 2026-12-28

Prepared: 2026-12-28 · Project: Puerto Princesa Flood Map (`lhpshpcdoxcaxpmanosr`)
Hosted origin: https://flood-map-capstone.pages.dev

This packet covers the four manual "yellow" items that automated tests cannot close:
**A.** Accessibility manual checks · **B.** Hosted acceptance evidence · **C.** Filipino native-speaker review · **D.** Boundary data owner/schedule one-pager.

## How to use this packet

1. Copy this file for each testing round (keep the master blank). Fill one row per check actually performed — blank rows are not passes.
2. Record the exact environment for every row: date, tester, device + OS, browser, assistive technology (or "keyboard only"), and network (online/offline).
3. Save screenshots/recordings with the filenames you write in the Evidence column. Keep evidence **privacy-safe**: never include exact resident coordinates, raw private notes, private photo originals, passwords, tokens, or MFA codes in evidence files shared outside the project team.
4. Test data cleanup: reject test submissions in admin with reason `test submission` after evidencing them. Do **not** run any retention purge from this packet — HST-06d is preview/counts only unless separately approved.
5. Do not change hosted Supabase Auth settings from this packet. The FREE-plan exception (HST-06c) is already logged; see `docs/TEST_CASES.md`.
6. Return the completed packet to the project owner (Francis Tarectican) and keep a copy with the Drive handoff.

Testers / environment header (fill once per round):

| Field | Value |
| --- | --- |
| Round date(s) | |
| Lead tester name | |
| Device(s) + OS | |
| Browser(s) + version | |
| Assistive tech (screen reader / magnification / voice) | |
| Network conditions tested | |
| Hosted origin tested | https://flood-map-capstone.pages.dev |

---

## A. Accessibility manual evidence log (WCAG 2.1 AA)

Source: `docs/ACCESSIBILITY_CHECKLIST.md` — 26 criteria are "Manual pending" (automated Axe/unit coverage exists for other criteria; manual pending is **not** a pass). Fill Date, Tester/Environment, Result and Evidence for each row you actually test. For failures, write the smallest reproducible steps + affected screen/control in Notes.

| # | Criterion | What to do | Date | Tester · Device/Browser · AT | Result (Pass/Fail/N.A.) | Evidence file | Notes / defect |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | 1.1.1 Non-text Content | Screen-reader test of report list text alternative; review map controls and marker names | | | | | |
| A2 | 1.3.2 Meaningful Sequence | Check reading order: map, report steps, admin dialogs, mobile sheet (AT) | | | | | |
| A3 | 1.3.3 Sensory Characteristics | Confirm instructions never rely on shape/color/position/sound alone | | | | | |
| A4 | 1.3.4 Orientation | Test portrait + landscape on real phone and tablet | | | | | |
| A5 | 1.3.5 Identify Input Purpose | Review autofill + accessible names on contact and admin sign-in fields | | | | | |
| A6 | 1.4.1 Use of Color | Review charts/map with color-vision simulation; status/depth must include text | | | | | |
| A7 | 1.4.4 Resize Text | Browser text enlargement to 200% — no loss/overlap | | | | | |
| A8 | 1.4.11 Non-text Contrast | Inspect map controls, selected markers, third-party map UI manually | | | | | |
| A9 | 1.4.12 Text Spacing | Apply WCAG text-spacing overrides in a real browser; check clipping | | | | | |
| A10 | 1.4.13 Content on Hover or Focus | Review marker titles, tooltips, hover/focus content | | | | | |
| A11 | 2.1.2 No Keyboard Trap | Full manual keyboard traversal incl. dialogs and third-party challenge | | | | | |
| A12 | 2.2.1 Timing Adjustable | Judge whether 5-second dismissible toasts give enough reading time | | | | | |
| A13 | 2.2.2 Pause, Stop, Hide | Verify shimmer/marker/boundary motion controls suffice; reduced motion | | | | | |
| A14 | 2.4.1 Bypass Blocks | Assess keyboard travel through shared header + direct-map route; **decide** if a non-visible bypass is required before launch | | | | | |
| A15 | 2.4.3 Focus Order | End-to-end manual focus review of every view (public, intro, reviewer) | | | | | |
| A16 | 2.4.4 Link Purpose (In Context) | Confirm each link's purpose is clear from surrounding text | | | | | |
| A17 | 2.4.5 Multiple Ways | Confirm full site has multiple routes to pages/content | | | | | |
| A18 | 2.4.6 Headings and Labels | Verify one-page heading hierarchy by sight + screen reader | | | | | |
| A19 | 2.4.7 Focus Visible | Keyboard-only visual review of every public/intro/reviewer control | | | | | |
| A20 | 2.5.1 Pointer Gestures | Test touch gestures on devices; confirm alternatives for location/zoom | | | | | |
| A21 | 2.5.2 Pointer Cancellation | Verify touch/mouse cancellation behavior on devices | | | | | |
| A22 | 3.1.2 Language of Parts | Review mixed-language advisories/report content with AT; add lang annotations if needed | | | | | |
| A23 | 3.2.1 On Focus | Confirm focusing any control never unexpectedly changes context | | | | | |
| A24 | 3.2.2 On Input | Confirm inputs (except in-place filters) never trigger context change | | | | | |
| A25 | 3.2.3 Consistent Navigation | Verify shared public navigation consistency in responsive layout | | | | | |
| A26 | 3.2.4 Consistent Identification | Review repeated controls (Submit, Back, Retry, Dismiss) across contexts | | | | | |

Not-tested baseline from checklist (close these explicitly): no physical iOS/Android device tested yet; no real screen-reader pairing (VoiceOver/TalkBack/NVDA/JAWS) tested; no complete human keyboard audit; orientation page still needs screen-reader review (and is English-only until Filipino review in Section C is done).

---

## B. Hosted acceptance evidence log (HST cases)

Source: `docs/TEST_CASES.md` (Hosted production acceptance). Rows marked "already evidenced" were verified 2026-12-28 per the Drive handoff — attach/reuse that evidence or re-run for a fresh dated exhibit if the panel requires it. Prefer staging for destructive/repeat checks; clean up test reports afterward (`test submission`).

| HST ID | Check | Pre-filled status (2026-12-28) | Date · Tester · Env (prod/staging) | Result | Evidence file | Cleanup done? |
| --- | --- | --- | --- | --- | --- | --- |
| HST-01 | City boundary exists; outside-city point rejected by `insert_resident_report` | | | | | n/a |
| HST-02 | Root/`/map`/legacy/orientation routes + header artwork/CSP | | | | | n/a |
| HST-03 | Fresh Turnstile token from Pages origin → one pending row | | | | | |
| HST-04 | Optional photo stored as one sanitized private JPEG, metadata stripped | Masikap loop done 2026-12-28 (107,119 B JPEG) | | | | |
| HST-05 | Identical request-ID retry is idempotent (no duplicate row/object) | | | | | |
| HST-06 | Reviewer publish choices: approximate-or-withhold location, note choices, photo choice | Done 2026-12-28 (Masikap); cleanup done same day (photo withheld, counts 26/26/0) | | | | Yes — 2026-12-28 |
| HST-06a | Anon + non-allowlisted select of private columns → column-permission error | Anon simulation done 2026-12-28 (public-safe only) | | | | n/a |
| HST-06b | Pre-phase-two releases start withheld; no bulk copy to public fields | | | | | |
| HST-06c | Hosted Auth read-back (FREE-plan exception) | **Verified 2026-12-28:** signup disabled, min length 12, TOTP on, password-changed mail on, rotation on, JWT 3600; HIBP + session timeouts Pro-gated on FREE (`false`/`0`/`0`) — see PR #64 docs | 2026-12-28 | Exception recorded | Drive handoff + PR #64 | n/a |
| HST-06d | Retention preview = counts/paths only; **no purge without separate approval** | Policy + preview SQL exist; activation still open (backlog) | | | | Never purge from this packet |
| HST-06e | `publication-audit.sql` idempotent; audit fields populate | Migration applied 2026-12-28; simulation proved fields populate | 2026-12-28 | Pass (simulation) | Drive handoff | Rolled back, no test data |
| HST-06f | Reviewer delete from verified-report detail: type `DELETE` + reason, confirm (staging) | Not yet evidenced in this packet — run in staging only; expect private Storage photo removed first, then row + cascades gone; a failed Storage step leaves the row intact; no resident fields in the deletion log | | | | Staging only |
| HST-06g | Reviewer photo via `admin-photo` only; no-token / non-allowlisted / mismatched path = no image | **Verified live 2026-12-28** (PR #62 deployed, Pages 05:41 UTC) | 2026-12-28 | Pass | Drive handoff | n/a |
| HST-07 | Non-allowlisted Auth user denied review/advisories/private media | | | | | n/a |
| HST-08 | Rate limit: same IP → `429` + `Retry-After`; distinct egress independent | | | | | |
| HST-09 | Realtime reviewer notification; alert webhook only if configured/approved | Webhook only if `admin-alert` deployed + secrets set; otherwise report unavailable explicitly | | | | n/a |
| HST-10 | Android/Windows wrappers launch maintained/deployed routes, PPFM artwork | Canonical APK + GitHub Release exe published 2026-12-28 | | | | n/a |

---

## C. Filipino native-speaker review

Requirement (repo docs): *"Filipino interface text is a draft and needs native-speaker review before public launch."* — `docs/USER_MANUAL.md` (exact quote); `docs/UI_NOTES.md` states "Filipino strings require native-speaker review before a public launch"; the `js/i18n.js` header says the copy "needs review by a native speaker."

### Reviewer instructions
1. Open https://flood-map-capstone.pages.dev and switch the language toggle to **Filipino** on every screen: intro/walkthrough, map, report form (all 3 steps incl. errors), statistics, advisories, emergency panel, and reviewer sign-in prompts (use your own reviewer account only — never share credentials in this packet).
2. Judge: correct grammar/word choice, natural phrasing for Puerto Princesa users (note dialect considerations, e.g. Cuyonon/Tagalog usage if relevant), consistent formal/informal tone, and emergency clarity (**911** instructions must be unmistakable).
3. Check placeholders survive naturally (`{count}`, `{date}` etc.) and numbers/units read correctly.
4. The Appendix lists **all 448 English → current Filipino pairs** generated directly from `js/i18n.js`. Spot-check every screen live, then use the Appendix to mark each string `OK` or write a correction. Log only disagreements in the correction log below — but tick the Appendix verdict column so coverage is auditable.
5. **Context watch items (judge live on screen, not from the Appendix alone):** the `Main` pair (navigation aria-label context), the fragment pair whose English is `Reports in this view list`, the pair whose English source ends with `( ` (split-string artifact — check the assembled sentence on screen), and the `n/a` pair. Locate them by their English text in the current Appendix — row numbers may shift when the Appendix is regenerated.

### Correction log (disagreements only)

| # | Screen / where seen | English (current) | Current Filipino (draft) | Suggested correction | Why (grammar / clarity / tone) |
| --- | --- | --- | --- | --- | --- |
| C1 | | | | | |
| C2 | | | | | |
| C3 | | | | | |
| C4 | | | | | |
| C5 | | | | | |

Reviewer sign-off: Name ______________________ · Native language/dialect ______________________ · Date __________ · **Approved for public launch? YES / NO** (circle one)

---

## D. Boundary data owner & update schedule (one-pager draft for CDRRMO/LGU sign-off)

**Dataset in use (from `data/BOUNDARIES.md`):** Puerto Princesa subset of *Philippines – Subnational Administrative Boundaries*, Common Operational Dataset (COD-AB) **v03**, produced by NAMRIA + PSA, published by OCHA Philippines / HDX under CC BY 3.0. Source features valid **13 Feb 2025**; retrieved **7 Dec 2026** (upstream CRC-32 checksums matched). Scope: city `PH1705316` + **66 barangays**, names/codes matched to the PSA roster (city code `1731500000`, correspondence `175316000`, CC BY 4.0). Files: `data/puerto-princesa-barangays.geojson`, `supabase/city-boundary.sql` (private PostGIS polygons; DB rejects points outside city / mismatched barangay).

**To be completed with the data owner (this is the gap the panel will probe):**

| Item | Entry |
| --- | --- |
| Data owner (office + named person) | |
| Project custodian (team member who monitors updates) | |
| Review cadence (proposed default: check PSA roster + HDX COD-AB at least yearly, and immediately on any LGU boundary advisory) | |
| Trigger events for an out-of-cycle update | New/renamed barangay · boundary revision · PSA roster republication · LGU-supplied revised boundaries |
| Change procedure (already in repo) | Update browser GeoJSON **and** SQL **and** attribution (CC BY 3.0 OCHA/HDX + CC BY 4.0 PSA) together; re-test inside/outside-city + barangay-mismatch points; record new version/date in `data/BOUNDARIES.md` |
| Approval of this cadence | Name/signature/date: ______________________ |

Limitation acknowledged: COD-AB is indicative humanitarian mapping, not survey-grade — coastlines/limits/borders can differ from adjudicated boundaries; pins in gaps/overlaps need manual resident selection, and the city polygon can reject coastal points outside mapped land.

---

## Overall packet sign-off

| Role | Name | Signature | Date |
| --- | --- | --- | --- |
| Prepared by | (agent-assisted draft, 2026-12-28) | | 2026-12-28 |
| Project owner received | Francis Tarectican | | |
| Accessibility tester | | | |
| Filipino reviewer | | | |
| Boundary owner (CDRRMO/LGU) | | | |

Next step after completion: update `docs/ACCESSIBILITY_CHECKLIST.md` statuses from this packet's evidence, apply reviewer-approved Filipino corrections to `js/i18n.js`, and record the boundary owner/cadence in `data/BOUNDARIES.md` — each as its own reviewed change, not by editing this packet alone.

---

## Appendix C — All Filipino pairs from `js/i18n.js` (regenerated from current FILIPINO export, 448 pairs)

Source of truth in repo: `export const FILIPINO` in `js/i18n.js` (file header: "Filipino copy is a draft and needs review by a native speaker."). This appendix supersedes an earlier 428-pair generation; regenerate it whenever `js/i18n.js` changes before panel day. Reviewer: mark Verdict `OK` or write the correction in that column; copy disagreements into the Section C correction log.

| # | English (source) | Current Filipino (draft) | Verdict / correction |
| --- | --- | --- | --- |
| 1 | Export CSV | I-export ang CSV |  |
| 2 | Apply | Ilapat |  |
| 3 | From | Mula |  |
| 4 | To | Hanggang |  |
| 5 | More filters | Iba pang filter |  |
| 6 | Reviewers only. MFA required. | Para sa mga tagasuri lamang. Kailangan ang MFA. |  |
| 7 | Rain 24h (estimate) | Ulan 24h (tantiya) |  |
| 8 | Community flood reports | Mga ulat ng baha sa komunidad |  |
| 9 | Puerto Princesa · Palawan | Puerto Princesa · Palawan |  |
| 10 | How it works | Paano ito gumagana |  |
| 11 | Community flood reporting system. Not an emergency dispatch or official warning channel. | Sistema ng pag-uulat ng baha mula sa komunidad. Hindi ito serbisyong pang-emergency dispatch o opisyal na babala. |  |
| 12 | Main | Pangunahing nabigasyon |  |
| 13 | Map | Mapa |  |
| 14 | Report flood | Mag-ulat ng baha |  |
| 15 | Statistics | Mga istatistika |  |
| 16 | Advisories | Mga abiso |  |
| 17 | CDRRMO admin | Admin ng CDRRMO |  |
| 18 | Emergency information | Impormasyong pang-emergency |  |
| 19 | Dismiss emergency information | Isara ang impormasyong pang-emergency |  |
| 20 | Dismiss | Isara |  |
| 21 | Reports and advisories come from the live CDRRMO service, not this device. | Ang mga ulat at abiso ay nagmumula sa live na serbisyo ng CDRRMO, hindi sa device na ito. |  |
| 22 | You are offline. Reports already loaded stay on the map. New reports cannot be submitted until you reconnect. | Wala kang koneksyon sa internet. Nananatili sa mapa ang mga ulat na na-load na. Hindi ka makapagsumite ng bagong ulat hanggang makakonekta ka muli. |  |
| 23 | Map data is available. | Handa na ang datos ng mapa. |  |
| 24 | Map data served by the shared service cache, updated {date}. | Inihatid ng cache ng pinagsasaluhang serbisyo ang datos ng mapa; na-update noong {date}. |  |
| 25 | Map data fetched at {date}. | Nakuha ang datos ng mapa noong {date}. |  |
| 26 | Reports in this map area are available. | Handa na ang mga ulat sa bahaging ito ng mapa. |  |
| 27 | Reports in this map area served by the shared service cache, updated {date}. | Inihatid ng cache ng pinagsasaluhang serbisyo ang mga ulat sa bahaging ito ng mapa; na-update noong {date}. |  |
| 28 | Reports in this map area fetched at {date}. | Nakuha ang mga ulat sa bahaging ito ng mapa noong {date}. |  |
| 29 | Updating reports in this map area… | Ina-update ang mga ulat sa bahaging ito ng mapa… |  |
| 30 | Reports in this map area could not be updated. Showing the previous map data. | Hindi ma-update ang mga ulat sa bahaging ito ng mapa. Ipinapakita ang nakaraang datos ng mapa. |  |
| 31 | Loading latest map data… | Nilo-load ang pinakabagong datos ng mapa… |  |
| 32 | Emergency safety | Pangkaligtasang pang-emergency |  |
| 33 | For immediate danger, call 911 | Para sa agarang panganib, tumawag sa 911 |  |
| 34 | This reporting system does not dispatch responders or replace official warnings. If flooding threatens life or safety, call the nationwide emergency hotline first. | Ang sistemang ito ng pag-uulat ay hindi nagpapadala ng mga reresponde at hindi kapalit ng mga opisyal na babala. Kung may panganib sa buhay o kaligtasan dahil sa baha, tumawag muna sa pambansang emergency hotline. |  |
| 35 | Call 911 | Tumawag sa 911 |  |
| 36 | Official PAGASA flood guidance | Opisyal na gabay ng PAGASA tungkol sa baha |  |
| 37 | Enable JavaScript to use the flood map. | Paganahin ang JavaScript upang magamit ang mapa ng baha. |  |
| 38 | Verified flood reports | Mga beripikadong ulat ng baha |  |
| 39 | Verified resident flood observations and recurring flood-prone areas across Puerto Princesa City. | Mga beripikadong obserbasyon ng baha mula sa mga residente at mga lugar na madalas bahain sa Puerto Princesa City. |  |
| 40 | Current advisory | Kasalukuyang abiso |  |
| 41 | Current advisory could not be loaded. | Hindi ma-load ang kasalukuyang abiso. |  |
| 42 | Open advisories | Buksan ang mga abiso |  |
| 43 | View all advisories | Tingnan ang lahat ng abiso |  |
| 44 | Rainfall in the past 24 hours | Pag-ulan sa nakalipas na 24 oras |  |
| 45 | Loading estimate | Nilo-load ang pagtataya |  |
| 46 | 24-hour Open-Meteo weather model estimate for central Puerto Princesa. | Tantiya ng modelo ng panahon mula sa Open-Meteo sa nakalipas na 24 oras para sa gitnang Puerto Princesa. |  |
| 47 | Model estimate—not a rain gauge or an official warning. | Tantiya ito ng modelo—hindi rain gauge o opisyal na babala. |  |
| 48 | Retry estimate | Subukang muli ang pagtataya |  |
| 49 | Verified reports could not be loaded. | Hindi ma-load ang mga beripikadong ulat. |  |
| 50 | Retry map | Subukang muli ang mapa |  |
| 51 | Map tools | Mga tool sa mapa |  |
| 52 | My location | Aking lokasyon |  |
| 53 | Barangay boundaries | Mga hangganan ng barangay |  |
| 54 | Legend | Legend |  |
| 55 | Period | Panahon |  |
| 56 | Today | Ngayong araw |  |
| 57 | Last 7 days | Nakaraang 7 araw |  |
| 58 | Last 30 days | Nakaraang 30 araw |  |
| 59 | All time | Lahat ng panahon |  |
| 60 | Barangay | Barangay |  |
| 61 | All barangays | Lahat ng barangay |  |
| 62 | Depth | Lalim |  |
| 63 | All depths | Lahat ng lalim |  |
| 64 | Ankle | Bukong-bukong |  |
| 65 | Knee | Tuhod |  |
| 66 | Waist | Baywang |  |
| 67 | Chest or higher | Dibdib o mas mataas |  |
| 68 | Map of verified flood reports | Mapa ng mga beripikadong ulat ng baha |  |
| 69 | Report a flood | Mag-ulat ng baha |  |
| 70 | Map legend | Legend ng mapa |  |
| 71 | Filters | Mga filter |  |
| 72 | Numbered circles group nearby reports | Pinagsasama ng mga numeradong bilog ang magkakalapit na ulat |  |
| 73 | Verified reports | Mga beripikadong ulat |  |
| 74 | Barangays affected | Mga apektadong barangay |  |
| 75 | Most reported barangay | Barangay na may pinakamaraming ulat |  |
| 76 | Report list height | Taas ng listahan ng ulat |  |
| 77 | Show a peek of the report list | Ipakita ang silip sa listahan ng ulat |  |
| 78 | Show half-height report list | Ipakita ang kalahati ng taas ng listahan ng ulat |  |
| 79 | Show full-height report list | Ipakita ang buong taas ng listahan ng ulat |  |
| 80 | Peek | Silip |  |
| 81 | Half | Kalahati |  |
| 82 | Full | Buong taas |  |
| 83 | Reports in this view | Mga ulat sa tanawing ito |  |
| 84 | Loading reports | Nilo-load ang mga ulat |  |
| 85 | No verified flood reports match these filters. | Walang beripikadong ulat ng baha na tumutugma sa mga filter na ito. |  |
| 86 | No verified flood reports in this map area yet. | Wala pang beripikadong ulat ng baha sa bahaging ito ng mapa. |  |
| 87 | Clear filters | I-clear ang mga filter |  |
| 88 | Reports could not be loaded. Retry the map. | Hindi ma-load ang mga ulat. Subukang muli ang mapa. |  |
| 89 | Showing the 50 most recent reports. Narrow the period, barangay, or depth filters above to inspect other entries. | Ipinapakita ang 50 pinakabagong ulat. Higpitan ang panahon, barangay, o lalim sa itaas upang makakita ng iba. |  |
| 90 | Share where flooding is happening and how deep the water is. CDRRMO reviewers check every report before choosing whether an approximate location appears on the public map. | Ibahagi kung saan may baha at gaano ito kalalim. Sinusuri ng mga tagasuri ng CDRRMO ang bawat ulat bago piliin kung lalabas ang tinatayang lokasyon sa pampublikong mapa. |  |
| 91 | Report steps | Mga hakbang sa pag-uulat |  |
| 92 | Location | Lokasyon |  |
| 93 | Details | Mga detalye |  |
| 94 | Review and send | Suriin at ipadala |  |
| 95 | 1. Choose the flood location | 1. Piliin ang lokasyon ng baha |  |
| 96 | Tap anywhere on the map to drop a pin, use your device location, or enter coordinates below. | Pindutin ang anumang bahagi ng mapa upang maglagay ng pin, gamitin ang lokasyon ng device mo, o ilagay ang mga coordinate sa ibaba. |  |
| 97 | Choose flood location | Piliin ang lokasyon ng baha |  |
| 98 | Use my location | Gamitin ang lokasyon ko |  |
| 99 | Use map center | Gamitin ang gitna ng mapa |  |
| 100 | Enter coordinates manually | Mano-manong ilagay ang mga coordinate |  |
| 101 | Latitude | Latitud |  |
| 102 | Longitude | Longhitud |  |
| 103 | Next: Details | Susunod: Mga detalye |  |
| 104 | How verification works | Paano isinasagawa ang beripikasyon |  |
| 105 | Reports are checked before appearing on the public map. Reviewers can reject reports that are outside Puerto Princesa City, duplicates, incomplete, or not about flooding. For verified reports, they choose whether to publish an approximate map location or withhold it. | Sinusuri ang mga ulat bago lumabas sa pampublikong mapa. Maaaring tanggihan ng mga tagasuri ang mga ulat na nasa labas ng Puerto Princesa City, doble, kulang ang detalye, o hindi tungkol sa baha. Para sa beripikadong ulat, pinipili nila kung ilalathala ang tinatayang lokasyon sa mapa o itatago ito. |  |
| 106 | Help reviewers by placing an accurate pin, choosing the closest depth you can safely observe, and adding a landmark or road condition when it is safe to do so. | Tulungan ang mga tagasuri sa pamamagitan ng tumpak na pin, pagpili ng pinakamalapit na lalim na ligtas mong nakikita, at pagdaragdag ng palatandaan o kondisyon ng kalsada kung ligtas itong gawin. |  |
| 107 | Submission is not an emergency dispatch request and does not promise a verification time. | Ang pagpapasa ay hindi hiling para sa emergency dispatch at walang ipinapangakong oras ng beripikasyon. |  |
| 108 | 2. Add flood details | 2. Idagdag ang mga detalye ng baha |  |
| 109 | Start typing, then choose the matching barangay from the city boundary list. | Mag-type, pagkatapos ay piliin ang katugmang barangay mula sa listahan ng hangganan ng lungsod. |  |
| 110 | Do not enter or wade through floodwater to measure it. Select the closest depth you can safely observe; the illustrated bands are adult body references only. | Huwag pumasok o lumusong sa tubig-baha para sukatin ito. Piliin ang pinakamalapit na lalim na ligtas mong nakikita; gabay lamang ang mga ilustradong antas batay sa katawan ng nasa hustong gulang. |  |
| 111 | Photo (optional) | Larawan (opsyonal) |  |
| 112 | Only take a photo from a safe place. JPEG, PNG, or WebP up to 12 MB and 16 megapixels. Resized in your browser to a stripped JPEG under 500 KB—avoid capturing faces or plates. | Kumuha lamang ng larawan mula sa ligtas na lugar. JPEG, PNG, o WebP na hanggang 12 MB at 16 megapixel. Pinapaliit ito ng browser sa JPEG na mas mababa sa 500 KB at inaalis ang metadata—iwasang makuhanan ang mga mukha o plaka. |  |
| 113 | Choose a photo no larger than 16 megapixels. | Pumili ng larawang hindi lalampas sa 16 megapixel. |  |
| 114 | Report details changed while the photo was processing. Review and submit again. | Nagbago ang detalye ng ulat habang pinoproseso ang larawan. Suriin at isumite itong muli. |  |
| 115 | Notes (optional) | Mga tala (opsyonal) |  |
| 116 | Mention landmarks, road passability, or drainage. Omit names, phone numbers, or house numbers. | Banggitin ang mga palatandaan, kung madaraanan ang kalsada, o daloy ng kanal. Huwag magsama ng pangalan, numero ng telepono, o numero ng bahay. |  |
| 117 | Unfinished report | Hindi pa tapos na ulat |  |
| 118 | Your unfinished report is kept only in this browser tab until you submit or clear it. | Ang hindi pa tapos na ulat ay pinananatili lamang sa tab ng browser na ito hanggang ipadala o i-clear mo ito. |  |
| 119 | Your unfinished report was restored for this browser tab. Location, barangay, depth, notes, and the current step are kept only until this tab session ends. | Naibalik ang hindi pa tapos na ulat para sa tab na ito. Ang lokasyon, barangay, lalim, tala, at kasalukuyang hakbang ay pinananatili lamang hanggang matapos ang session ng tab na ito. |  |
| 120 | Clear unfinished report | I-clear ang hindi pa tapos na ulat |  |
| 121 | Any photo must be selected again after a refresh; photo files are never stored in this browser tab. | Dapat piliin muli ang anumang larawan pagkatapos mag-refresh; hindi kailanman iniimbak ang mga file ng larawan sa tab na ito. |  |
| 122 | Still there? | Nariyan ka pa ba? |  |
| 123 | You have been inactive. Continue working or this session will end in | Wala kang ginagawa. Magpatuloy o matatapos ang session pagkalipas ng |  |
| 124 | seconds. | segundo. |  |
| 125 | Stay on this page | Manatili sa pahinang ito |  |
| 126 | Your unfinished report is kept only for this browser tab until you submit or clear it. | Ang hindi pa tapos na ulat ay pinananatili lamang para sa tab ng browser na ito hanggang ipadala o i-clear mo ito. |  |
| 127 | Back: Location | Bumalik: Lokasyon |  |
| 128 | 3. Review your report | 3. Suriin ang ulat mo |  |
| 129 | Confirm the barangay, location, and depth before sending. | Kumpirmahin ang barangay, lokasyon, at lalim bago ipadala. |  |
| 130 | Coordinates | Mga coordinate |  |
| 131 | Water depth | Lalim ng tubig |  |
| 132 | Choose a barangay from the city boundary list. Check the spelling or return to the location step. | Pumili ng barangay mula sa listahan ng hangganan ng lungsod. Suriin ang baybay o bumalik sa hakbang ng lokasyon. |  |
| 133 | Notes | Mga tala |  |
| 134 | Photo | Larawan |  |
| 135 | No photo attached | Walang kalakip na larawan |  |
| 136 | Selected flood report photo | Piniling larawan para sa ulat ng baha |  |
| 137 | Connect to complete the security check. | Kumonekta upang makumpleto ang pagsusuring pangseguridad. |  |
| 138 | Back: Details | Bumalik: Mga detalye |  |
| 139 | Submit report | Ipadala ang ulat |  |
| 140 | Report received | Natanggap ang ulat |  |
| 141 | Your report is waiting for CDRRMO review. If approved for public mapping, its location is shown only approximately. Keep your reference ID below. | Naghihintay ng pagsusuri ng CDRRMO ang ulat mo. Kung aprubado para sa pampublikong mapa, tinatayang lokasyon lamang ang ipapakita. Itabi ang reference ID sa ibaba. |  |
| 142 | Copy reference ID | Kopyahin ang reference ID |  |
| 143 | Report another | Mag-ulat muli |  |
| 144 | Back to map | Bumalik sa mapa |  |
| 145 | Flood statistics | Mga istatistika ng baha |  |
| 146 | Aggregated counts across verified flood reports and verification turnaround. | Pinagsamang bilang ng mga beripikadong ulat ng baha at bilis ng beripikasyon. |  |
| 147 | Print this page | I-print ang pahinang ito |  |
| 148 | Verified reports (all time) | Mga beripikadong ulat (lahat ng panahon) |  |
| 149 | Average verification time | Karaniwang oras ng beripikasyon |  |
| 150 | Statistics could not be loaded. | Hindi ma-load ang mga istatistika. |  |
| 151 | Retry statistics | Subukang muli ang mga istatistika |  |
| 152 | Verified floods per barangay (last 30 days) | Mga beripikadong baha kada barangay (nakaraang 30 araw) |  |
| 153 | Verified floods per month | Mga beripikadong baha kada buwan |  |
| 154 | Verified reports by water depth | Mga beripikadong ulat ayon sa lalim ng tubig |  |
| 155 | Verified reports (count) | Mga beripikadong ulat (dami) |  |
| 156 | Active flood watches, warnings, and municipal updates published by CDRRMO. | Mga aktibong abiso, babala sa pagbaha, at anunsyo mula sa CDRRMO. |  |
| 157 | Email | Email |  |
| 158 | Password | Password |  |
| 159 | Log in | Mag-log in |  |
| 160 | Authorized reviewer access | Awtorisadong access ng tagasuri |  |
| 161 | Only allowlisted reviewer accounts can open protected reports and advisories. | Tanging mga account ng tagasuri na nasa allowlist ang makakabukas ng mga protektadong ulat at abiso. |  |
| 162 | Only allowlisted reviewer accounts with a verified authenticator-app MFA factor can open protected reports and advisories. | Tanging mga account ng tagasuri na nasa allowlist at may beripikadong MFA sa authenticator app ang makakabukas ng mga protektadong ulat at abiso. |  |
| 163 | Verify reviewer sign-in | Beripikahin ang pag-sign in ng tagasuri |  |
| 164 | Enter the current code from your authenticator app. Private reviewer access requires MFA. | Ilagay ang kasalukuyang code mula sa iyong authenticator app. Kailangan ang MFA para sa pribadong access ng tagasuri. |  |
| 165 | Authenticator | Authenticator |  |
| 166 | Verification code | Code ng beripikasyon |  |
| 167 | Verify code | Beripikahin ang code |  |
| 168 | Forgot password? | Nakalimutan ang password? |  |
| 169 | Reviewer account recovery | Pagbawi ng account ng tagasuri |  |
| 170 | Choose a new password | Pumili ng bagong password |  |
| 171 | Use at least 12 characters. After saving, sign in again with the new password. | Gumamit ng hindi bababa sa 12 character. Pagkatapos i-save, mag-sign in muli gamit ang bagong password. |  |
| 172 | New password | Bagong password |  |
| 173 | Confirm new password | Kumpirmahin ang bagong password |  |
| 174 | For security, this recovery session is cleared after you save or leave. | Para sa seguridad, nililinis ang recovery session na ito pagkatapos mong mag-save o umalis. |  |
| 175 | Save new password | I-save ang bagong password |  |
| 176 | Back to sign in | Bumalik sa pag-sign in |  |
| 177 | Pending | Naghihintay |  |
| 178 | Verified | Beripikado |  |
| 179 | Rejected | Tinanggihan |  |
| 180 | Rainfall (24h, model estimate) | Pag-ulan (24 oras, tantiya ng modelo) |  |
| 181 | On this page: Loading pending review details… | Sa pahinang ito: Nilo-load ang mga detalye ng nakabinbing pagsusuri… |  |
| 182 | Refresh reports | I-refresh ang mga ulat |  |
| 183 | Export filtered CSV | I-export ang na-filter na CSV |  |
| 184 | Log out | Mag-log out |  |
| 185 | Status | Katayuan |  |
| 186 | All statuses | Lahat ng katayuan |  |
| 187 | From date | Mula sa petsa |  |
| 188 | Through date | Hanggang sa petsa |  |
| 189 | The end date must be on or after the start date. | Dapat kapareho o mas huli sa petsa ng simula ang petsa ng pagtatapos. |  |
| 190 | Apply filters | Ilapat ang mga filter |  |
| 191 | Verify selected | Beripikahin ang mga napili |  |
| 192 | Reject selected | Tanggihan ang mga napili |  |
| 193 | 0 selected | 0 ang napili |  |
| 194 | Flood reports table | Talahanayan ng mga ulat ng baha |  |
| 195 | Select all pending reports on this page | Piliin ang lahat ng nakabinbing ulat sa pahinang ito |  |
| 196 | Time (Manila) | Oras (Maynila) |  |
| 197 | Swipe or scroll sideways to see every column. | I-swipe o mag-scroll nang pahalang upang makita ang lahat ng column. |  |
| 198 | Previous | Nakaraan |  |
| 199 | Next | Susunod |  |
| 200 | Report details | Mga detalye ng ulat |  |
| 201 | Verify reports | Beripikahin ang mga ulat |  |
| 202 | Change public release | Baguhin ang pampublikong paglalathala |  |
| 203 | Choose what the public can see for this verified report. | Piliin kung ano ang makikita ng publiko para sa beripikadong ulat na ito. |  |
| 204 | Public release settings | Mga setting ng pampublikong paglalathala |  |
| 205 | Location visibility | Pagkakita ng lokasyon |  |
| 206 | Choose before verifying | Piliin bago beripikahin |  |
| 207 | Publish approximate map location | Ipakita ang tinatayang lokasyon sa mapa |  |
| 208 | Withhold location from the public map | Huwag ipakita ang lokasyon sa pampublikong mapa |  |
| 209 | Approximate locations are snapped to a roughly 220-metre grid. Exact submitted coordinates stay available only to allowlisted reviewers. | Ang tinatayang lokasyon ay inilalagay sa grid na humigit-kumulang 220 metro. Ang eksaktong coordinate na isinumite ay para lamang sa mga tagasuring nasa allowlist. |  |
| 210 | Publish the attached photo publicly | Ipakita sa publiko ang kalakip na larawan |  |
| 211 | Photos remain private unless this is selected. Check for faces, plates, addresses, and other identifying details first. | Mananatiling pribado ang mga larawan maliban kung pipiliin ito. Suriin muna kung may mukha, plaka, address, at iba pang impormasyong makakakilala. |  |
| 212 | Photos stay private unless an approximate map location is also released. | Mananatiling pribado ang mga larawan maliban kung inilalathala rin ang tinatayang lokasyon sa mapa. |  |
| 213 | This selection has no attached photo. Any photo remains private. | Walang kalakip na larawan ang napiling ito. Mananatiling pribado ang anumang larawan. |  |
| 214 | Resident note | Tala ng residente |  |
| 215 | Withhold note from the public map | Huwag ipakita ang tala sa pampublikong mapa |  |
| 216 | Publish original note | Ipakita ang orihinal na tala |  |
| 217 | Publish a redacted note | Ipakita ang tinanggalang tala |  |
| 218 | Redacted public note | Tinanggalang pampublikong tala |  |
| 219 | Notes stay private unless you explicitly publish the original text or enter a redacted public version. | Mananatiling pribado ang mga tala maliban kung tahasan mong inilalathala ang orihinal na teksto o naglalagay ng tinanggalang pampublikong bersyon. |  |
| 220 | Remove names, phone numbers, house numbers, addresses, faces, plates, and other identifying details. | Alisin ang mga pangalan, numero ng telepono, numero ng bahay, address, mukha, plaka, at iba pang impormasyong makakakilala. |  |
| 221 | This selection has no resident note. Any public note remains withheld. | Walang tala mula sa residente ang napiling ito. Mananatiling nakatago ang anumang pampublikong tala. |  |
| 222 | For a bulk review, withhold notes or publish their original text. Redact one report at a time. | Para sa maramihang pagsusuri, itago ang mga tala o ilathala ang orihinal na teksto nito. Magtanggal ng detalye nang paisa-isang ulat. |  |
| 223 | Verify with these settings | Beripikahin gamit ang mga setting na ito |  |
| 224 | Save public release | I-save ang pampublikong paglalathala |  |
| 225 | Choose whether to publish an approximate location or withhold it. | Piliin kung ilalathala ang tinatayang lokasyon o itatago ito. |  |
| 226 | Choose whether to publish, redact, or withhold the resident note. | Piliin kung ilalathala, tatanggalan ng detalye, o itatago ang tala ng residente. |  |
| 227 | Enter a redacted public note of 1 to 500 characters. | Maglagay ng tinanggalang pampublikong tala na may 1 hanggang 500 character. |  |
| 228 | Public location | Pampublikong lokasyon |  |
| 229 | Approximate map location | Tinatayang lokasyon sa mapa |  |
| 230 | Withheld | Itinago |  |
| 231 | Public photo | Pampublikong larawan |  |
| 232 | Public note | Pampublikong tala |  |
| 233 | Published | Nailathala |  |
| 234 | Published original | Nailathalang orihinal |  |
| 235 | Published redaction | Nailathalang tinanggalang bersyon |  |
| 236 | Confirm review action | Kumpirmahin ang pagkilos sa pagsusuri |  |
| 237 | Continue | Magpatuloy |  |
| 238 | Cancel | Kanselahin |  |
| 239 | Reject reports | Tanggihan ang mga ulat |  |
| 240 | Common reasons | Mga karaniwang dahilan |  |
| 241 | Duplicate | Dobleng ulat |  |
| 242 | Possible duplicates | Mga posibleng dobleng ulat |  |
| 243 | No recent reports nearby at the same depth. | Walang kamakailang ulat sa malapit sa parehong lalim. |  |
| 244 | Reject as duplicate | Tanggihan bilang doble |  |
| 245 | Open | Buksan |  |
| 246 | Outside the city | Nasa labas ng lungsod |  |
| 247 | Not a flood | Hindi baha |  |
| 248 | Unclear photo | Malabong larawan |  |
| 249 | Reject reason | Dahilan ng pagtanggi |  |
| 250 | Confirm rejection | Kumpirmahin ang pagtanggi |  |
| 251 | Flood report photo | Larawan sa ulat ng baha |  |
| 252 | Close photo preview | Isara ang preview ng larawan |  |
| 253 | Close | Isara |  |
| 254 | Larger resident-submitted flood photo | Pinalaking larawang ipinasa ng residente kasama ng ulat ng baha |  |
| 255 | Manage advisories | Pamahalaan ang mga abiso |  |
| 256 | Title | Pamagat |  |
| 257 | Message | Mensahe |  |
| 258 | Severity | Tindi |  |
| 259 | Information | Impormasyon |  |
| 260 | Watch | Pagbabantay |  |
| 261 | Warning | Babala |  |
| 262 | Expires (Manila time) | Mag-e-expire (oras sa Maynila) |  |
| 263 | Publish advisory | I-publish ang abiso |  |
| 264 | Cancel edit | Kanselahin ang pag-edit |  |
| 265 | Privacy notice | Paunawa sa privacy |  |
| 266 | How submitted flood locations, descriptions, and browser data are handled. | Paano pinangangasiwaan ang mga ipinasang lokasyon ng baha, paglalarawan, at data ng browser. |  |
| 267 | Privacy at a glance | Buod ng privacy |  |
| 268 | What is collected | Ano ang kinokolekta |  |
| 269 | Your chosen location, barangay, water depth, submission time, and any notes or photo you add. | Ang pinili mong lokasyon, barangay, lalim ng tubig, oras ng pagpapasa, at anumang tala o larawang idagdag mo. |  |
| 270 | Who can see it | Sino ang makakakita nito |  |
| 271 | CDRRMO reviewers can see exact report details. A reviewer chooses whether a verified report has an approximate map location, public note, or public photo. | Makikita ng mga tagasuri ng CDRRMO ang eksaktong detalye ng ulat. Pinipili ng tagasuri kung may tinatayang lokasyon sa mapa, pampublikong tala, o pampublikong larawan ang beripikadong ulat. |  |
| 272 | How long | Gaano katagal |  |
| 273 | Unverified or rejected reports are kept for up to 30 days. Verified reports and any approved public map release are kept for up to 24 months; private photos follow the same report period. Unfinished report fields are kept only in this browser tab's session so a refresh can restore your location, barangay, depth, notes, and current step. Clear the unfinished report or submit it to remove that session draft; photo files are never saved and must be selected again. | Ang mga hindi pa nabe-verify o tinanggihang ulat ay pinananatili nang hanggang 30 araw. Ang mga nabe-verify na ulat at anumang inaprubahang public map release ay pinananatili nang hanggang 24 na buwan; kapareho ng panahon ng ulat ang mga pribadong larawan. Ang mga field ng hindi pa tapos na ulat ay pinananatili lamang sa session ng tab na ito upang maibalik pagkatapos mag-refresh ang lokasyon, barangay, lalim, tala, at kasalukuyang hakbang. I-clear o ipadala ang hindi pa tapos na ulat upang alisin ang draft sa session; hindi iniimbak ang mga file ng larawan at dapat piliin muli. |  |
| 274 | Reporting requires no resident account. A report contains your chosen location, barangay, water depth, submission time, and any notes or photo you add. Your browser asks before sharing your device location. Avoid including names, phone numbers, faces, house numbers, vehicle plates, or other identifying details. | Hindi kailangan ng resident account para mag-ulat. Nilalaman ng ulat ang pinili mong lokasyon, barangay, lalim ng tubig, oras ng pagpapasa, at anumang tala o larawang idagdag mo. Hihingi muna ng pahintulot ang browser bago ibahagi ang lokasyon ng device mo. Iwasang magsama ng pangalan, numero ng telepono, mukha, numero ng bahay, plaka ng sasakyan, o iba pang impormasyong makakakilala sa tao. |  |
| 275 | CDRRMO reviewers can see pending and rejected reports, including the exact location you choose. When a report is verified, reviewers must choose whether to show a location, note, or attached photo. Any released location is snapped to an approximately 220-metre grid, not shown at the exact submitted point. Notes and photos stay private by default; a reviewer can publish an original note, publish a redacted note, or withhold it. Public map entries show the reporting date, not the precise submission time. | Makikita ng mga tagasuri ng CDRRMO ang mga nakabinbin at tinanggihang ulat, kabilang ang eksaktong lokasyong pinili mo. Kapag beripikado ang ulat, dapat piliin ng tagasuri kung ipapakita ang lokasyon, tala, o kalakip na larawan. Anumang inilathalang lokasyon ay inilalagay sa grid na humigit-kumulang 220 metro, hindi sa eksaktong puntong isinumite. Pribado bilang default ang mga tala at larawan; maaaring ilathala ng tagasuri ang orihinal na tala, isang tinanggalang tala, o itago ito. Ipinapakita ng pampublikong mapa ang petsa ng ulat, hindi ang eksaktong oras ng pagpapasa. |  |
| 276 | The browser resizes and re-encodes photos as JPEG to strip embedded EXIF metadata. Visual details in a photo can still identify people or places, so reviewers should withhold photos that show faces, plates, addresses, or other identifying details. | Binabago ng browser ang laki at kino-convert ang mga larawan sa JPEG upang alisin ang naka-embed na EXIF metadata. Maaari pa ring makakilala ng tao o lugar mula sa nakikitang detalye ng larawan, kaya dapat itago ng mga tagasuri ang mga larawang may mukha, plaka, address, o iba pang impormasyong makakakilala. |  |
| 277 | Cloudflare Turnstile checks submissions. The server uses a keyed hash of the connection IP for short-term rate limiting. Your browser requests map tiles from the configured tile provider. The admin dashboard requests weather model estimates from Open-Meteo. | Sinusuri ng Cloudflare Turnstile ang mga ipinapasang ulat. Gumagamit ang server ng keyed hash ng IP ng koneksyon para pansamantalang limitahan ang dami ng kahilingan. Humihingi ang browser ng mga tile ng mapa mula sa itinakdang provider. Humihingi ang admin dashboard ng pagtataya ng panahon mula sa Open-Meteo. |  |
| 278 | Reports, reviews, and advisories are stored in the PPFM service. The site keeps only unfinished report fields in session-only browser storage for the current tab: location, barangay, depth, notes, and the current report step. This draft is removed when you submit or clear it, and it is not shared with the service. Photo files are never persisted by the site and must be selected again after a refresh. Review decisions are not stored on your device. | Ang mga ulat, pagsusuri, at abiso ay iniimbak sa serbisyong PPFM. Pinananatili lamang ng site ang mga field ng hindi pa tapos na ulat sa session-only na storage ng browser para sa kasalukuyang tab: lokasyon, barangay, lalim, tala, at kasalukuyang hakbang ng ulat. Inaalis ang draft kapag ipinadala o ni-clear mo ito, at hindi ito ibinabahagi sa serbisyo. Hindi kailanman iniimbak ng site ang mga file ng larawan at dapat piliin muli pagkatapos mag-refresh. Hindi iniimbak sa device mo ang mga desisyon sa pagsusuri. |  |
| 279 | Back to flood map | Bumalik sa mapa ng baha |  |
| 280 | Accessibility statement | Pahayag sa accessibility |  |
| 281 | Design standards, keyboard access, and non-visual map alternatives. | Mga pamantayan sa disenyo, paggamit gamit ang keyboard, at tekstuwal na alternatibo sa mapa. |  |
| 282 | This service aims to meet WCAG 2.1 Level AA. This is a target, not a certification. | Layunin ng serbisyong ito na matugunan ang WCAG 2.1 Level AA. Target ito, hindi sertipikasyon. |  |
| 283 | Known limitations | Mga kilalang limitasyon |  |
| 284 | Reports in this view list | listahan ng Mga ulat sa tanawing ito |  |
| 285 | Report an accessibility barrier | Mag-ulat ng hadlang sa accessibility |  |
| 286 | No barrier-reporting contact has been configured for this service. | Wala pang itinakdang contact para sa pag-uulat ng hadlang sa accessibility sa serbisyong ito. |  |
| 287 | Dismiss message | Isara ang mensahe |  |
| 288 | Quick report | Mabilis na pag-uulat |  |
| 289 | About this portal | Tungkol sa portal na ito |  |
| 290 | Shared public flood reporting, verified observations, advisories, and flood-prone area mapping for Puerto Princesa City. | Pinagsasaluhang pampublikong pag-uulat ng baha, beripikadong obserbasyon, mga abiso, at pagmamapa ng mga lugar na madaling bahain para sa Puerto Princesa City. |  |
| 291 | Verified flood map | Beripikadong mapa ng baha |  |
| 292 | Submit a flood report | Magpasa ng ulat ng baha |  |
| 293 | Active advisories | Mga aktibong abiso |  |
| 294 | Data sources | Mga pinagmulan ng datos |  |
| 295 | HDX COD-AB v03 boundary data | Datos ng hangganan ng HDX COD-AB v03 |  |
| 296 | Source features valid 13 February 2025, retrieved 7 December 2026 ( | Balido ang datos noong 13 Pebrero 2025, nakuha noong 7 Disyembre 2026 ( |  |
| 297 | Open-Meteo forecast API | Forecast API ng Open-Meteo |  |
| 298 | OpenStreetMap contributors | Mga nag-ambag sa OpenStreetMap |  |
| 299 | CDRRMO contact | Contact ng CDRRMO |  |
| 300 | Official emergency contact details have not been configured for this service. | Wala pang itinakdang opisyal na detalye ng contact para sa serbisyong ito. |  |
| 301 | Privacy & legal | Privacy at legal |  |
| 302 | Data Privacy Act of 2012 (RA 10173) | Data Privacy Act of 2012 (RA 10173) |  |
| 303 | Puerto Princesa Flood Map | Mapa ng Baha sa Puerto Princesa |  |
| 304 | Map filters applied. | Inilapat ang mga filter ng mapa. |  |
| 305 | Map filters cleared. | Inalis ang mga filter ng mapa. |  |
| 306 | Flood-prone zone: {minimum} or more verified reports within about {radius} m in {days} days | Lugar na madaling bahain: {minimum} o higit pang beripikadong ulat sa loob ng humigit-kumulang {radius} m at {days} araw |  |
| 307 | Depth markers show reported water depth, not PAGASA warning levels. | Ang mga marker ng lalim ay nagpapakita ng iniulat na lalim ng tubig, hindi antas ng babala ng PAGASA. |  |
| 308 | No reports match these filters. | Walang ulat na tumutugma sa mga filter na ito. |  |
| 309 | Select a report to review its location, photo, and notes. | Pumili ng ulat upang suriin ang lokasyon, larawan, at mga tala nito. |  |
| 310 | Photo unavailable. | Hindi available ang larawan. |  |
| 311 | No active advisories. | Walang aktibong abiso. |  |
| 312 | Reference ID: | Reference ID: |  |
| 313 | Stats | Istatistika |  |
| 314 | Alerts | Abiso |  |
| 315 | The interactive map canvas is visual. A keyboard-navigable text alternative showing the currently filtered reports is on the Map page. | Biswal ang interactive na mapa. May tekstuwal na alternatibo sa pahina ng Mapa na maaaring gamitin gamit ang keyboard at nagpapakita ng mga kasalukuyang naka-filter na ulat. |  |
| 316 | Open the Map page report list | Buksan ang listahan ng ulat sa pahina ng Mapa |  |
| 317 | Loading advisories | Nilo-load ang mga abiso |  |
| 318 | Advisories could not be loaded. | Hindi ma-load ang mga abiso. |  |
| 319 | Retry advisories | Subukang muli ang mga abiso |  |
| 320 | Expires {date} (Manila time) | Mag-e-expire sa {date} (oras sa Maynila) |  |
| 321 | Expired | Nag-expire na |  |
| 322 | Edit | I-edit |  |
| 323 | Delete | Burahin |  |
| 324 | Save advisory | I-save ang abiso |  |
| 325 | Advisory deleted. | Binura ang abiso. |  |
| 326 | Enter a title and message of at least three characters, and an expiry in the future. | Maglagay ng pamagat at mensaheng may hindi bababa sa tatlong character, at petsa ng pag-expire sa hinaharap. |  |
| 327 | Advisory updated. | Na-update ang abiso. |  |
| 328 | Advisory published. | Na-publish ang abiso. |  |
| 329 | No verified reports yet. | Wala pang beripikadong ulat. |  |
| 330 | Loading chart | Nilo-load ang chart |  |
| 331 | Loading summary | Nilo-load ang buod |  |
| 332 | Summary unavailable. | Hindi available ang buod. |  |
| 333 | Estimate unavailable | Hindi available ang pagtataya |  |
| 334 | Last content review: {date}. Manual assistive technology review is pending. | Huling pagsusuri ng nilalaman: {date}. Nakabinbin pa ang manu-manong pagsusuri gamit ang assistive technology. |  |
| 335 | Life-threatening flooding? | Banta sa buhay ang baha? |  |
| 336 | Boundary match: {barangay}. You can change the barangay. | Tugma sa hangganan: {barangay}. Maaari mong palitan ang barangay. |  |
| 337 | Choose a location inside the Puerto Princesa reporting area. | Pumili ng lokasyon sa loob ng lugar ng pag-uulat ng Puerto Princesa. |  |
| 338 | Choose a location on the map or enter latitude and longitude. | Pumili ng lokasyon sa mapa o ilagay ang latitud at longhitud. |  |
| 339 | Pin set. Choose the barangay manually if you know the location is within the city. | Itinakda ang pin. Piliin nang mano-mano ang barangay kung alam mong nasa loob ng lungsod ang lokasyon. |  |
| 340 | Choose a JPEG, PNG, or WebP photo up to 12 MB. | Pumili ng JPEG, PNG, o WebP na larawan na hanggang 12 MB. |  |
| 341 | The selected image could not be opened. | Hindi mabuksan ang napiling larawan. |  |
| 342 | The processed JPEG is too large. Try another photo. | Masyadong malaki ang naprosesong JPEG. Subukan ang ibang larawan. |  |
| 343 | Select report in {barangay} | Piliin ang ulat sa barangay na {barangay} |  |
| 344 | Resident-submitted flood photo | Larawang ipinasa ng residente kasama ng ulat ng baha |  |
| 345 | Open photo preview | Buksan ang preview ng larawan |  |
| 346 | Open larger flood photo preview | Buksan ang pinalaking preview ng larawan ng baha |  |
| 347 | Verify | Beripikahin |  |
| 348 | Reject | Tanggihan |  |
| 349 | Reviewed | Sinuri |  |
| 350 | Reviewer | Tagasuri |  |
| 351 | Location is outside Puerto Princesa City. Move the pin or enter coordinates in the city. | Nasa labas ng Puerto Princesa City ang lokasyon. Ilipat ang pin o maglagay ng mga coordinate sa loob ng lungsod. |  |
| 352 | Location is unavailable. Use the map or enter coordinates. | Hindi available ang lokasyon. Gamitin ang mapa o maglagay ng mga coordinate. |  |
| 353 | This browser does not support geolocation. | Hindi sinusuportahan ng browser na ito ang geolocation. |  |
| 354 | Choose a water depth before continuing. | Pumili ng lalim ng tubig bago magpatuloy. |  |
| 355 | Secure reporting is temporarily unavailable. Please try again later. | Pansamantalang hindi magagamit ang secure na pag-uulat. Subukang muli mamaya. |  |
| 356 | Report security could not start. Reload the page and try again. | Hindi masimulan ang seguridad ng ulat. I-reload ang pahina at subukang muli. |  |
| 357 | Secure reporting is available on the published site. This preview address cannot complete the security check. | Available ang secure na pag-uulat sa naka-publish na site. Hindi makukumpleto ng preview address na ito ang pagsusuring pangseguridad. |  |
| 358 | Open the published reporting site | Buksan ang naka-publish na site ng pag-uulat |  |
| 359 | Security check complete. | Kumpleto na ang pagsusuring pangseguridad. |  |
| 360 | The security check expired. Complete it again. | Nag-expire ang pagsusuring pangseguridad. Kumpletuhin itong muli. |  |
| 361 | Security check unavailable. Reconnect or reload to try again. | Hindi available ang pagsusuring pangseguridad. Kumonekta muli o i-reload ang pahina at subukang muli. |  |
| 362 | Could not copy the reference ID. Try again in a secure browser tab. | Hindi makopya ang reference ID. Subukang muli sa secure na tab ng browser. |  |
| 363 | Reference ID copied. | Nakopya ang reference ID. |  |
| 364 | Complete the security check before submitting. | Kumpletuhin ang pagsusuring pangseguridad bago ipadala. |  |
| 365 | Pin a location inside the Puerto Princesa reporting area. Check the latitude and longitude. | Maglagay ng pin sa loob ng lugar ng pag-uulat ng Puerto Princesa. Suriin ang latitud at longhitud. |  |
| 366 | This account is outside the CDRRMO reviewer allowlist. | Nasa labas ng allowlist ng CDRRMO reviewer ang account na ito. |  |
| 367 | Log in to review reports. | Mag-log in upang suriin ang mga ulat. |  |
| 368 | Log in to manage public report release. | Mag-log in upang pamahalaan ang paglabas ng ulat sa publiko. |  |
| 369 | Log in to delete reports. | Mag-log in upang magbura ng mga ulat. |  |
| 370 | Log in to manage advisories. | Mag-log in upang pamahalaan ang mga abiso. |  |
| 371 | Enter a barangay name between 2 and 60 characters. | Maglagay ng pangalan ng barangay na 2 hanggang 60 character. |  |
| 372 | Select a water depth. | Pumili ng lalim ng tubig. |  |
| 373 | Keep notes within 500 characters. | Panatilihin ang mga tala sa loob ng 500 character. |  |
| 374 | Verification expired or failed. Complete a fresh security check. | Nag-expire o nabigo ang beripikasyon. Kumpletuhin ang bagong pagsusuring pangseguridad. |  |
| 375 | A recent report already describes flooding nearby at this depth. | May kamakailang ulat na naglalarawan ng baha sa malapit sa parehong lalim. |  |
| 376 | Choose the barangay that contains the selected pin. | Piliin ang barangay na kinaroroonan ng napiling pin. |  |
| 377 | A verified reviewer MFA factor is required. Ask the project owner to enroll an authenticator app. | Kailangan ang beripikadong MFA factor ng tagasuri. Hilingin sa project owner na mag-enroll ng authenticator app. |  |
| 378 | Enter the current code from your authenticator app. | Ilagay ang kasalukuyang code mula sa iyong authenticator app. |  |
| 379 | MFA verification did not produce a secure reviewer session. | Hindi nakagawa ang MFA verification ng secure na session ng tagasuri. |  |
| 380 | The account is not an authorized PPFM reviewer. | Hindi awtorisadong tagasuri ng PPFM ang account. |  |
| 381 | Your reviewer session ended. Sign in again. | Natapos ang session ng tagasuri. Mag-log in muli. |  |
| 382 | That verification code was not accepted. Check the code and try again. | Hindi tinanggap ang verification code. Suriin ang code at subukang muli. |  |
| 383 | MFA verification was canceled. | Kinansela ang MFA verification. |  |
| 384 | Enter the current 6 to 8 digit code from your authenticator app. | Ilagay ang kasalukuyang 6 hanggang 8 digit na code mula sa iyong authenticator app. |  |
| 385 | This report ID was already used. Change the report details and try again. | Nagamit na ang ID ng ulat na ito. Baguhin ang mga detalye ng ulat at subukang muli. |  |
| 386 | Upload a valid JPEG no larger than 500 KB and 800 pixels per side. | Mag-upload ng wastong JPEG na hindi hihigit sa 500 KB at 800 pixel bawat gilid. |  |
| 387 | Check the report details and try again. | Suriin ang mga detalye ng ulat at subukang muli. |  |
| 388 | Too many report attempts. Try again in a few minutes. | Masyadong maraming pagsubok sa pag-uulat. Subukang muli pagkalipas ng ilang minuto. |  |
| 389 | Too many requests. Try again in a few minutes. | Masyadong maraming kahilingan. Subukang muli pagkalipas ng ilang minuto. |  |
| 390 | The shared service is temporarily unavailable. Try again later. | Pansamantalang hindi available ang pinagsasaluhang serbisyo. Subukang muli mamaya. |  |
| 391 | The request is too large. Try a smaller photo or shorter report. | Masyadong malaki ang kahilingan. Subukan ang mas maliit na larawan o mas maikling ulat. |  |
| 392 | The report could not be read. Refresh the page and try again. | Hindi mabasa ang ulat. I-refresh ang pahina at subukang muli. |  |
| 393 | The shared server could not be reached. Check your connection and try again. | Hindi maabot ang pinagsasaluhang server. Suriin ang koneksyon at subukang muli. |  |
| 394 | The shared service could not complete that request. Try again. | Hindi natapos ng pinagsasaluhang serbisyo ang kahilingang iyon. Subukang muli. |  |
| 395 | The shared service denied that request. | Tinanggihan ng pinagsasaluhang serbisyo ang kahilingang iyon. |  |
| 396 | The report changed. Refresh the reviewer page and try again. | Nagbago ang ulat. I-refresh ang pahina ng tagasuri at subukang muli. |  |
| 397 | The report could not be found. Refresh the reviewer page. | Hindi makita ang ulat. I-refresh ang pahina ng tagasuri. |  |
| 398 | Check the selected report and deletion reason, then try again. | Suriin ang napiling ulat at dahilan ng pagbura, pagkatapos ay subukang muli. |  |
| 399 | The report was not deleted. Try again. | Hindi nabura ang ulat. Subukang muli. |  |
| 400 | The shared flood-reporting service is not configured. | Hindi naka-configure ang pinagsasaluhang serbisyo ng pag-uulat ng baha. |  |
| 401 | Report permanently deleted. | Permanenteng nabura ang ulat. |  |
| 402 | Report permanently deleted. Refresh reports to update the queue. | Permanenteng nabura ang ulat. I-refresh ang mga ulat upang ma-update ang queue. |  |
| 403 | Type DELETE to confirm permanent removal. | I-type ang DELETE upang kumpirmahin ang permanenteng pagbura. |  |
| 404 | Enter a deletion reason of 1 to 500 characters. | Maglagay ng dahilan ng pagbura na 1 hanggang 500 character. |  |
| 405 | Delete report permanently? | Permanenteng burahin ang ulat? |  |
| 406 | This removes the report, its public release, and any attached photo. This cannot be undone. | Aalisin nito ang ulat, ang pampublikong release nito, at anumang kalakip na larawan. Hindi na ito maibabalik. |  |
| 407 | Reason for deletion | Dahilan ng pagbura |  |
| 408 | to confirm | upang kumpirmahin |  |
| 409 | Delete permanently | Permanenteng burahin |  |
| 410 | The attached photo reference is invalid. | Hindi wasto ang reference ng kalakip na larawan. |  |
| 411 | This report changed. Refresh the reviewer page and try again. | Nagbago ang ulat. I-refresh ang pahina ng tagasuri at subukang muli. |  |
| 412 | Protected report intake is not enabled. | Hindi naka-enable ang protektadong pagtanggap ng ulat. |  |
| 413 | Connect to submit a report. Your unfinished fields stay only in this browser tab until you submit or clear them. | Kumonekta upang magsumite ng ulat. Ang mga field ng hindi pa tapos na ulat ay nananatili lamang sa tab ng browser na ito hanggang ipadala o i-clear mo ito. |  |
| 414 | Map data could not be loaded. Reconnect and try again. | Hindi ma-load ang datos ng mapa. Kumonekta muli at subukang muli. |  |
| 415 | Map centered on your device location. | Nakasentro ang mapa sa lokasyon ng iyong device. |  |
| 416 | Your browser does not support location. Pan the map or use the report location tools instead. | Hindi sinusuportahan ng iyong browser ang lokasyon. I-drag ang mapa o gamitin ang mga tool sa lokasyon ng ulat. |  |
| 417 | Location is unavailable. Check permission or use the report location tools instead. | Hindi available ang lokasyon. Suriin ang pahintulot o gamitin ang mga tool sa lokasyon ng ulat. |  |
| 418 | Barangay boundary lines are unavailable. Try again when connected. | Hindi available ang mga linya ng hangganan ng barangay. Subukang muli kapag konektado. |  |
| 419 | Barangay boundaries unavailable. | Hindi available ang mga hangganan ng barangay. |  |
| 420 | Date not configured | Walang date na naka-configure |  |
| 421 | Admin filters applied. | Inilapat ang mga filter ng admin. |  |
| 422 | If this email is eligible for reviewer sign-in, reset instructions are on the way. | Kung ang email na ito ay kwalipikado para sa pag-sign in ng tagasuri, papunta na ang mga tagubilin sa pag-reset. |  |
| 423 | This password reset link is invalid or expired. Request a new reset email. | Hindi wasto o nag-expire na ang link para sa pag-reset ng password. Humiling ng bagong email para sa pag-reset. |  |
| 424 | Passwords do not match. | Hindi magkatugma ang mga password. |  |
| 425 | Use at least {count} characters for your new password. | Gumamit ng hindi bababa sa {count} character para sa bagong password. |  |
| 426 | Password updated. Sign in with your new password. | Na-update ang password. Mag-sign in gamit ang bagong password. |  |
| 427 | Password update could not be completed. Request a new reset email and try again. | Hindi makumpleto ang pag-update ng password. Humiling ng bagong email para sa pag-reset at subukang muli. |  |
| 428 | Enter a reason for rejecting the report. | Maglagay ng dahilan sa pagtanggi sa ulat. |  |
| 429 | The selected reports were already reviewed. | Nasuri na ang mga napiling ulat. |  |
| 430 | On this page: No pending reports on this page. | Sa pahinang ito: Walang nakabinbing ulat sa pahinang ito. |  |
| 431 | Security check | Pagsusuring pangseguridad |  |
| 432 | minutes old | minuto na ang tanda |  |
| 433 | {count} selected | {count} ang napili |  |
| 434 | {count} report selected for rejection. | Napili ang {count} ulat para tanggihan. |  |
| 435 | {count} reports selected for rejection. | Napili ang {count} ulat para tanggihan. |  |
| 436 | Verify selected reports? | Beripikahin ang mga napiling ulat? |  |
| 437 | Continue to rejection? | Magpatuloy sa pagtanggi? |  |
| 438 | Verify {count} selected reports? This publishes them on the public map. | Beripikahin ang {count} napiling ulat? Ilalathala ang mga ito sa pampublikong mapa. |  |
| 439 | Reject {count} selected reports? You will enter one shared reason before submitting. | Tanggihan ang {count} napiling ulat? Maglalagay ka muna ng iisang dahilan para sa lahat bago isumite. |  |
| 440 | Confirm verification | Kumpirmahin ang beripikasyon |  |
| 441 | Continue to rejection | Magpatuloy sa pagtanggi |  |
| 442 | No advisories yet. | Wala pang mga abiso. |  |
| 443 | n/a | Wala |  |
| 444 | Unavailable | Hindi available |  |
| 445 | Loading | Nilo-load |  |
| 446 | Loading report | Nilo-load ang ulat |  |
| 447 | Page | Pahina |  |
| 448 | of | sa |  |
