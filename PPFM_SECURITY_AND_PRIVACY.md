# PPFM security and privacy

> **Superseding note (2026-12-28):** This file summarizes PR 1–31 evidence only. The Dec 28 hosted verification and PR #62 `admin-photo` reviewer-photo proxy supersede any reading of the limits below as a current statement that no production deployment was exercised. They do not convert source safeguards into an independent penetration test or privacy impact assessment.

## Evidence scope

This document summarizes security and privacy controls visible in PR 1 through PR 31. A source safeguard or passing automated check is not proof that every deployment is configured correctly or that the system has passed an independent security assessment. Where operational evidence is absent, the status is: Not verified from the available PR evidence.

## Application separation

The public application and the private operator controller are separate applications. The public Android and Windows clients are wrappers for the public hosted application. The operator controller is a separate Android module with a separate application identity and a server-side operator-control function.

The separation limits the public client's role to public application behavior and keeps release control on the private path. The available evidence does not establish that the private controller was installed on a physical device or used to activate a release.

## Credential and token handling

PR 31's server-side operator-control implementation reads the deployment token from a server-side environment variable and uses it when dispatching the approved workflow. The controller build verification searches the operator source for deployment-token patterns and checks that deployment URLs are not opened from the controller source. This supports the design rule that deployment credentials remain server-side.

The controller must not expose credentials, accept arbitrary deployment destinations, or open deployment URLs. The available source uses a fixed repository, fixed workflow, and approved repository reference, and accepts only `maintenance` or `deployed` in the release-control path. The available evidence does not prove the security of an actual configured secret, provider account, or deployed environment; private values are intentionally omitted here.

## Authentication and authorization

The operator-control function obtains the caller's authenticated user identity from the authentication service and checks that the user is present in the operator-admin data set before dispatching. The available schema and service functions also require administrative access for reviewer and release operations.

The evidence supports an authorization design, not an assertion that production accounts, roles, multi-factor settings, or access reviews are configured. Not verified from the available PR evidence.

The public application's review sessions use non-persistent client session handling in the reviewed implementation. This means the client is intended not to persist a review session across an app close or reload. It does not establish a complete account-security policy or guarantee behavior in every runtime.

## Transport and origin controls

The public Android wrapper disables cleartext traffic, rejects TLS errors, blocks mixed content, and restricts file and content access. It disables WebView debugging and limits geolocation decisions to the approved hosted origin. Third-party cookies are disabled in the available implementation.

The Windows wrapper requires HTTPS for the approved application origin, disables Node integration, enables context isolation and sandboxing, blocks embedded webviews, rejects navigation and redirects away from the approved origin, and permits only selected safe external protocols for deliberate external actions.

The service function checks the request origin against an allowlist before serving the protected report path. The available tests cover allowed and unapproved CORS preflights and confirm that malformed requests and preflights do not consume a report-attempt reservation.

These controls describe source behavior. They do not establish that all configured origins are correct or that a production endpoint is available. Not verified from the available PR evidence.

## Input, abuse, and duplicate controls

The reviewed reporting implementation validates bounded report fields, including a 500-character maximum for the optional note, and accepts only a valid JPEG photo within the source-defined 500 KB limit. The database schema applies corresponding text, batch-size, and status checks.

The submission path derives a rate-limit key from the client address with a server-side hash key rather than retaining the raw address in the rate-limit key. The database function limits report attempts to five in a 15-minute window and returns a wait time when the limit is reached. The implementation checks an anti-automation token and recognizes duplicate or replay outcomes.

The database trigger checks recent reports in a matching approximate cell and depth within a 15-minute interval. Reviewer-controlled release operations constrain status and note-visibility values, require reasons for rejection, and bound batch sizes. These are implementation controls; they are not proof that the controls were exercised against a live production service.

## Privacy and controlled publication

The schema distinguishes reviewer-only information from deliberately released public fields. The available schema comments and functions treat exact coordinates, original notes, precise submission times, and original photo paths as reviewer-only. Public fields are populated only through reviewer-controlled release decisions. Note visibility can be original, redacted, or withheld, and a redacted public note is required when that option is selected.

The available source also treats report photos as a constrained upload type. Additional sanitization behavior is not included here unless it is traceable to PR 1 through PR 31. Not verified from the available PR evidence.

The Android public wrapper does not request broad media or storage access in the reviewed implementation and keeps file/content access restricted. The operator Android manifest disables backup, disables cleartext traffic, and applies a secure-window flag. These are platform safeguards, not evidence of physical-device acceptance.

## Release safety

Only `maintenance` and `deployed` are supported release modes. The publisher rejects other values. The server-side controller dispatches a fixed workflow with a fixed repository and approved reference rather than allowing the controller to choose an arbitrary destination.

The controller source does not expose deployment credentials and is checked for prohibited external navigation. The private controller contains maintenance/deployed controls, but no visible mode-button listener connecting those controls to `requestMode()` was found in the inspected PR 31 source. The mode-control behavior is therefore unverified, and a live release cannot be inferred from the presence of the controls or from static tests.

## Security validation limits

The audited merge commits have automated check-run results, including Cloudflare Pages checks for all PRs 1 through 31. The main GitHub Actions test check failed for PR 27, PR 28, and PR 29 and succeeded for the other audited PR merge commits. PR 31 also had successful checks for the public Android wrapper, private controller, Windows packaging, and main test workflow.

These results are useful CI evidence but are not a penetration test, a privacy impact assessment, a physical-device acceptance record, a production deployment record, or proof of live-mode activation. Those items are: Not verified from the available PR evidence.
