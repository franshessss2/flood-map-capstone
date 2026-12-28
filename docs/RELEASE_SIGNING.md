# Release signing status and path to signed builds

**Current state (verified against the workflows in this repo):**

| Artifact | How it is signed today | Consequence |
| --- | --- | --- |
| Android app APK (`.github/workflows/build-android.yml`) | Gradle **debug** build (`assembleDebug`), signed with the ephemeral Android debug key | Installable for testing; not a production release signature. Updates signed with a different key cannot install over it. |
| Operator/controller APK (`.github/workflows/build-operator.yml`) | Gradle **debug** build, verified in CI with `zipalign` + `apksigner verify` | Private controller only; same debug-key limitation. CI verification proves internal consistency, not publisher identity. |
| Windows portable EXE (`.github/workflows/build-windows.yml`) | **Unsigned** portable Electron build | Windows SmartScreen/publisher warnings are expected until the owner signs with an Authenticode certificate or a cloud signing service. |
| Android APK (`PPFM.apk`) distributed via Google Drive and mirrored byte-identically (SHA-256 `55653abc…b993`) as the `android-build-2026-12-28` GitHub Release asset | Google AI Studio build, outside this repo's workflows | Treat its signing identity as unverified from source; do not claim a publisher identity for it. |

Every workflow build now also uploads a `SHA256SUMS.txt` next to the artifact. A checksum proves the file you downloaded matches the file CI produced; it does **not** prove who published it. GitHub Actions artifact digests provide the same integrity signal for downloads taken from a run page.

Verify a downloaded build before installing:

```sh
# Android (requires Android SDK build-tools on PATH)
apksigner verify --verbose --print-certs Puerto-Princesa-Flood-Map-Android-debug.apk

# Any artifact, Linux/macOS
sha256sum -c SHA256SUMS.txt

# Windows (PowerShell, in the folder containing the .exe and SHA256SUMS.txt)
Get-FileHash .\Puerto-Princesa-Flood-Map-Windows-x64.exe -Algorithm SHA256
```

## What real signing still needs (owner decisions, not code)

No certificate or keystore exists in this repo, and none should ever be committed. Actual signing is blocked on the project owner providing, through GitHub Actions secrets (never in source, issues, or chat):

1. **Android release keystore** — generate once, back it up offline in two places, and lose it and you lose update continuity for every install:
   ```sh
   keytool -genkeypair -v -keystore ppfm-upload.keystore -alias ppfm \
     -keyalg RSA -keysize 4096 -validity 10000
   ```
   Store `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` as Actions secrets. The workflow change that follows is mechanical: add a `signingConfigs.release` that reads those values from the environment, switch the job from `assembleDebug` to `assembleRelease`, and keep the existing `zipalign`/`apksigner verify --print-certs` checks pinned to the expected certificate SHA-256.
2. **Windows Authenticode signing** — a code-signing certificate (hardware-token EV certificate or an organisation cloud-signing subscription) plus `signtool sign /fd SHA256 /td SHA256 /tr <timestamp-url>` in the packaging job, verifiable afterwards with `signtool verify /pa`. Reputation/SmartScreen friction reduces with a track record; signing alone does not make an unknown publisher instantly trusted.
3. **Rotation & custody** — name one custodian, store credentials in the organisation's password vault, and rehearse restoring the keystore before the first signed release depends on it.

Until those owner-held credentials exist, release notes must keep describing the builds as debug (Android) and unsigned (Windows), with `SHA256SUMS.txt` as the integrity evidence.

## Versioning: when a formal `v1.0.0` happens

Dated build tags (`windows-build-2026-12-28`, `android-build-2026-12-28`) are build snapshots, not semver releases, and make no production-readiness claim. Tag a formal `v1.0.0` only when **all** of the following are true, so the version number never outruns the evidence:

1. Android release signing and Windows Authenticode signing are in place with owner-held credentials (above) and the release artifacts verify against the pinned certificates.
2. The optional email-alert path is deployed live (`admin-alert` + `admin-alert-retry` + database webhook) and HST-09 passes in `docs/TEST_CASES.md`.
3. Retention is activated on its schedule with a hosted read-only preview reviewed; any purge execution follows the separate owner-approved process in `docs/RETENTION_POLICY.md`.
4. The deferred human evidence rounds are complete: manual accessibility testing on devices/screen readers (`docs/ACCESSIBILITY_CHECKLIST.md`), native-speaker Filipino review, and the boundary dataset owner sign-off (`data/BOUNDARIES.md`).

Until then, keep tagging dated builds and keep describing them honestly as debug/unsigned in the release notes.
