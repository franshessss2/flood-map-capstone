import { handleError, requireEnv, respond, supabase, uuidPattern } from "../_shared/http.ts";
import { matchesSignature, processPendingReport } from "../admin-alert/handler.ts";
import type { AlertProcessOutcome } from "../admin-alert/handler.ts";

const defaultLimit = 20;
const maxAttempts = 5;

type AdminAlertRetryDependencies = {
  secret?: () => string;
  listDueAttempts?: (limit: number) => Promise<string[]>;
  processReport?: (id: string) => Promise<AlertProcessOutcome>;
  limit?: number;
};

// Due rows are failed (or never-attempted pending) outbox records whose retry
// time has arrived and whose attempt budget is not exhausted. The shared alert
// core re-checks that the report is still pending and inside the delivery
// window, and re-checks the attempt cap before calling the provider again, so
// selecting a row here never emails reviewers about a reviewed report.
async function defaultListDueAttempts(limit: number): Promise<string[]> {
  const params = new URLSearchParams({
    select: "report_id",
    status: "in.(pending,failed)",
    attempts: `lt.${maxAttempts}`,
    or: `(next_attempt_at.is.null,next_attempt_at.lte.${new Date().toISOString()})`,
    order: "next_attempt_at.asc.nullsfirst",
    limit: String(limit),
  });
  const response = await supabase(`/rest/v1/alert_outbox?${params}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => (typeof row?.report_id === "string" ? row.report_id.toLowerCase() : ""))
    .filter((id) => uuidPattern.test(id));
}

export function createAdminAlertRetryHandler(deps: AdminAlertRetryDependencies = {}) {
  const secret = deps.secret ?? (() => requireEnv("REPORT_WEBHOOK_SECRET"));
  const listDueAttempts = deps.listDueAttempts ?? defaultListDueAttempts;
  const processReport = deps.processReport ?? ((id: string) => processPendingReport(id));
  const limit = deps.limit ?? defaultLimit;

  return async (request: Request) => {
    try {
      if (request.method !== "POST") {
        const headers = new Headers({ allow: "POST" });
        return respond({ code: "method_not_allowed" }, 405, headers);
      }
      if (!matchesSignature(request, secret())) return respond({ code: "unauthorized" }, 401);

      const due = [...new Set(await listDueAttempts(limit))]
        .filter((id) => uuidPattern.test(id))
        .slice(0, limit);
      const outcomes: Record<string, number> = {};
      let failed = 0;
      // Sequential and bounded: each send has its own provider timeout, and one
      // report's provider failure must not strand the rest of the batch. The
      // shared core has already recorded that failure in the outbox with the
      // next retry time, so this run simply continues.
      for (const id of due) {
        try {
          const outcome = await processReport(id);
          outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
        } catch {
          failed++;
        }
      }
      return respond({ processed: due.length, outcomes, failed });
    } catch (error) {
      return handleError(error);
    }
  };
}
