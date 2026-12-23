# PPFM maintenance page

`maintenance.html` is a standalone, no-third-party maintenance screen for the Puerto Princesa Flood Map prototype.

## What it does

- loads no Supabase, map, Turnstile, analytics, or third-party resources;
- does not expose a map, report form, reviewer route, or recovery flow;
- uses a strict page CSP and has no URL-based bypass token;
- polls only the same-origin `runtime-mode.json` marker so an already-open maintenance page returns to an allowlisted map or orientation route after deployment;
- keeps emergency guidance visible while clearly stating that PPFM is not emergency dispatch or an official warning service.

The page is published as the safe maintenance target. Each selected build also writes a public `runtime-mode.json` marker and no-cache headers for the marker and maintenance document. The maintenance build adds Cloudflare Pages redirects for the public document entry points, while `js/entry.js` polls the marker from already-open map and orientation tabs and sends them to `maintenance.html` when the mode changes. The maintenance-only script never initializes the application, contacts Supabase, or accepts an arbitrary return URL; it only chooses `/map` or `intro.html` from the fixed handoff marker.

## Select the release mode at build time

The repository defaults to the maintenance-first release. The static publisher keeps the source files unchanged and creates the selected startup behavior in `publish/`:

```sh
npm run build:maintenance
npm run build:deployed
```

`build:deployed` writes `runtime-mode.json` with `deployed`, adds a Cloudflare Pages 200 rewrite from `/map` to `index.html`, and changes the generated PWA `start_url` to `./map`. `build:maintenance` writes the `maintenance` marker and redirects `/`, `/index.html`, and map-like public aliases to `maintenance.html?return=map`, while `/intro.html` and `/intro` use `maintenance.html?return=intro`. The return marker is fixed and allowlisted; it is not a URL bypass. Neither mode changes Supabase. The same mode can be selected explicitly with `PPFM_MODE=maintenance` or `PPFM_MODE=deployed` when invoking the publisher.

Native wrappers use the same default-safe mode selection. Desktop builds accept `npm run dist:win:maintenance` or `npm run dist:win:deployed`; Android builds default to maintenance and accept `-PPPFM_MODE=deployed` (or the `PPFM_MODE` environment variable). Verify the selected artifact in private staging before release.

## Authorized activation checklist

1. Create or select a private staging deployment and confirm the page renders without app or service connectivity; only the same-origin mode marker is requested.
2. Confirm the deployed build rewrites `/map` to `index.html` without changing the browser URL, while the maintenance build routes `/`, `/index.html`, and map-like aliases to `/maintenance.html?return=map`, and `/intro.html` and `/intro` use `?return=intro`.
3. Confirm `runtime-mode.json` and `maintenance.html` are served with `no-store` and neither route becomes a browser or service-worker cache entry.
4. Confirm direct map, report, admin, and recovery URLs show the maintenance page before public application scripts run.
5. Confirm an already-open map or orientation tab redirects to maintenance, then confirm an already-open maintenance page returns to the allowlisted map or orientation route after the next mode poll or visibility change.
6. Confirm the Android, desktop, and installed-PWA start URLs are covered by the same host-level gate.
7. Test the rollback rule in staging before disabling maintenance mode.

Do not place a secret maintenance bypass in a query string. Use a separate private preview or staging deployment for owner and government review.
