import { inactivityTiming } from "./config.js";

const PUBLIC_ROUTES = new Set(["map", "report", "stats", "advisories", "privacy", "accessibility"]);
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"];
const defaultTrackedRoute = route => PUBLIC_ROUTES.has(route);

export function createInactivityGuard({
  getRoute = () => "map",
  getReportStep = () => 1,
  isTrackedRoute = defaultTrackedRoute,
  onTimeout = () => {},
  documentRef = globalThis.document,
  windowRef = globalThis.window
} = {}) {
  const panel = documentRef?.querySelector("#inactivity-warning");
  const countdown = documentRef?.querySelector("#inactivity-countdown");
  const stayButton = documentRef?.querySelector("#stay-on-page");
  const timing = inactivityTiming(windowRef?.location?.hostname ?? globalThis.location?.hostname ?? "");
  let idleTimer;
  let warningTimer;
  let warningEnds;
  let lastActivity;
  let started = false;
  let wasTracked = false;
  let warning = false;

  function clearTimers() {
    clearTimeout(idleTimer);
    clearInterval(warningTimer);
    idleTimer = undefined;
    warningTimer = undefined;
  }

  function hideWarning() {
    warning = false;
    warningEnds = undefined;
    if (panel) panel.hidden = true;
  }

  function renderCountdown() {
    const seconds = Math.max(1, Math.ceil((warningEnds - Date.now()) / 1000));
    if (countdown) countdown.textContent = String(seconds);
  }

  function scheduleIdle() {
    clearTimers();
    hideWarning();
    const elapsed = Date.now() - lastActivity;
    const remaining = timing.idleMs - elapsed;
    if (remaining <= 0) {
      beginWarning();
      return;
    }
    idleTimer = setTimeout(beginWarning, remaining);
  }

  function timeout() {
    clearTimers();
    hideWarning();
    const route = getRoute();
    if (!isTrackedRoute(route)) {
      wasTracked = false;
      return;
    }
    wasTracked = false;
    onTimeout({ route, reportStep: route === "report" ? getReportStep() : null });
  }

  function finishWarning() {
    if (!warning || Date.now() < warningEnds) return;
    timeout();
  }

  function beginWarning() {
    if (!started || !isTrackedRoute(getRoute())) return;
    clearTimeout(idleTimer);
    idleTimer = undefined;
    warning = true;
    warningEnds = Date.now() + timing.warningMs;
    if (panel) panel.hidden = false;
    renderCountdown();
    clearInterval(warningTimer);
    warningTimer = setInterval(() => {
      if (!warning) return;
      if (Date.now() >= warningEnds) finishWarning();
      else renderCountdown();
    }, 250);
  }

  function recordActivity() {
    if (!started || !isTrackedRoute(getRoute())) return;
    lastActivity = Date.now();
    scheduleIdle();
  }

  function sync() {
    const tracked = isTrackedRoute(getRoute());
    if (!tracked) {
      wasTracked = false;
      clearTimers();
      hideWarning();
      return;
    }
    if (!wasTracked || !Number.isFinite(lastActivity)) {
      wasTracked = true;
      lastActivity = Date.now();
      scheduleIdle();
      return;
    }
    if (warning) {
      finishWarning();
      return;
    }
    const elapsed = Date.now() - lastActivity;
    if (elapsed >= timing.idleMs) beginWarning();
    else {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(beginWarning, timing.idleMs - elapsed);
    }
  }

  function start() {
    if (started) return;
    started = true;
    for (const event of ACTIVITY_EVENTS) windowRef?.addEventListener(event, recordActivity, { passive: true });
    stayButton?.addEventListener("click", recordActivity);
    documentRef?.addEventListener("visibilitychange", sync);
    sync();
  }

  function destroy() {
    if (!started) return;
    for (const event of ACTIVITY_EVENTS) windowRef?.removeEventListener(event, recordActivity);
    stayButton?.removeEventListener("click", recordActivity);
    documentRef?.removeEventListener("visibilitychange", sync);
    clearTimers();
    hideWarning();
    started = false;
    wasTracked = false;
  }

  return Object.freeze({
    start,
    sync,
    recordActivity,
    destroy,
    timing,
    get warning() { return warning; }
  });
}
