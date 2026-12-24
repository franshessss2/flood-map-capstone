# Contributing to Puerto Princesa Flood Map

Thank you for helping improve PPFM. The project handles resident-submitted flood observations, so changes should favor safety, privacy, accessibility, and clear operational behavior over convenience.

## Before you start

- Use Node.js `24.23.0` from `.nvmrc`.
- Read the relevant guide in `docs/` before changing deployment, authentication, reporting, or publication behavior.
- Never commit credentials, MFA codes, bearer tokens, service-role keys, private report data, or generated deployment output.
- Keep the production `/admin` authentication and API boundary intact. Fixture data belongs only in explicitly isolated local tests or mocks.

## Local checks

```sh
npm ci
npm run check
npm run build:maintenance
```

For browser checks, install the pinned Playwright browser and run:

```sh
npx playwright install chromium
npm run test:e2e
```

The Edge Function checks require Deno `2.9.6`; see `supabase/functions/deno.json` and `docs/TEST_CASES.md`.

## UI changes

Audit responsive behavior at 320, 360, 390, 600, tablet, and desktop widths. Check keyboard focus, dialog behavior, touch targets, safe-area spacing, screen-reader labels, error states, and contained table scrolling. Do not fix a new layout by weakening privacy or authorization behavior.

## Pull requests

A pull request should explain:

- what changed and why;
- which user-facing or operational flows were tested;
- whether production data, authentication, publication, or deployment behavior is affected;
- any known limitations or follow-up work.

Run the checks above before requesting review. Release and production deployment changes require explicit maintainer review.
