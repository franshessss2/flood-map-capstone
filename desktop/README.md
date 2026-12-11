# PPFM Map First for Windows

This directory packages the existing **Map First** practice workflow as a 64-bit Windows desktop application.

## Scope

- It embeds `prototypes/deepseek-ui-concept.html`, the shared PPFM launcher icon, vendored Leaflet, and the canonical Puerto Princesa barangay boundaries.
- The desktop shell blocks web requests and denies browser permissions. The local report-location map therefore remains local-only and approximate.
- It is a practice-only prototype, not a government service, live warning source, dispatch channel, routing tool, or rescue-request application.
- The Windows artifact is an unsigned portable `.exe`; Windows may show a publisher/reputation warning until a project owner signs it with a code-signing certificate.

## Build locally

Use Node 22.12+ and run:

```sh
cd desktop
npm ci
npm run verify:runtime
npm run dist:win
```

The generated executable is written to `desktop/dist/PPFM-Map-First-Windows-x64.exe`.

## GitHub Actions build

The repository workflow `.github/workflows/build-windows.yml` builds the same portable x64 executable on a Windows runner and uploads it as the `PPFM-Map-First-Windows-x64` workflow artifact.
