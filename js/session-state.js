// Session-only browser state for the resident-facing workflow. Nothing in this module
// writes to persistent browser databases, cookies, or Cache Storage. A private browsing
// tab may still clear sessionStorage at any time, so callers must treat every value as
// recoverable convenience rather than a submission record.

export const REPORT_DRAFT_KEY = "ppfm_report_draft_v1";
export const PUBLIC_RESUME_KEY = "ppfm_public_resume_v1";
export const SESSION_STATE_VERSION = 1;

export const PUBLIC_ROUTES = Object.freeze([
  "map", "report", "stats", "advisories", "privacy", "accessibility"
]);

function sessionStore() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function readJson(key) {
  const storage = sessionStore();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  const storage = sessionStore();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Private browsing, disabled storage, and quota exhaustion must not block reporting.
    return false;
  }
}

function remove(key) {
  const storage = sessionStore();
  if (!storage) return;
  try { storage.removeItem(key); } catch { /* Storage can be unavailable or blocked. */ }
}

function text(value, maximum = 500) {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function step(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 3 ? number : 1;
}

function safeRoute(value) {
  return PUBLIC_ROUTES.includes(value) ? value : null;
}

export function readReportDraft() {
  const saved = readJson(REPORT_DRAFT_KEY);
  if (!saved || saved.version !== SESSION_STATE_VERSION || saved.route !== "report") return null;
  return {
    version: SESSION_STATE_VERSION,
    route: "report",
    step: step(saved.step),
    lat: text(saved.lat, 32),
    lng: text(saved.lng, 32),
    barangay: text(saved.barangay, 60),
    depth: text(saved.depth, 16),
    note: text(saved.note, 500),
    requestId: text(saved.requestId, 64)
  };
}

export function saveReportDraft({ step: activeStep = 1, lat = "", lng = "", barangay = "", depth = "", note = "", requestId = "" } = {}) {
  return writeJson(REPORT_DRAFT_KEY, {
    version: SESSION_STATE_VERSION,
    route: "report",
    step: step(activeStep),
    lat: text(lat, 32),
    lng: text(lng, 32),
    barangay: text(barangay, 60),
    depth: text(depth, 16),
    note: text(note, 500),
    requestId: text(requestId, 64)
  });
}

export function clearReportDraft() {
  remove(REPORT_DRAFT_KEY);
}

export function hasReportDraft() {
  return Boolean(readReportDraft());
}

export function readPublicResume() {
  const saved = readJson(PUBLIC_RESUME_KEY);
  const route = safeRoute(saved?.route);
  if (!saved || saved.version !== SESSION_STATE_VERSION || !route) return null;
  return {
    version: SESSION_STATE_VERSION,
    route,
    reportStep: route === "report" ? step(saved.reportStep) : null
  };
}

export function rememberPublicRoute(route, reportStep = 1) {
  const safe = safeRoute(route);
  if (!safe) return false;
  return writeJson(PUBLIC_RESUME_KEY, {
    version: SESSION_STATE_VERSION,
    route: safe,
    reportStep: safe === "report" ? step(reportStep) : null
  });
}

export function clearPublicResume() {
  remove(PUBLIC_RESUME_KEY);
}

export function sessionDraftKeys() {
  return Object.freeze([REPORT_DRAFT_KEY, PUBLIC_RESUME_KEY]);
}
