# Puerto Princesa Flood Map · Android

The Android app is a thin, hardened WebView wrapper for the same shared PPFM HTTPS system used in a browser and in the Windows app:

`https://flood-map-capstone.pages.dev`

## What it does

- Loads verified flood records, advisories, protected resident reporting, and the allowlisted reviewer workflow from the shared live service. It does **not** contain a sample map, local report queue, local reviewer data, or an independent database.
- Uses the PPFM flood-pin adaptive launcher icon.
- Requires HTTPS and blocks cleartext content, file/content URL access, mixed content, webview embedding, and certificate errors.
- Enables location only when a person uses the website's map-location control and Android grants the requested location permission to the approved PPFM origin.
- Opens non-PPFM HTTPS, telephone, and email links through Android rather than allowing them to navigate the embedded app.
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
