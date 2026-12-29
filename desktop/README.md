# Puerto Princesa Flood Map for Windows

This directory packages a 64-bit Windows wrapper for the shared **Puerto Princesa Flood Map** HTTPS service. Builds default to the hosted maintenance page; direct application and orientation routes remain available on the same origin:

`https://flood-map-capstone.pages.dev/maintenance.html`

The startup mode is selected at build time only. Use `npm run dist:win:maintenance` for the default maintenance artifact or `npm run dist:win:deployed` for an artifact that begins at `https://flood-map-capstone.pages.dev/index.html#map`. No runtime URL bypass is added.

## Scope

- The executable opens the selected hosted startup page first. The default is the maintenance page; deployed-mode artifacts begin at the application map. Direct application and orientation routes remain available on the same live PPFM origin when enabled by the host. Verified map records, advisories, resident reports, and reviewer activity come from the shared hosted service; it does not embed sample reports, a local review queue, or a device-local report database.
- The Windows launcher uses the supplied PPFM pin artwork, matching the hosted header, PWA, and Android wrapper.
- The wrapper permits only the deployed PPFM origin for top-level navigation. External HTTPS, telephone, and email links open through Windows instead of inside the app.
- Node integration is disabled, the renderer is sandboxed and isolated, embedded webviews are blocked, and only an on-page request from the approved origin can request geolocation.
- The artifact is an unsigned portable `.exe`; Windows may show a publisher/reputation warning until a project owner signs it with a code-signing certificate.
- An internet connection is required. The website remains the source of truth.

## Build locally

Use Node 22.12+ and run:

```sh
cd desktop
npm ci
npm run prepare:runtime
npm run verify:runtime
npm run dist:win
```

The generated executable is written to `desktop/dist/Puerto-Princesa-Flood-Map-Windows-x64.exe`.

## GitHub Actions build

The repository workflow `.github/workflows/build-windows.yml` builds the same portable x64 executable and uploads it as `Puerto-Princesa-Flood-Map-Windows-x64`.

For the 2026-12-28 rebuild (post PR #62 `admin-photo` hosted fix), the GitHub Actions artifact was compressed (`Puerto-Princesa-Flood-Map-Windows-x64-2026-12-28.zip`) and published as a GitHub Release asset (tag `windows-build-2026-12-28`). The executable remains an unsigned portable build; Windows may show a publisher/reputation warning.
