# Puerto Princesa Flood Map · Android

This is the native Android counterpart to the current **Map First** report-flow PR.
It deliberately remains a **practice-only, browser/device-local experience**: it has no
live hazard feed, rescue request, routing claim, street-address lookup, or server upload.

## What is implemented

- A Kotlin + Jetpack Compose, phone-first reporting flow.
- A sourced local Puerto Princesa barangay map drawn from the repository's canonical
  `data/puerto-princesa-barangays.geojson` file.
- Optional approximate pin placement; a unique polygon match fills the barangay field.
- Manual barangay selection highlights the actual selected polygon, not its screen bounds.
- Full-resolution boundary rings stay available for local barangay matching while precomputed,
  lighter render rings keep the interactive overview responsive on phones.
- The installed adaptive launcher icon uses the same PPFM teal/orange flood-pin identity as the site and Windows app.
- Adult body-and-water references for ankle, knee, waist, and chest depth choices.
- Local-only practice save using the device's private `SharedPreferences` storage.
- Clear practice boundary and 911 emergency wording.

## Open in Android Studio

1. Open the `android/` folder in the latest stable Android Studio.
2. Allow Gradle sync. The project requires JDK 17, Android SDK 35, and internet access for
   the standard Android/Compose dependencies on the first sync.
3. Run the `app` configuration on an emulator or Android device.

The app module declares `../../data` as an Android asset source so the web and Android
implementations use the same 66-barangay GeoJSON file. Do not copy a different boundary
file into the Android project without also updating the attribution and validation.

## Local build

Using the included standard Gradle wrapper, run:

```sh
./gradlew :app:assembleDebug
```

No APK is committed. Build outputs, IDE metadata, and local SDK paths are ignored.
