# Puerto Princesa Flood Map

**A web-based flood reporting and flood-prone-area mapping system for Puerto Princesa City, Palawan**
BSIT Capstone 1

Puerto Princesa Flood Map (**PPFM**) lets residents share a safe flood observation for CDRRMO review. The public map shows verified reports, groups nearby markers, and highlights recurring-report areas. It also provides public advisories, statistics, and an installable web app.

> **Emergency safety:** PPFM provides community context. It is **not** emergency dispatch, an official warning channel, or a substitute for official guidance. For immediate danger, call **911** and follow PAGASA and local-government guidance.

## Run locally

Use Node.js **24.23.0**, pinned in `.nvmrc`. With a compatible version manager, run `nvm use`.

```sh
npm ci
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The bare entry opens a short, self-hosted orientation page; direct links remain available for testing and operations:

| Destination | Local URL |
| --- | --- |
| Orientation page | [http://127.0.0.1:4173/intro.html](http://127.0.0.1:4173/intro.html) |
| Public map | [http://127.0.0.1:4173/map](http://127.0.0.1:4173/map) |
| CDRRMO reviewer sign-in | [http://127.0.0.1:4173/index.html#admin](http://127.0.0.1:4173/index.html#admin) |

The public-map header includes **How it works** so map users can return to the orientation page without losing the direct map route. The original PPFM pin artwork is self-hosted in the header, orientation page, browser/PWA icons, and Android and Windows wrappers.

The frontend reads from the shared Supabase project. It does not create fictional records or queue submissions. An unfinished resident report keeps only its location, barangay, water depth, notes, and current step in session-only storage for the current browser tab so a refresh can recover the form; the draft is removed when submitted or cleared, and photo files are never persisted. Protected reporting is restricted to the approved production origin and fails closed until its rollout prerequisites are verified.

## Project guides

| Need | Guide |
| --- | --- |
| Use the public map, report a flood, read the orientation page, or review reports | [User guide](docs/USER_MANUAL.md) |
| Understand interface, responsive, accessibility, branding, and safety decisions | [UI design and accessibility decisions](docs/UI_NOTES.md) |
| Review accessibility coverage and remaining human checks | [Accessibility checklist](docs/ACCESSIBILITY_CHECKLIST.md) |
| Run and interpret source, browser, native-wrapper, and hosted checks | [Validation matrix](docs/TEST_CASES.md) |
| Complete the hosted rollout prerequisites and publish the static build | [Production rollout checklist](docs/PRODUCTION_ROLLOUT.md) |
| Deploy the shared database, storage, authentication, and Edge Functions | [Supabase deployment guide](supabase/README.md) |
| Build the Android hosted-service wrapper | [Android guide](android/README.md) |
| Build the private phone-only master controller | [Operator control contract](docs/OPERATOR_CONTROL.md) |
| Build the Windows hosted-service wrapper | [Windows guide](desktop/README.md) |
| Prepare and publish a tagged release | [Release process](docs/RELEASE_PROCESS.md) |
| Contribute safely | [Contributing guide](CONTRIBUTING.md) |
| Report a security issue | [Security policy](SECURITY.md) |

## Architecture

```mermaid
flowchart LR
    Resident[Resident browser]
    Admin[CDRRMO browser]
    Site[Static ES modules and MapLibre GL]
    Live[Shared live service; no device report queue]
    Geo[66 barangay polygons]
    Tiles[OpenStreetMap tiles]
    Weather[Open-Meteo v1]
    Turnstile[Cloudflare Turnstile]
    Intake[submit-report Edge Function]
    PublicPhoto[public-photo Edge Function]
    AdminPhoto[admin-photo Edge Function]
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
    Site -->|Released photo path| PublicPhoto
    PublicPhoto -->|Release check| DB
    PublicPhoto -->|Matching JPEG only| Media
    Site <-->|Public reads and allowlisted review| Backend
    Backend <--> DB
    Site -->|Reviewer session token and report ID| AdminPhoto
    AdminPhoto -->|is_admin and exact photo_path check| DB
    AdminPhoto -->|Matching private JPEG only| Media
```

The default reviewer notification path is the authenticated Supabase Realtime queue and the
pending-review dashboard; a report is not treated as email-notified. The Resend-backed
`admin-alert` function is an optional, separately approved integration and is not part of the
base production architecture until its hosted acceptance check passes.

The [Supabase deployment guide](supabase/README.md) is the source of truth for database, storage, authentication, Edge Function, and security controls. The [production rollout checklist](docs/PRODUCTION_ROLLOUT.md) defines what must be verified before public reporting is enabled.

## Build and validate

Run the source checks before creating a release candidate:

```sh
npm run lint
npm test
npm run build
```

`npm run build` recreates the deployable `publish/` tree; deploy that tree rather than an ad-hoc subset of source files. `npm run release:check` runs the source checks and creates a maintenance-mode package tree without activating deployed mode.

## Releases and packages

The tagged release workflow runs for tags matching `v<major>.<minor>.<patch>` after the tag's version matches the root `package.json`. It creates a GitHub release with:

- a maintenance-safe static web bundle;
- an Android debug APK;
- an unsigned Windows x64 portable executable;
- GitHub's automatic source archives.

The release artifacts are application packages, not an npm library; the root package remains private. Production Pages deployment is a separate protected workflow and is never activated by creating a release tag. See the [release process](docs/RELEASE_PROCESS.md) and [changelog](CHANGELOG.md) for the release contract and known limitations.

To run the browser suite locally, install the pinned Playwright browser first:

```sh
npx playwright install chromium
npm run test:e2e
```

Run Edge Function checks from `supabase/functions` with Deno **2.9.6**:

```sh
deno task check
deno task lint
deno task test
```

The [validation matrix](docs/TEST_CASES.md) identifies the expected outcome and scope of each source, browser, native-wrapper, and hosted check.
