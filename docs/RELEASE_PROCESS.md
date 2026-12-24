# Release process

PPFM uses version tags and GitHub Actions to package releases. The root `package.json` remains `private` because this is an application, not an npm library.

## What a tagged release contains

Pushing a tag matching `v<major>.<minor>.<patch>` starts `.github/workflows/release.yml`. After the checks pass, the GitHub release receives:

- a maintenance-safe static web bundle;
- an Android debug APK;
- an unsigned Windows x64 portable executable;
- GitHub's automatic source archives.

The Windows artifact is unsigned and may produce a Windows publisher warning. The Android artifact is a debug build and is not a Play Store package. These limitations must be stated in release notes until signing and distribution are configured.

## Prepare a release

1. Confirm the intended version in the root `package.json` and `package-lock.json`.
2. Update `CHANGELOG.md` with user-facing changes, safety notes, and known limitations.
3. Run the source checks:

   ```sh
   npm ci
   npm run release:check
   ```

4. Run the relevant Edge Function, browser, Android, and Windows checks described in `docs/TEST_CASES.md`.
5. Merge the reviewed release commit to the approved release branch.
6. Create and push an annotated tag with the same version, for example:

   ```sh
   git tag -a v1.0.0 -m "PPFM v1.0.0"
   git push origin v1.0.0
   ```

7. Review the generated GitHub release and verify every artifact before distribution.

## Safety boundaries

- Release packaging uses maintenance mode by default. It does not activate deployed mode or publish to Cloudflare Pages.
- Production Pages deployment remains a separate protected workflow requiring the operator-issued request ID and the selected mode.
- Do not include credentials, MFA codes, private report data, exact resident coordinates, or private photos in release assets.
- Do not treat the local fixture admin mock as production authentication or production data.

## Versioning

Use semantic versioning for the application package:

- major: incompatible product, security, or deployment contract changes;
- minor: backwards-compatible product capabilities;
- patch: backwards-compatible fixes, accessibility improvements, and documentation or packaging corrections.
