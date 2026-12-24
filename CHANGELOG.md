# Changelog

All notable changes to the Puerto Princesa Flood Map are documented here.

The repository currently reports version `1.0.0`. The release date is filled in when the version is tagged and published through the protected release workflow.

## [1.0.0] — Release candidate

### Product

- Public flood map for verified reports and recurring flood-prone areas.
- Resident flood-report flow with privacy-conscious photo handling and session-only unfinished drafts.
- Public advisories and statistics views.
- CDRRMO reviewer access with password authentication, MFA, recovery, queue filters, pagination, review actions, publication controls, CSV export, photo review, and advisory management.
- Installable web app assets plus Android and Windows hosted-service wrappers.

### Safety and operations

- Exact report locations remain reviewer-only; public locations use the existing approximate-publication workflow.
- Notes and photos remain private unless a reviewer explicitly chooses a public release setting.
- Maintenance mode remains the safe default for static release packaging.
- Production deployment remains behind the protected operator-controlled Pages workflow.

### Engineering

- Unit, accessibility, browser, native-wrapper, and hosted-service validation guides.
- Reproducible Node, Android, and Windows build instructions.
- GitHub release automation for a maintenance-safe web bundle, Android debug APK, and unsigned Windows x64 portable executable.
- The local fixture-only admin redesign mock is available at `/local/admin-mock.html` and is excluded from production publishing.
