# PPFM data-retention policy

**Status: source release contract; owner approval and hosted verification are required before anonymous intake is enabled.**

PPFM keeps only the information needed to review reports, publish deliberately approximate
community context, and protect the service. Retention is measured from the event named below in
Manila time; the database stores UTC timestamps. A purge run must be dry-run first, record its
counts, delete private media through the Storage API before deleting report rows, and write an
audit result. No operator should delete `storage.objects` rows directly.

## Data classes and limits

| Data class | Maximum retention | Expiry event and handling |
| --- | ---: | --- |
| Pending reports, exact coordinates, raw notes, review queue rows, and private photos | 30 days | From `reports.created_at`. Delete the report only after its referenced Storage objects are confirmed removed. The notification and idempotency rows then cascade. |
| Rejected reports, moderation reason, exact coordinates, raw notes, and private photos | 30 days | From `reports.reviewed_at`, falling back to `created_at`. Delete the report only after its referenced Storage objects are confirmed removed. |
| Verified reports, exact moderation fields, publication decisions, public approximate fields, and private photos | 24 months | From `reports.created_at`. The complete report and any public map release expire together; do not delete private media while a report or public path still references it. |
| Legacy base64 photo copies | 30 days after a recorded migration or deletion decision | Keep out of public and reviewer views until a trusted operator completes the decision. A legacy row with no decision is not automatically deleted. |
| Submission idempotency rows in `flood_private.intake_requests` | 24 hours | These rows exist only to make a lost response safe to retry and cascade when their report is removed. |
| IP rate-limit rows in `flood_private.report_ip_limits` | 2 hours | The intake RPC already removes windows older than one hour while reserving a new attempt; the reconciliation run removes any remainder. |
| Realtime notification rows | With their report | The foreign key cascades them with the report. An orphan is an integrity failure and must be investigated, not hidden by a blind delete. |
| Operator-control request tombstones | At least 12 months | Keep request IDs long enough to support deployment investigation and prevent replay after an audit cleanup. Any later reduction requires a reviewed replay design. |
| Unreferenced private Storage objects | 24-hour grace, then reconciliation | Delete only through the Storage API after checking that no report references the exact object path. Ambiguous upload handoffs receive the grace period before deletion. |
| Retention-run audit results | At least 24 months | Store counts, dry-run/execute state, actor or scheduler identity, and failure status without copying resident notes or photo bytes. |

These limits apply to source design and must be approved by the project owner and privacy
reviewer. A hosted deployment is not ready until the operator has configured the reconciliation
schedule, Storage checks, and audit destination, then captures the hosted evidence described in
[the rollout checklist](PRODUCTION_ROLLOUT.md) and [the test cases](TEST_CASES.md).

## Safe reconciliation order

1. Run the read-only preview in `supabase/retention-preview.sql` and save its counts in the
   authorized operations record.
2. List exact report and orphan object paths through the private Storage API. Do not expose paths
   or resident fields to the browser.
3. After the 24-hour grace period, remove confirmed orphan objects and expired report media through
   the Storage API. Treat a failed or ambiguous deletion as a stop condition.
4. Re-run the preview. Delete expired report rows only when no referenced private or public object
   remains. Foreign-key cleanup removes the matching notification and idempotency rows.
5. Remove eligible legacy payload rows only after a recorded migration/deletion decision.
6. Record the run's counts and failures without storing raw notes, exact coordinates, or media data.

**Scheduled preview:** `.github/workflows/retention-preview.yml` runs this same read-only
preview weekly (and on manual dispatch) and uploads its output as a private, short-lived
Actions artifact. It is dormant until the owner adds a `RETENTION_DATABASE_URL` Actions
secret for a least-privilege read-only database connection; without the secret it warns and
skips. Scheduling the preview does not authorize purge execution — steps 2–6 above (Storage
API deletion first, re-preview, then row deletion) remain a separate, owner-approved run.

The reconciliation job must be owner-controlled, least-privilege, idempotent, and default to
dry-run. It must never remove a released object merely because its report is temporarily absent
from a page or because a browser request failed.
