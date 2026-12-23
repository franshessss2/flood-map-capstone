// Return already-open maintenance screens to the selected public document after the
// operator publishes the deployed mode. This script is same-origin only and has no app,
// analytics, auth, or external-resource dependencies.
const MODE_POLL_INTERVAL_MS = 10_000;
let modeCheckInFlight = false;
let modeRedirected = false;

function deploymentTarget() {
  const returnRoute = new URLSearchParams(String(globalThis.location?.search ?? "")).get("return");
  return returnRoute === "intro" ? "./intro.html" : "./index.html#map";
}

async function checkPublishedMode() {
  if (modeCheckInFlight || modeRedirected) return;
  const request = globalThis.fetch;
  if (typeof request !== "function") return;

  modeCheckInFlight = true;
  try {
    const response = await request(`./runtime-mode.json?ts=${Date.now()}`, {
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    if (!response?.ok) return;
    const payload = await response.json();
    if (payload?.mode !== "deployed") return;
    modeRedirected = true;
    globalThis.location?.replace?.(deploymentTarget());
  } catch {
    // A temporary status-file failure keeps the safe maintenance screen in place. The
    // next poll or visibility change will try again.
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
