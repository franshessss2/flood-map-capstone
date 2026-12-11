const SUPABASE = "https://lhpshpcdoxcaxpmanosr.supabase.co";

export async function mockSharedPublicApi(page) {
  await page.route(SUPABASE + "/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET") return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({
      code: "test_unavailable", error: "Protected intake is not enabled in browser tests."
    }) });
    const headers = { "content-type": "application/json", "content-range": "0-0/0" };
    if (url.pathname === "/rest/v1/reports" || url.pathname === "/rest/v1/advisories") {
      return route.fulfill({ status: 200, headers, body: "[]" });
    }
    if (url.pathname === "/rest/v1/rpc/prone_cells") {
      return route.fulfill({ status: 200, headers, body: "[]" });
    }
    if (url.pathname === "/rest/v1/rpc/public_stats") {
      return route.fulfill({ status: 200, headers, body: JSON.stringify({ by_barangay: [], by_depth: [], by_day: [] }) });
    }
    if (url.pathname === "/rest/v1/rpc/report_metrics") {
      return route.fulfill({ status: 200, headers, body: JSON.stringify({ total: 0, verified: 0, reviewed: 0, average_hours: null }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Not mocked" }) });
  });
}
