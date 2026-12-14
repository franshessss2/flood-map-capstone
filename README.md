# Puerto Princesa Flood Map

**A web-based flood reporting and flood-prone area mapping system for Puerto Princesa City, Palawan**
BSIT Capstone 1

Puerto Princesa Flood Map (PPFM) lets residents add a safe flood observation for CDRRMO review. The public map shows verified reports, groups nearby markers, and highlights recurring-report areas. It also includes statistics, advisories, and an installable web app.

PPFM is community context, not emergency dispatch or an official warning channel. For immediate danger, call **911** and follow official PAGASA and local-government guidance.

## Run locally

Use Node.js 24.23.0 LTS, pinned in `.nvmrc`. With a compatible version manager, run `nvm use`.

```sh
npm ci
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) for the guided walkthrough. Use [the direct map route](http://127.0.0.1:4173/index.html#map) to bypass it, or [the CDRRMO route](http://127.0.0.1:4173/index.html#admin) for reviewer sign-in.

The local frontend reads from the shared Supabase project. It does not create fictional records. The site does not queue submissions on a device or retain review decisions locally. Protected reporting is restricted to the approved production origin and fails closed until its rollout prerequisites are verified.

## Project guides

| Need | Guide |
| --- | --- |
| Use the public map, report a flood, or review reports | [User guide](docs/USER_MANUAL.md) |
| Understand interface, responsive, accessibility, and safety decisions | [UI design and accessibility decisions](docs/UI_NOTES.md) |
| Review accessibility coverage and remaining manual checks | [Accessibility checklist](docs/ACCESSIBILITY_CHECKLIST.md) |
| Deploy the shared service and Edge Functions | [Supabase deployment guide](supabase/README.md) |
| Complete the hosted rollout prerequisites | [Production rollout checklist](docs/PRODUCTION_ROLLOUT.md) |
| Run and interpret source, browser, and hosted checks | [Validation matrix](docs/TEST_CASES.md) |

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

The [Supabase deployment guide](supabase/README.md) is the source of truth for database, storage, authentication, Edge Function, and security controls. The [production rollout checklist](docs/PRODUCTION_ROLLOUT.md) defines what must be verified before public reporting is enabled.

## Build and validate

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run build` creates the static `publish/` tree. Run Edge Function checks from `supabase/functions` with Deno 2.9.6:

```sh
deno task check
deno task lint
deno task test
```

The [validation matrix](docs/TEST_CASES.md) identifies the expected outcome and scope of each source, browser, and hosted check.
