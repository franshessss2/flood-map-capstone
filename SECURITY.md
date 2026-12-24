# Security policy

Puerto Princesa Flood Map can handle resident-submitted locations, notes, and photos. Please do not disclose sensitive report data or credentials in a public issue.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting or a private repository contact if it is enabled for this repository. If neither option is available, open a minimal issue without secrets or personal data and ask a maintainer for a private reporting channel.

Include:

- a short description of the impact;
- the affected route, component, or workflow;
- reproducible steps using synthetic data only;
- a suggested mitigation, if known.

Do not include passwords, authenticator codes, bearer tokens, service-role keys, exact resident locations, private photos, or copied production records.

## Scope reminders

- Reviewer authentication, MFA, allowlisting, RLS, storage access, and the Edge Functions are security boundaries.
- Exact report coordinates and private media must remain unavailable to public users.
- The `local/` fixture admin mock is not a production authentication path.
- Do not enable deployed mode or publish a production build while investigating a security issue.
