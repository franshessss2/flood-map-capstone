# PPFM handoff

- **Updated:** 8 December 2026
- **Working branch:** `arena/80bd4d9e-flood-map-capstone`
- **Pull request:** [#4](https://github.com/franshessss2/flood-map-capstone/pull/4)
- **Native/walkthrough implementation commit:** `31239cb Start native wrappers at hosted walkthrough`

## What this work started

This work moved Puerto Princesa Flood Map (PPFM/PPRM) away from the retired local/sample-data prototype and toward one shared, hosted service:

- The browser application uses the approved Pages origin and the shared Supabase project for public reads, protected intake, and reviewer access.
- The Windows x64 and Android apps are deliberately thin, hardened wrappers around that same hosted service. They do not package map records, drafts, queues, reviewer data, or a second backend.
- A short five-page guided walkthrough now introduces the service before the shared map.

The long-term production intent is **one shared system of record** for browser, Android, and Windows—not three separate datasets or local workflows.

## Guided walkthrough

### Hosted entry point

The native apps now start at:

```text
https://flood-map-capstone.pages.dev/intro.html
```

The walkthrough opens the shared map at:

```text
https://flood-map-capstone.pages.dev/#map
```

### Source of truth for edits

Edit these files when changing the walkthrough:

| File | Role |
| --- | --- |
| `intro.html` | CSP-safe walkthrough markup served from the Pages root. |
| `css/intro.css` | Walkthrough visual system and responsive styling. |
| `js/intro.js` | Timed progression, one-pass behavior, click/tap-to-map behavior, swipe, and keyboard support. |

`prototypes/deepseek-ui-concept.html` is now only a local-preview redirect to `../intro.html`. It is **not** the content source to edit.

### Current behavior

- Five full-screen pages: overview, safe observation, human review, shared map, and final readiness page.
- Pages 1–4 advance automatically once after roughly 9–10 seconds each.
- The walkthrough does **not** loop. Page 5 holds.
- Clicking or tapping any non-link area on any page opens the shared map immediately.
- Swipe and keyboard navigation still allow someone to inspect the walkthrough without opening the map.
- The final-page hint remains visible and no visible previous/next controls, CTA button, or arrow glyphs are shown.
- The visual map panel is illustrative only. It does not claim precise locations, prediction, emergency dispatch, or official clearance.

## Native applications

### Windows x64

| Item | Current state |
| --- | --- |
| Source | `desktop/main.cjs` |
| Start URL | `https://flood-map-capstone.pages.dev/intro.html` |
| Package version | `1.1.0` |
| Build target | Unsigned portable Windows x64 `.exe` |
| Security boundary | HTTPS + exact approved origin; isolated, sandboxed Electron renderer; Node integration and webviews disabled; external links opened by Windows. |

The startup background was updated to the walkthrough’s dark green so the window does not flash white before the hosted page loads.

### Android

| Item | Current state |
| --- | --- |
| Source | `android/app/src/main/java/com/ppfm/floodmap/MainActivity.kt` |
| Start URL | `https://flood-map-capstone.pages.dev/intro.html` |
| Version | `versionCode 4`, `versionName 1.1.0` |
| Build target | Debug APK |
| Security boundary | HTTPS + approved Pages host only; cleartext, mixed content, file/content access, certificate-error bypasses, and WebView debugging blocked. |

The Android WebView keeps its existing origin-gated location permission behavior. It does not add background location, native records, native drafts, or a native review queue.

## Latest CI artifacts

The latest source passed the Cloudflare Pages check, browser test workflow, Android APK build, and Windows packaging workflow.

| Client | Artifact | GitHub Actions run | Availability |
| --- | --- | --- | --- |
| Android | `Puerto-Princesa-Flood-Map-Android-debug` | [Build run 48764332218](https://github.com/franshessss2/flood-map-capstone/actions/runs/48764332218) | Actions artifact through **25 Dec 2026** |
| Windows x64 | `Puerto-Princesa-Flood-Map-Windows-x64` | [Build run 48764332233](https://github.com/franshessss2/flood-map-capstone/actions/runs/48764332233) | Actions artifact through **25 Dec 2026** |

These are build-review artifacts only:

- The Android file is a **debug APK**.
- The portable Windows `.exe` is **unsigned** and can prompt for a Windows reputation/publisher warning.
- They are not GitHub Releases and must not be represented as signed public distribution builds.

## Validation completed

The following have passed for the walkthrough/native update:

```sh
npm run lint
npm test                  # 24 passing tests
npm run build
cd desktop && npm run prepare:runtime && npm run verify:runtime
```

Additional checks confirm that:

- `npm run build` publishes `intro.html`, `css/intro.css`, and `js/intro.js`.
- The walkthrough has no inline script or style block, so it works with the strict Pages CSP in `_headers`.
- The walkthrough only directs users to the approved shared map origin.
- The Windows and Android sources begin at `/intro.html` and retain their origin restrictions.
- The walkthrough reaches its final page once and does not schedule another autoplay cycle.

## Important deployment and release gate

The source and CI checks are ready, but **do not distribute the newly built native artifacts until the hosted URL is verified**:

```text
https://flood-map-capstone.pages.dev/intro.html
```

The Pages owner must deploy the current static `publish/` output and confirm that URL returns HTTP 200, loads the external CSS/JS, and opens `/#map` correctly. A passing Pages PR check is helpful, but it is not a substitute for verifying the approved production origin.

The broader shared-service production blockers also remain open. Before public reporting or a public native release:

1. Rotate the legacy Supabase service-role credential exposed during earlier discovery.
2. Confirm the intended allowlisted reviewer can sign in.
3. Configure Cloudflare Turnstile credentials for the approved Pages host and deploy/configure the protected `submit-report` Edge function secrets.
4. Apply and verify the exact city-boundary migration through a non-truncating route.
5. Complete every hosted acceptance test in `docs/TEST_CASES.md`, including RLS, Realtime, rate limits, private-photo handling, and native-wrapper checks.

See `docs/PRODUCTION_ROLLOUT.md` for the authoritative release checklist.

## Useful commands

```sh
# Build the static Pages tree, including the walkthrough
npm run build

# Serve the core site locally
npm run dev

# Serve the walkthrough preview already used in this session
PORT=4175 CONCEPT=/prototypes/deepseek-ui-concept.html node prototypes/serve-concept.mjs

# Check the Windows wrapper source/runtime contract
cd desktop
npm run prepare:runtime
npm run verify:runtime

# Android source/build (requires JDK 17 and Android SDK)
cd android
./gradlew :app:assembleDebug
```

## Key commits

| Commit | Summary |
| --- | --- |
| `62f4f13` | Moved clients to the shared live-service model. |
| `3d231e8` | Held native release publishing until hosted verification. |
| `c7b5975` | Rebuilt the intro from the supplied five-page reference. |
| `f6be183` | Refined the intro into a guided walkthrough. |
| `607cbd6` | Made the walkthrough autoplay only once. |
| `31239cb` | Published the CSP-safe walkthrough and updated Android/Windows to start there. |

## Working-tree note

There are many older untracked concept/backup files in `prototypes/` and an untracked `deliverables/` directory. They were not added, deleted, or changed as part of this handoff. Keep future commits explicitly scoped so those historical files are not accidentally included.
