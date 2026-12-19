# Puerto Princesa Flood Map for Windows

This directory packages a 64-bit Windows wrapper for the shared **Puerto Princesa Flood Map** HTTPS service. It begins at the hosted guided walkthrough, whose tap/click/Enter handoff opens the shared map on the same origin:

`https://flood-map-capstone.pages.dev/intro.html`

## Scope

- The executable opens the hosted five-page walkthrough first. It advances automatically, supports keyboard and swipe movement, and opens the same live PPFM map experience used in a browser and on Android when tapped/clicked or when Enter is pressed. Verified map records, advisories, resident reports, and reviewer activity come from the shared hosted service; it does not embed sample reports, a local review queue, or a device-local report database.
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
