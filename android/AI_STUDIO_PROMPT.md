# Android implementation brief · Puerto Princesa Flood Map

Build a secure Android wrapper for the existing shared HTTPS PPFM system. Its first screen is the hosted guided walkthrough, which then opens the shared map on the same origin:

`https://flood-map-capstone.pages.dev/intro.html`

## Required behavior

- Use Kotlin and a hardened Android `WebView`; do not build a second native report database, local practice workflow, sample map, local review queue, or fictional records.
- The deployed PPFM website and its Supabase-backed service are the single source of truth for verified map records, resident submissions, advisories, and allowlisted review.
- Allow JavaScript, DOM storage, and HTTPS only. Disable cleartext traffic, file/content URL access, mixed content, WebView debugging, Node-like bridges, untrusted navigation, and certificate-error bypasses.
- Load only the PPFM Pages origin in the app viewport. Hand external HTTPS, `mailto:`, and `tel:` links to Android. Do not allow arbitrary in-app navigation or embedded webviews.
- Request location only when the approved PPFM origin asks through its existing map control and the person approves Android's runtime permission. Do not start background location or add a native map/location store.
- Use the PPFM flood-pin adaptive launcher icon. Keep a calm connection-required page for network failure; it must contain no cached report data.
- Do not add analytics, Firebase, a second backend, a local report draft store, push notifications, routing, or rescue/dispatch claims.

## Deliverables

Create one small Android app module, a clear README, the PPFM adaptive icon, and a debug build configuration. The wrapper should remain responsive on entry-level phones because it does not parse or render a second native boundary map.
