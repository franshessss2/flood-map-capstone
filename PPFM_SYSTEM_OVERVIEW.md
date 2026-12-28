# PPFM system overview

> **Superseding note (2026-12-28):** This file is a PR 1–31 evidence audit. Later hosted verification on 2026-12-28 — PR #62 merge `7f1c172cc83f09aa385a976a4a5923a29518daea`, deployed `admin-photo`, a successful protected Pages release, and a live Masikap submit → reviewer preview → release → public-map test — supersedes the statements below that a production deployment/publication was not established. Read every “Not verified from the available PR evidence” non-claim here as scoped to PR 1–31 evidence only.

## Purpose and boundaries

PPFM is described by the reviewed project material as a community flood-reporting and context system. It is not documented as emergency dispatch or as an official warning service. The available evidence supports two release modes only: `maintenance` and `deployed`. Any claim not directly supported by the reviewed PR evidence is: Not verified from the available PR evidence.

The system has two separate applications:

- The public application is the resident-facing flood-reporting and map experience. It is delivered as a hosted web application and is also wrapped by a public Android application and a Windows desktop application.
- The private operator controller is a separate Android application for authenticated operator actions. It is not the public application and is not a replacement for it.

The available PR evidence does not establish a production deployment, live-mode activation, physical-device acceptance, or a cloud-storage replacement.

## Public application

The public web application contains the reporting, map, introductory, maintenance, and deployed entry surfaces represented in the reviewed changes. Its service integration uses a hosted backend API and database design. The web publisher accepts only `maintenance` and `deployed` and defaults to `maintenance` when no mode is supplied. In `deployed` mode, the publisher changes the generated web entry behavior and manifest start route. This proves a build-time mode distinction, not a hosted release.

The public Android application is a hosted WebView wrapper. The available implementation restricts it to the approved HTTPS application origin, disables cleartext traffic, disables WebView debugging, rejects TLS errors, limits file and content access, disallows mixed content, and limits geolocation permission to the approved origin. The available evidence does not prove installation or acceptance on a physical phone.

The Windows application is a thin hosted wrapper. The available implementation disables Node integration, enables context isolation and sandboxing, blocks embedded webviews, restricts navigation to the approved HTTPS origin, limits safe external protocols, and gates geolocation by origin. The available evidence does not prove installation or acceptance on a physical Windows device.

## Reporting and data path

A report submission is handled through a server-side function. The reviewed implementation validates the request, checks the allowed origin, reserves a database-backed report attempt, verifies the anti-automation token, and writes through the service's database path. It recognizes duplicate, replay, conflict, outside-boundary, and barangay-mismatch outcomes in the available source.

The available schema shows separate reviewer and public report concerns. Exact coordinates, original notes, precise submission times, and original photo paths are treated as reviewer-only data in the schema comments and release functions. A public report is created only after a reviewer-controlled release decision. Public release can select note visibility as original, redacted, or withheld. These source-level rules are not evidence that a production database is configured or that a live service is operating.

The available implementation also contains bounded inputs: report notes and rejection or public-note text are limited to 500 characters, photos are expected to be valid JPEGs no larger than 500 KB, and reviewer batch operations are bounded. The exact current production limits and runtime configuration are not established beyond the reviewed source.

## Operator controller and release path

PR 31 adds a private Android operator controller and a server-side operator-control function. The server-side design authenticates an access token against the authentication service, checks operator membership, reads a server-side deployment token, and dispatches the approved workflow with a mode and request identifier. The deployment token is not intended to be in the Android source or client artifact.

The controller is designed around `maintenance` and `deployed`; it does not establish a supported live mode. The available source includes mode controls and a `requestMode()` method, but source inspection found no visible mode-button click listener connecting those controls to the method. Sign-in and sign-out listeners are visible. Therefore the controller should be treated as incomplete or behaviorally unverified at this evidence point. Its static/unit contract checks do not prove that a user can activate a release from the UI.

The controller's build verification checks for the absence of deployment credentials and checks that the source does not open deployment URLs or invoke arbitrary external navigation. The evidence supports the intended boundary, not proof of a successful deployment.

## Build and hosting path

The repository contains a static publisher and workflow dispatch design. The publisher can produce a `maintenance` or `deployed` output. The workflow and server-side dispatch design identify an approved repository reference and a workflow file. Available check runs show Cloudflare Pages checks for the audited merge commits, but a successful check is not proof that a production release was published or is reachable by users.

The public and private applications are therefore separated as follows:

1. A public application build is produced from repository source.
2. A selected release mode is applied as part of the build/publish process.
3. Automated checks validate selected source, package, or workflow properties.
4. A private operator path is designed to request an approved workflow dispatch.
5. The available PR evidence does not verify that the final dispatch, hosting publication, or live user operation occurred.

## Explicit non-claims

The reviewed evidence does not establish any of the following:

- live-mode activation;
- production deployment or public availability;
- physical-device acceptance;
- a working mode button in the private controller;
- arbitrary operator-selected destinations;
- controller access to deployment credentials;
- a cloud-storage replacement;
- emergency-dispatch or official-warning capability.

For each item above: Not verified from the available PR evidence.
