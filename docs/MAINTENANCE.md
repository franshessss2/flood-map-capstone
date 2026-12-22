# PPFM maintenance page

`maintenance.html` is a standalone, no-script maintenance screen for the Puerto Princesa Flood Map prototype.

## What it does

- loads no Supabase, map, Turnstile, analytics, or third-party resources;
- does not expose a map, report form, reviewer route, or recovery flow;
- uses a strict page CSP and has no URL-based bypass token;
- keeps emergency guidance visible while clearly stating that PPFM is not emergency dispatch or an official warning service.

The page is published as the safe maintenance target. Each selected build also writes a public `runtime-mode.json` marker and a no-cache header for it. The maintenance build adds Cloudflare Pages redirects for the public document entry points, while `js/entry.js` polls the marker from already-open map and orientation tabs and sends them to `maintenance.html` when the mode changes. The maintenance page itself stays standalone and script-free, so it cannot initialize the application while the service is paused.

## Select the release mode at build time

The repository defaults to the maintenance-first release. The static publisher keeps the source files unchanged and creates the selected startup behavior in `publish/`:

```sh
npm run build:maintenance
npm run build:deployed
```

`build:deployed` writes `runtime-mode.json` with `deployed`, leaves the generated Pages redirect file empty, and changes the generated PWA `start_url` to `index.html#map`. `build:maintenance` writes the `maintenance` marker and redirects `/`, `/index.html`, `/intro.html`, and the public route aliases to `maintenance.html`. Neither mode changes Supabase or creates a URL bypass. The same mode can be selected explicitly with `PPFM_MODE=maintenance` or `PPFM_MODE=deployed` when invoking the publisher.

Native wrappers use the same default-safe mode selection. Desktop builds accept `npm run dist:win:maintenance` or `npm run dist:win:deployed`; Android builds default to maintenance and accept `-PPPFM_MODE=deployed` (or the `PPFM_MODE` environment variable). Verify the selected artifact in private staging before release.

## Authorized activation checklist

1. Create or select a private staging deployment and confirm the page renders without JavaScript or service connectivity.
2. Confirm the maintenance build's `_redirects` file routes `/`, `/index.html`, `/intro.html`, and the public route aliases to `/maintenance.html`.
3. Confirm `runtime-mode.json` is served with `no-store` and the route does not become a browser or service-worker cache entry.
4. Confirm direct map, report, admin, and recovery URLs show the maintenance page before application scripts run.
5. Confirm an already-open map or orientation tab redirects after its next mode poll or visibility change.
6. Confirm the Android, desktop, and installed-PWA start URLs are covered by the same host-level gate.
7. Test the rollback rule in staging before disabling maintenance mode.

Do not place a secret maintenance bypass in a query string. Use a separate private preview or staging deployment for owner and government review.
