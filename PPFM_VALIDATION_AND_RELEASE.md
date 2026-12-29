# PPFM validation and release

> **Superseding note (2026-12-28):** The check-run audit below ends at PR 31. On 2026-12-28 the protected Pages release for PR #62 merge commit `7f1c172cc83f09aa385a976a4a5923a29518daea` succeeded and a live Masikap report completed the submit → reviewer preview → release → public-map flow, which supersedes the “production publication not verified” outcome for that later release. Physical-device acceptance and live-mode activation claims still require their own evidence.

## Validation vocabulary

The reviewed evidence supports a strict distinction among four different outcomes. Any claim not directly supported by the reviewed PR evidence is: Not verified from the available PR evidence.

- **Automated validation** means a workflow, test, lint, audit, build, package, or static contract check completed with the recorded result.
- **Installation validation** means an artifact was installed and exercised on a target phone or computer. This is not shown by a build alone.
- **Production release validation** means a deployment provider accepted and published the intended application and the published service was checked. This is not shown by a successful workflow check alone.
- **Live-mode activation** means a release was actually selected and activated for users. The available evidence does not establish this.

Do not substitute one category for another.

## Automated checks in PR 1 through PR 31

The main test workflow includes JavaScript linting and tests, Supabase-function type/check, lint, and test stages, and browser end-to-end tests. Later workflow revisions also include dependency audits for the web and desktop packages. The exact workflow changed over time; the relevant check-run outcome for an audited merge commit is more important than assuming that every stage existed in every earlier PR.

The available check-run audit reports a successful Cloudflare Pages check for every audited merge commit from PR 1 through PR 31. It reports a successful main GitHub Actions `test` check for the other audited merge commits and a failed `test` check for PR 27, PR 28, and PR 29. All PRs 1 through 31 are recorded as merged, including those three PRs with failed test checks. A merged state therefore must not be described as a clean validation result.

PR 31 additionally has successful checks for the public Android wrapper, the private operator controller, Windows packaging, and the main test workflow. The operator build workflow produced and inspected a debug APK artifact in CI, checked that it was nonempty and structurally valid, ran alignment and signature verification, and searched the source for credentials and prohibited external navigation. This is CI artifact validation, not phone installation or private operational acceptance.

## Source-level validation relevant to release safety

The publisher accepts only `maintenance` and `deployed` and rejects an unknown mode. It defaults to `maintenance` when no mode is provided. The deployed build changes the generated web entry behavior and manifest start route. The desktop runtime preparation and verification also accept only `maintenance` and `deployed` and write a generated mode descriptor.

The server-side operator-control implementation is designed to authenticate an operator, check operator authorization, and dispatch a fixed workflow with a fixed repository and approved repository reference. Its deployment token is read server-side. The controller build checks for credential patterns in operator source and checks that the controller does not open deployment URLs or arbitrary external destinations.

The available PR 31 source includes maintenance/deployed controls and a `requestMode()` implementation. Source inspection found no visible mode-button click listener that invokes `requestMode()`; sign-in and sign-out listeners are visible. The controller mode interaction is therefore an implementation gap or unverified behavior. The operator unit test is contract/static coverage and does not prove that a button can activate a release.

## Release procedure boundary

The supported release procedure can be described only at the design level:

1. Select one of the exact modes: `maintenance` or `deployed`.
2. Build or publish the corresponding public application output.
3. Run the applicable automated checks and inspect their actual outcomes.
4. Use the protected, server-side operator path only if its authentication, authorization, and workflow dispatch are independently verified.
5. Confirm provider publication and user-facing availability through explicit evidence before calling a release production-ready.

The available PR evidence reaches steps about source design and CI checks, but it does not verify a completed end-to-end release. It does not show configured credentials, a successful provider dispatch from the controller, a production publication, or live-mode activation.

## What the evidence does not prove

The following are not established by the reviewed PRs:

- installation on a physical Android phone;
- acceptance on a physical Windows device;
- camera, location, or photo-picker acceptance in field conditions;
- a production deployment;
- public availability of the intended release;
- live-mode activation;
- a working mode-control button in the private controller;
- successful use of a configured deployment credential;
- replacement of cloud storage;
- emergency-dispatch or official-warning operation.

For each item: Not verified from the available PR evidence.

## Release record template

Use this template only when a future evidence package supplies the missing records. Do not fill a field with an inference from a build or merge status.

- Requested mode: `maintenance` or `deployed`
- Source PR: PR [number]
- Automated checks: [actual check names and outcomes]
- Artifact/package validation: [actual evidence]
- Physical-device acceptance: [actual evidence, or `Not verified from the available PR evidence`]
- Provider publication: [actual evidence, or `Not verified from the available PR evidence`]
- Live-mode activation: [actual evidence, or `Not verified from the available PR evidence`]
- Operator-control path: [actual evidence, or `Not verified from the available PR evidence`]
- Release decision: [documented decision]
