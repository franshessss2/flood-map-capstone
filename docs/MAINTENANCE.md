# PPFM maintenance page

`maintenance.html` is a standalone, no-script maintenance screen for the Puerto Princesa Flood Map prototype.

## What it does

- loads no Supabase, map, Turnstile, analytics, or third-party resources;
- does not expose a map, report form, reviewer route, or recovery flow;
- uses a strict page CSP and has no URL-based bypass token;
- keeps emergency guidance visible while clearly stating that PPFM is not emergency dispatch or an official warning service.

The page is published and available for a hosting-level maintenance switch, but this source change does **not** activate that switch. Do not implement the gate in browser JavaScript: by then the application bundle may already have initialized.

## Select the release mode at build time

The repository defaults to the maintenance-first release. The static publisher keeps the source files unchanged and creates the selected startup behavior in `publish/`:

```sh
npm run build:maintenance
npm run build:deployed
```

`build:deployed` removes the bare-entry maintenance redirect from the generated web bundle and changes the generated PWA `start_url` to `index.html#map`. It does not activate hosted routing, change Supabase, or create a URL bypass. The same mode can be selected explicitly with `PPFM_MODE=maintenance` or `PPFM_MODE=deployed` when invoking the publisher.

Native wrappers use the same default-safe mode selection. Desktop builds accept `npm run dist:win:maintenance` or `npm run dist:win:deployed`; Android builds default to maintenance and accept `-PPPFM_MODE=deployed` (or the `PPFM_MODE` environment variable). Verify the selected artifact in private staging before release.

## Authorized activation checklist

1. Create or select a private staging deployment and confirm the page renders without JavaScript or service connectivity.
2. Configure the authorized host/CDN to route document requests for `/`, `/index.html`, `/intro.html`, and other public entry routes to `/maintenance.html`.
3. Return `no-store` for the maintenance response and ensure the route does not become a browser or service-worker cache entry.
4. Confirm direct map, report, admin, and recovery URLs show the maintenance page before application scripts run.
5. Confirm the Android, desktop, and installed-PWA start URLs are covered by the same host-level gate.
6. Test the rollback rule in staging before disabling maintenance mode.

Do not place a secret maintenance bypass in a query string. Use a separate private preview or staging deployment for owner and government review.
