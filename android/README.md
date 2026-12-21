# Puerto Princesa Flood Map · Android

The Android app is a thin, hardened WebView wrapper for the same shared PPFM HTTPS system used in a browser and in the Windows app. Builds default to the hosted maintenance page; the direct application map and orientation routes remain available on the same approved origin:

`https://flood-map-capstone.pages.dev/maintenance.html`

The startup mode is selected at build time only. The default `./gradlew :app:assembleDebug` creates the maintenance artifact; `./gradlew -PPPFM_MODE=deployed :app:assembleDebug` creates an artifact that begins at `https://flood-map-capstone.pages.dev/index.html#map`. No runtime URL bypass is added.

## What it does

- Opens the selected hosted startup page first. The default is the maintenance page; deployed-mode artifacts begin at the application map. Direct map, report, and orientation routes remain available on the shared origin when enabled by the host. Verified flood records, advisories, protected resident reporting, and the allowlisted reviewer workflow come from the shared live service. It does **not** contain a sample map, local report queue, local reviewer data, or an independent database.
- Uses the supplied PPFM pin artwork for the adaptive and legacy launcher icons, matching the hosted header and PWA identity.
- Requires HTTPS and blocks cleartext content, file URLs, mixed content, webview embedding, certificate errors, and unrequested WebView camera, microphone, or protected-media permissions.
- Opens the Android system document picker only after a person selects the report-photo control. It accepts JPEG, PNG, and WebP, returns one temporary read-only content URI to the approved PPFM page, and requests no storage or media permission. Content URL access is otherwise disabled and is reset on navigation.
- Enables location only when a person uses the website's map-location control and Android grants the requested location permission to the approved PPFM origin.
- Opens non-PPFM HTTPS, telephone, and email links through Android rather than allowing them to navigate the embedded app.
- On Android 16, uses the device browser as a compatibility fallback for the exact approved build-mode URL. This preserves the one shared service and avoids local data or an alternate backend.
- Requires an internet connection. The website remains the source of truth.

The wrapper deliberately does not add its own location database, account system, analytics SDK, background process, notifications, or native report persistence.

## Open in Android Studio

1. Open the `android/` folder in the latest stable Android Studio.
2. Allow Gradle sync. The project requires JDK 17, Android SDK 35, and internet access for the standard Android dependencies on first sync.
3. Run the `app` configuration on an emulator or Android device.

## Local build

Using the included Gradle wrapper, run:

```sh
./gradlew :app:assembleDebug
```

No APK is committed. Build outputs, IDE metadata, and local SDK paths are ignored.
