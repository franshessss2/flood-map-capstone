# Puerto Princesa Flood Map

**A Web-Based Flood Reporting and Flood-Prone Area Mapping System for Puerto Princesa City, Palawan**
BSIT Capstone 1

Residents submit locations, water depths, notes and optional photos. The CDRRMO team verifies or rejects reports. The public map shows verified reports, groups nearby markers and shades cells with repeated reports. The site also provides flood statistics, advisories and an installable web app.

## Run locally

From the repository directory, use Node.js 24.23.0 LTS, pinned in `.nvmrc`. With a compatible version manager, run `nvm use`. [Node.js 24.23.0 release](https://nodejs.org/en/blog/release/v24.23.0).

```sh
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The local server uses the shared Supabase project for public reads; it never creates fictional records or a browser-local report/review queue. Production reporting is restricted to the approved HTTPS origin, `https://flood-map-capstone.pages.dev`, and remains fail-closed until the boundary migration, Turnstile configuration, and protected Edge intake deployment are verified.

Any web server that serves the frontend directories can serve `index.html`. Use the approved Pages origin for production review and reporting. The [production rollout checklist](docs/PRODUCTION_ROLLOUT.md) and [test cases](docs/TEST_CASES.md) record the remaining hosted checks.

## Architecture

```mermaid
flowchart LR
    Resident[Resident browser]
    Admin[CDRRMO browser]
    Site[Static ES modules and Leaflet]
    Live[Shared live service; no device report queue]
    Geo[66 barangay polygons]
    Tiles[OpenStreetMap tiles]
    Weather[Open-Meteo v1]
    Turnstile[Cloudflare Turnstile]
    Intake[submit-report Edge Function]
    Alert[admin-alert Edge Function]
    Email[Resend email]
    Backend[Supabase Auth, PostgREST and Realtime]
    DB[(Postgres and RLS)]
    Media[(Private report-photos bucket)]

    Resident --> Site
    Admin --> Site
    Site --> Live
    Site --> Geo
    Site --> Tiles
    Site --> Weather
    Site -->|Site key and challenge| Turnstile
    Site -->|Report UUID and token| Intake
    Intake -->|Siteverify| Turnstile
    Intake -->|Private JPEG| Media
    Intake -->|Limits and pending insert| DB
    Site <-->|Public reads and allowlisted review| Backend
    Backend <--> DB
    Site -->|RLS-controlled JPEG read| Media
    DB -->|INSERT database webhook| Alert
    Alert --> Email
    Email --> Admin
```

```mermaid
erDiagram
    AUTH_USERS ||--o| ADMINS : allowlisted
    AUTH_USERS o|--o{ REPORTS : reviewed_by
    REPORTS o|--o| STORAGE_OBJECTS : matching_photo_path
    REPORTS ||--o| INTAKE_REQUESTS : accepted_request
    REPORTS ||--o| LEGACY_REPORT_PHOTOS : archived_payload

    AUTH_USERS {
        uuid id PK
    }
    ADMINS {
        uuid user_id PK, FK
    }
    REPORTS {
        uuid id PK
        text barangay
        float lat
        float lng
        text depth
        text note
        text photo_path
        text status
        timestamptz created_at
        uuid reviewed_by FK
        timestamptz reviewed_at
        text reject_reason
    }
    STORAGE_OBJECTS {
        uuid id PK
        text bucket_id
        text name
    }
    ADVISORIES {
        uuid id PK
        text title
        text body
        text severity
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    REPORT_CITY_BOUNDARY {
        boolean singleton PK
        geometry shape
    }
    INTAKE_REQUESTS {
        uuid report_id PK, FK
        text fingerprint
    }
    REPORT_IP_LIMITS {
        text ip_hash PK
        timestamptz window_start PK
        smallint attempts
    }
    LEGACY_REPORT_PHOTOS {
        uuid report_id PK, FK
        text photo
    }
```

The `photo_path` relationship is enforced by the Storage policy. The boundary migration stores the single sourced city geometry in a private table and uses it in the coordinates trigger. Auth stores sign-in accounts separately from the CDRRMO allowlist.

## Interface identity

The default header identifies this as a community reporting system, not an emergency dispatch or official warning channel. Hotline, contact details, organization name, and city seal are blank and hidden by default. To configure those details, edit the clearly named fields in [js/config.js](js/config.js). The emergency bar appears only with a valid hotline value and can be dismissed for the browser session.

Keep `OFFICIAL_PORTAL: false` unless the project owner has written authorization from the City Government of Puerto Princesa to present this as an official portal and permission to display the supplied seal. No seal, local hotline, office contact, or endorsement is included by default.

### Safety information

The public safety panel is deliberately separate from the configurable CDRRMO identity. It directs life-threatening emergencies in the Philippines to **911** and links to PAGASA's [flood guidance](https://pagasa.dost.gov.ph/learnings/legend). It does not claim to dispatch responders, replace official warnings, or represent a local CDRRMO hotline. Before marking the portal official, configure owner-verified local emergency contacts and official channels in `js/config.js`.

The [accessibility statement](#accessibility) describes the WCAG 2.1 AA target and known map limitation. The footer links to the published COD-AB source and license, Open-Meteo documentation, OpenStreetMap attribution, the privacy and accessibility views, and the Official Gazette text of Republic Act No. 10173. This project text is not a legal compliance claim.

### Interface language

Choose **Filipino** in the header to translate the interface, then choose **English** to return. English is the default. The choice lasts for the current page session only and is not sent to the server or retained as client data. The Filipino copy in [js/i18n.js](js/i18n.js) is a draft and needs native-speaker review before public use. User-submitted notes and published advisory text stay in the language in which they were entered.

## Data flow and security

1. The browser places a map pin and matches the point against local GeoJSON. Manual barangay entry is available. Optional photos are capped at 12 MB and 16 megapixels before browser decoding, then resized and re-encoded in the browser; the server decodes, bounds and re-encodes them again to remove metadata.
2. Live intake requires a Turnstile token validated against the allowed hostname and `submit_report` action. The Edge Function checks a shared, database-backed IP limit and calls the intake RPC. The database applies the report constraints and a duplicate check for the same depth within approximately 100 m and 15 minutes. A stable in-memory UUID lets the client retry unchanged report details after an ambiguous failure without creating a second row.
3. An insert starts the asynchronous alert webhook. The dashboard can receive new pending reports through an authenticated Realtime subscription. The moderation RPC checks the admin allowlist and records the authenticated reviewer, review time and mandatory rejection reason. Bulk changes apply only to pending rows.
4. PostgREST RLS exposes verified reports and active advisories to residents. Public statistics and metrics aggregate verified reports only; they do not disclose pending or rejected report volume. The private Storage bucket allows the public to download verified report photos. Allowlisted admins can also download pending or rejected report photos through their authenticated session.
5. DOM text nodes render report and advisory text. Image URLs use validated JPEG blobs in live mode. CSV export escapes quotes and neutralizes formula prefixes. The meta and HTTP CSP use explicit sources and block inline scripts, inline style attributes, plug-ins and native form POSTs. The HTTP configuration also denies framing. Admin sessions stay in memory and need a new sign-in after a reload.

## Deploy

### Set up Supabase and the two Edge Functions

Follow the [Supabase deployment guide](supabase/README.md) to apply `schema.sql`, `supabase/city-boundary.sql`, `supabase/aggregation.sql`, and `supabase/verified-metrics.sql`, disable public signups, make the admin account, set the Edge secrets and connect the database webhook. Apply all four SQL files before opening public intake. The base schema keeps direct anonymous inserts disabled. For an isolated development or classroom backend, [the deployment guide](supabase/README.md#intake-and-media) explains the explicit direct-PostgREST option and how to revoke it.

Edit [js/config.js](js/config.js) for the website deployment.

The UI identity settings are also configured in that file. They default to a non-official label with no hotline, seal, or office contact.

```js
OFFICIAL_PORTAL: false,
EMERGENCY_HOTLINE: "",
CDRRMO_CONTACT: { phone: "", email: "", website: "" },
SEAL_URL: "",
ORG_NAME: "",
APP_UPDATED: "2026-12-08"
```

Do not enable official mode or insert a city seal until the owner has written authorization from the City Government of Puerto Princesa.

| Setting | Value and use |
| --- | --- |
| `SUPABASE_URL` | Shared HTTPS project URL. |
| `SUPABASE_KEY` | Browser-safe public publishable key. Never place a server key here. |
| `REPORT_MODE` | `edge`; protected public intake only. |
| `TURNSTILE_SITE_KEY` | Public site key configured for the host. |
| `TILES_URL`, `TILES_ATTRIBUTION`, `TILES_ATTRIBUTION_URL` | Basemap access and provider attribution. Add the chosen image origin to both CSPs. |
| `PRONE_MIN`, `PRONE_DAYS`, `PRONE_RADIUS`, `CELL`, `CLUSTER_UNTIL_ZOOM` | Map shading defaults to three verified reports in 90 days, a 0.005° cell and a 450 m display radius. Markers cluster below zoom 15. |
| `OFFICIAL_PORTAL` | Defaults to `false`. Set `true` only after written city authorization for an official-channel presentation. |
| `EMERGENCY_HOTLINE` | Blank by default. A valid configured phone value enables the emergency strip and its `tel:` link. |
| `CDRRMO_CONTACT` | Phone, email, and HTTPS website fields. Blank fields remain hidden. |
| `SEAL_URL` | Blank by default. Only a same-origin asset is rendered, and only in official mode. |
| `ORG_NAME` | Blank by default; shown only when configured. |
| `APP_UPDATED` | Project-maintained ISO date shown in the footer and accessibility statement. |

[.env.example](.env.example) lists server secrets. Keep the Supabase secret/service-role key, Turnstile secret, IP hash key, webhook secret and Resend key in the Edge environment. Legacy base64 pictures are archived in a private table by the upgrade. Recover them with the [photo migration procedure](supabase/README.md#upgrade-legacy-photos).

### Publish the static site

Create a publish directory containing only `index.html`, `intro.html`, `_headers`, `manifest.webmanifest`, `sw.js`, and the directories `css/`, `js/`, `data/`, `icons/` and `vendor/`. `intro.html` is the CSP-safe guided walkthrough used before the shared map in the native wrappers. For example, in PowerShell from the repository root:

```powershell
New-Item -ItemType Directory -Path publish -Force | Out-Null
Copy-Item -Path index.html,intro.html,_headers,manifest.webmanifest,sw.js,css,js,data,icons,vendor -Destination publish -Recurse -Force
```

- **Cloudflare Pages** serves the static output from `publish` with no build command required for Direct Upload. It applies `_headers` and enforces `frame-ancestors` over HTTP. [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), [custom headers](https://developers.cloudflare.com/pages/configuration/headers/).
- **GitHub Pages** can serve that same static tree from a publishing branch or a Pages workflow artifact. Add an empty `.nojekyll` for branch publishing. Relative paths support a project subdirectory. The in-page CSP works there. Choose a host that applies the provided HTTP headers when you need HTTP framing protection. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
- The supplied `sw.js` retires prior local PPFM caches and does not install a report queue. If using a custom Supabase hostname, add its HTTPS and WSS origins to `index.html` and `_headers`.

## Integrations and version records

Provider documentation and pricing checked on 7 December 2026. Hosted API version paths are kept as published by each vendor. Hosted vendors manage the underlying service revisions.

| Integration | API or exact pin | Use and reviewed terms |
| --- | --- | --- |
| Leaflet | `1.9.4`, vendored with license | Base map, tiles, pins and in-app grouping. [Leaflet download and API](https://leafletjs.com/download) |
| OpenStreetMap | `tile.openstreetmap.org/{z}/{x}/{y}.png` | Default online tiles with attribution. Best-effort and subject to tile policy. Configure a separate provider or run a tile server for heavier use. [Tile policy and alternatives](https://operations.osmfoundation.org/policies/tiles/) |
| Barangay boundaries | HDX Philippines COD-AB v03 | NAMRIA and PSA shapes, 66 barangays, CC BY 3.0 IGO. [Provenance and extraction](data/BOUNDARIES.md) |
| Open-Meteo | `/v1/forecast` | Use 24 completed hourly precipitation values at the city reference point. Free open access for noncommercial use allows up to 10,000 calls per day. [Forecast API](https://open-meteo.com/en/docs), [pricing](https://open-meteo.com/en/pricing) |
| Supabase | `/rest/v1`, `/functions/v1`, `/storage/v1`, browser SDK `2.120.0`, CLI `3.5.0` | PostgREST, Auth, Realtime, Storage and Edge Functions. Free plan figures include 500 MB database, 1 GB Storage and 500,000 Edge invocations. [Pricing](https://supabase.com/pricing), [Realtime](https://supabase.com/docs/guides/realtime/postgres-changes), [SDK](https://www.npmjs.com/package/@supabase/supabase-js/v/2.120.0), [CLI release](https://github.com/supabase/cli/releases/tag/v3.5.0) |
| Cloudflare Turnstile | Browser `/turnstile/v0/api.js`, server `/turnstile/v0/siteverify` | Free plan includes unlimited challenges within its widget and hostname limits. Responses expire in five minutes and are single use. [Plans](https://developers.cloudflare.com/turnstile/plans/), [validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) |
| Resend email | `POST /emails` | Webhook sends an ID and admin link. Free tier lists 3,000 emails per month and 100 per day. Normal delivery requires a verified sender domain. [Send API](https://resend.com/docs/api-reference/emails/send-email), [pricing](https://resend.com/pricing) |
| Image validation | `jpeg-js 0.4.4`, Deno lockfile | Bounded JPEG decoding and clean re-encoding on Edge. [jpeg-js release](https://github.com/jpeg-js/jpeg-js/releases/tag/v0.4.4) |
| Development and CI | Node `24.23.0` in CI, Playwright `1.65.2`, ESLint `10.16.0`, `@eslint/js 10.0.1`, `globals 17.15.0`, Deno `2.9.6` | Exact npm dependencies in the lockfile and GitHub Actions pinned by commit SHA. [Node](https://nodejs.org/en/blog/release/v24.23.0), [Playwright](https://github.com/microsoft/playwright/releases/tag/v1.65.2), [ESLint](https://eslint.org/blog/2026/11/eslint-v10.16.0-released/), [Deno](https://github.com/denoland/deno/releases/tag/v2.9.6), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |

## Tests

```sh
npm ci
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Run Edge checks from `supabase/functions` with Deno 2.9.6 using `deno task check`, `deno task lint` and `deno task test`. The browser suite controls tile and weather requests for repeatability. The verification matrix records separate browser, database, Edge and hosted checks. CI runs on pull requests and pushes to `master`, avoiding duplicate source-test runs for a PR update. [Test cases](docs/TEST_CASES.md).

## Assumptions

- A verified report means a CDRRMO reviewer accepted the submitted observation. Recurrence shading uses the configured threshold and time window across verified data. It remains visible while report filters change.
- A barangay label is a suggested match from the published polygons. Manual entry is available near shared edges or if geometry cannot load. The operator deploys the source city boundary SQL and reviewers resolve uncertain locations.
- The report timestamp is the shared server receipt time. Charts and date filters use Manila time, including the displayed day boundary. The website does not queue submissions on a device.
- A successful browser submission is a pending report in the shared service. Reports, review decisions, and advisories are never retained as browser-local workflow records. Weather is a model estimate at the reference point. No hotline or CDRRMO contact has been configured.

## Limitations

- The public Supabase project and approved Pages origin are configured in the source. Exact city-boundary enforcement, the Turnstile site/secret, required Edge secrets, deployed `submit-report` function, and hosted intake verification remain prerequisites for opening public submissions. Until then the report form fails closed. Follow the [production rollout checklist](docs/PRODUCTION_ROLLOUT.md).
- Email was selected for the prototype. SMS is optional in the specification and is omitted. Asynchronous webhooks have no durable application-level retry. The pending dashboard remains available when alerts fail.
- An internet connection is required for the shared map, review, reporting, and provider services. The retired service worker removes prior PPFM caches; the website does not queue report drafts or review decisions on a device. A current Turnstile challenge is required for each protected submission.
- Readouts depend on data volume, provider quotas and the currency of the source polygons. Date range and barangay filters have server-side pagination in admin. The prototype public map and statistics page load verified reports in batches and summarize in the browser. Large deployments may need server-side map and chart aggregation.
- The source boundaries represent the published administrative reference edition. Flood shading reflects reporting patterns. Consult the city's official advisories and hazard maps for emergency and planning decisions.
- Keyboard and responsive checks cover core flows. A complete WCAG conformance audit and assistive technology testing across browsers remain unverified. Browser installation prompts vary by platform.
- Filipino interface copy has not been reviewed by a native speaker and may need edits for local terminology and clarity.
