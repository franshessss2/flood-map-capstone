// Keep already-open public tabs aligned with the server-selected release mode. The
// maintenance page deliberately does not load this script, so it remains standalone and
// cannot initialize the public application while the service is paused.
const MODE_POLL_INTERVAL_MS = 10_000;
let modeCheckInFlight = false;
let modeRedirected = false;

function isMaintenanceDocument() {
  return String(globalThis.location?.pathname ?? "").endsWith("/maintenance.html");
}

function maintenanceTarget() {
  const pathname = String(globalThis.location?.pathname ?? "");
  const returnRoute = pathname.endsWith("/intro.html") ? "intro" : "map";
  return `./maintenance.html?return=${returnRoute}`;
}

function redirectToMaintenance() {
  if (modeRedirected || isMaintenanceDocument()) return;
  modeRedirected = true;
  globalThis.location?.replace?.(maintenanceTarget());
}

function isBareApplicationDocument() {
  const current = globalThis.location;
  const pathname = String(current?.pathname ?? "");
  return (pathname === "/" || pathname.endsWith("/index.html")) && !current?.hash && !current?.search;
}

async function checkPublishedMode() {
  if (modeCheckInFlight || modeRedirected || isMaintenanceDocument()) return;
  const request = globalThis.fetch;
  if (typeof request !== "function") return;

  modeCheckInFlight = true;
  try {
    const response = await request(`./runtime-mode.json?ts=${Date.now()}`, {
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    if (!response?.ok) {
      // The source-only local preview has no generated marker yet. Preserve its
      // maintenance-first bare entry without interfering with hash or auth routes.
      if (response?.status === 404 && isBareApplicationDocument()) redirectToMaintenance();
      return;
    }
    const payload = await response.json();
    if (payload?.mode === "maintenance") redirectToMaintenance();
  } catch {
    // A temporary status-file failure must not make the public site unusable. The next
    // poll or a visibility change will try again.
  } finally {
    modeCheckInFlight = false;
  }
}

void checkPublishedMode();
const modePoll = typeof globalThis.setInterval === "function"
  ? globalThis.setInterval(checkPublishedMode, MODE_POLL_INTERVAL_MS)
  : null;

globalThis.document?.addEventListener("visibilitychange", () => {
  if (!globalThis.document.hidden) void checkPublishedMode();
});

globalThis.addEventListener?.("pagehide", () => {
  if (modePoll !== null) globalThis.clearInterval?.(modePoll);
}, { once: true });
