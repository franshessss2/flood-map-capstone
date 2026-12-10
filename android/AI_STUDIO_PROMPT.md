# Paste into Google AI Studio · Build an Android app

Build a native Android application named **Puerto Princesa Flood Map** in **Kotlin with
Jetpack Compose and Material 3**. This is a practice-only community flood reporting app
for Puerto Princesa City, Philippines. Do not describe it as official, live, verified,
for dispatch, for rescue requests, routing, road passability, or a PAGASA warning service.

## Product goal

Implement the current **Map First** report workflow before adding any dashboard, account,
backend, or notification feature. The app should let someone safely record an observation
in four short steps:

1. **Location** — show an optional, approximate location map and a required barangay.
2. **Depth** — select ankle, knee, waist, or chest depth using clear body-and-water visuals.
3. **Details** — optional public landmark and optional observation note; do not request a
   home address, names, faces, plate numbers, or a rescue request.
4. **Review** — summarize the local practice record and require a safety acknowledgement
   before local save.

## Non-negotiable map behaviour

- Bundle and render the supplied Puerto Princesa barangay GeoJSON locally; do not use
  Google Maps, OpenStreetMap tiles, remote map tiles, geocoding, routing, or a street-
  address lookup.
- The map must work offline after installation and use the local file as its only map base.
- Clicking/tapping a broad map area places an **optional approximate pin**.
- Run local point-in-polygon matching against Polygon and MultiPolygon geometry.
- If exactly one barangay contains the point, preselect that official barangay name.
- If a point lies outside, on a shared boundary, or has an ambiguous match, do not guess;
  let the person choose manually.
- When a barangay is selected either by map or field, highlight the **actual geographic
  polygon/multipolygon line**, never a rectangular focus box or bounds overlay.
- Include reset-view and clear-pin controls. Keep the pin separate from the selected
  barangay boundary.
- Clearly state: “Optional · approximate · device-local practice only.”
- Show attribution: “Local barangay boundaries: NAMRIA and PSA via OCHA HDX.”

## UI and accessibility

- Phone-first responsive layout; on wide tablets use a map-left / report-right workspace.
  On narrow devices place the map before the report controls.
- Use a calm dark forest/teal design with strong readable contrast and visible keyboard/
  switch-access focus states.
- Make all controls touch friendly (at least 48dp), labelled, and screen-reader friendly.
- Add English / Filipino UI toggle. Barangay names remain official names.
- Depth cards must show a neutral adult silhouette with water visibly at ankle, knee, waist,
  or chest level, plus about 0.15 m, 0.45 m, 0.90 m, and 1.20 m.
- The Map First map is decorative/contextual and is not proof of a precise report location.

## Data, privacy, and safety

- Save practice reports only in app-private local storage. Do not add Supabase, Firebase,
  an API key, a remote upload, accounts, analytics, background location, or notifications.
- Never request GPS permission; the user manually places an approximate map pin if useful.
- Include a visible “Immediate danger? Call 911” action. Explain that the app cannot dispatch
  responders or replace official warnings.
- Do not create a public report map from local submissions.

## Deliverables

Create a clean Android Studio project with one `app` module, Compose UI, a small GeoJSON
repository/parser, local point-in-polygon logic that handles Polygon and MultiPolygon
features, and UI tests for the report-flow validation. Include a README explaining the
practice-only scope, how the GeoJSON is bundled, and how to run the app.
