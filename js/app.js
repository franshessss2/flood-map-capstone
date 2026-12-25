import { $, $$, dismissToast, hasOwn, node, options, toast } from "./dom.js";
import { CFG, D } from "./config.js";
import { createInactivityGuard } from "./inactivity.js";
import { clearRetiredClientData } from "./live-bootstrap.js";
import { cancelMapLocation, drawMap, initMapControls, initNames, refreshMapLayout } from "./map.js";
import { cancelReportLocation, initReport, showReport } from "./report.js";
import { getActiveReportStep } from "./report.js";
import { clearPublicResume, hasReportDraft, rememberPublicRoute } from "./session-state.js";
import { drawStats } from "./stats.js";
import { expireAdminSession, initAdmin, isAdminSessionActive, leaveAdmin, showAdmin } from "./admin.js";
import { initAdvisories, showAdvisories } from "./advisories.js";
import { initIdentity } from "./identity.js";
import { initHome, showHome } from "./home.js";
import { initI18n } from "./i18n.js";
import { listenToMediaQuery } from "./media-query.js";

initI18n();

let viewportFrame;
function syncAdaptiveViewport() {
  const viewport = window.visualViewport;
  const height = Math.round(viewport?.height ?? window.innerHeight);
  const usableHeight = Math.max(1, height);
  const halfHeight = Math.max(1, Math.min(Math.max(180, Math.round(usableHeight * .48)), usableHeight - 92));
  const fullHeight = Math.max(1, Math.min(Math.max(250, Math.round(usableHeight * .82)), usableHeight - 52));
  const root = document.documentElement.style;
  root.setProperty("--sheet-half-height", halfHeight + "px");
  root.setProperty("--sheet-full-height", fullHeight + "px");
  refreshMapLayout();
}
function scheduleAdaptiveViewport() {
  cancelAnimationFrame(viewportFrame);
  viewportFrame = requestAnimationFrame(syncAdaptiveViewport);
}
window.addEventListener("resize", scheduleAdaptiveViewport, { passive: true });
window.addEventListener("orientationchange", scheduleAdaptiveViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleAdaptiveViewport, { passive: true });
syncAdaptiveViewport();

const views = {
  map: () => { showHome(); return drawMap(); },
  report: showReport,
  stats: drawStats,
  advisories: showAdvisories,
  admin: showAdmin,
  privacy: () => {},
  accessibility: () => {}
};

function renderView(name) {
  switch (name) {
    case "map": return views.map();
    case "report": return views.report();
    case "stats": return views.stats();
    case "advisories": return views.advisories();
    case "admin": return views.admin();
    case "privacy": return views.privacy();
    case "accessibility": return views.accessibility();
    default: return views.map();
  }
}

let currentRoute = "map";
let inactivityGuard;

function redirectAfterPublicTimeout({ route, reportStep }) {
  if (route === "report" && !hasReportDraft()) clearPublicResume();
  else rememberPublicRoute(route, reportStep ?? getActiveReportStep());
  location.replace("./intro.html");
}

function handleInactivityTimeout(details) {
  if (details.route === "admin") {
    void expireAdminSession();
    return;
  }
  redirectAfterPublicTimeout(details);
}

function startInactivityGuard() {
  inactivityGuard = createInactivityGuard({
    getRoute: () => currentRoute,
    getReportStep: getActiveReportStep,
    isTrackedRoute: route => route !== "admin" || isAdminSessionActive(),
    onTimeout: handleInactivityTimeout
  });
  inactivityGuard.start();
}

window.addEventListener("ppfm:admin-session", () => inactivityGuard?.sync());
window.addEventListener("ppfm:auth-expired", () => {
  void expireAdminSession("Your reviewer session ended. Sign in again.");
});

document.addEventListener("invalid", event => {
  if (event.target instanceof HTMLElement && event.target.id !== "hp") event.target.setAttribute("aria-invalid", "true");
}, true);
document.addEventListener("input", event => {
  if (event.target instanceof HTMLElement && !["lat", "lng"].includes(event.target.id) && event.target.validity?.valid) {
    event.target.removeAttribute("aria-invalid");
  }
});

// "#map" names both this view and the Leaflet canvas inside it, so the browser's own
// fragment scroll lands on the canvas and leaves the view heading, the rainfall estimate,
// and the map tools above the fold. Once that scroll has happened, start the view at its
// heading instead. Both callers below only act when the heading really is off-screen.
function alignVisitedView() {
  const hash = location.hash.slice(1);
  if (!hasOwn(views, hash)) return;
  const heading = $("#v-" + hash + " h2");
  if (!heading || heading.getBoundingClientRect().top >= 0) return;
  heading.scrollIntoView({ block: "start" });
}

function route(focus = false) {
  const hash = location.hash.slice(1);
  const current = hasOwn(views, hash) ? hash : "map";
  const previousRoute = currentRoute;
  currentRoute = current;
  if (previousRoute !== current) inactivityGuard?.recordActivity();
  if (current !== "admin") {
    leaveAdmin();
    if (previousRoute === "admin") void expireAdminSession("Your reviewer session ended. Sign in again.");
  }
  if (current !== "admin") {
    rememberPublicRoute(current, current === "report" ? getActiveReportStep() : null);
  }
  inactivityGuard?.sync();
  for (const name of Object.keys(views)) {
    const section = $("#v-" + name);
    section.hidden = name !== current;
    section.classList.toggle("view-enter", name === current);
  }
  // Keep draft and map state between routes, but permission callbacks belong only to
  // the visit that started them and must not apply after the resident returns.
  if (current !== "map") cancelMapLocation();
  if (current !== "report") cancelReportLocation();
  const mobileCta = !["map", "report"].includes(current);
  $("#mobile-report-bar").hidden = !mobileCta;
  document.body.classList.toggle("mobile-cta-visible", mobileCta);
  if (current !== "map") document.body.classList.remove("map-sheet-active");
  for (const link of $$("nav a, footer a")) {
    const isMapPath = current === "map" && link.pathname?.endsWith("/map");
    if (link.hash === "#" + current || isMapPath) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (focus) {
    const heading = $("#v-" + current + " h2");
    heading.tabIndex = -1;
    heading.focus();
  }
  scheduleAdaptiveViewport();
  Promise.resolve(renderView(current)).catch(error => toast(error.message));
  requestAnimationFrame(alignVisitedView);
}

const depths = Object.entries(D);
options($("#dep"), depths.map(([key, [name]]) => [key, name]), "All depths");
const legend = depths.map(([key, [name]]) => {
  const item = node("span");
  const dot = node("i", null, "depth-" + key);
  dot.setAttribute("aria-hidden", "true");
  item.append(dot, name);
  return item;
});
const prone = node("span", null, "legend-zone");
const proneDot = node("i");
proneDot.setAttribute("aria-hidden", "true");
prone.append(proneDot, "Flood-prone zone: " + CFG.PRONE_MIN + " or more verified reports within about " +
  CFG.PRONE_RADIUS + " m in " + CFG.PRONE_DAYS + " days");
const legendScope = node("small", "Depth markers show reported water depth, not PAGASA warning levels.", "legend-scope");
$("#lg").append(...legend, node("span", "Numbered circles group nearby reports"), prone, legendScope);

const mapFilterPanel = $("#map-filter-panel");
const mapFilterSummary = $("#map-filter-panel > summary");
// The sidebar becomes a phone stack through 760px, where the filters start collapsed.
// From 1024px the two-column layout pins them open and the CSS makes the summary inert,
// so the disclosure only stays operable in between. Forcing the panel back open at 761px
// while CSS still exposed a clickable toggle made a close press snap shut and reopen.
const compactMapFilters = matchMedia("(max-width: 760px)");
const wideMapFilters = matchMedia("(min-width: 1024px)");
let filtersWereCompact = compactMapFilters.matches;
// The period select ships with its default marked in the markup. Comparing against that
// value keeps a fresh map from advertising a filter the resident never chose, while any
// deliberate period change, including "All time", still counts.
const defaultPeriod = $("#per").querySelector("option[selected]")?.value ?? "month";
function updateMapFilterCount() {
  const count = [$("#per").value !== defaultPeriod, Boolean($("#brg").value), Boolean($("#dep").value)]
    .filter(Boolean).length;
  const badge = $("#map-filter-count");
  badge.hidden = count === 0;
  badge.textContent = count ? String(count) : "";
  mapFilterPanel.classList.toggle("has-active-filters", count > 0);
}
function syncMapFilterPanel() {
  const compact = compactMapFilters.matches;
  const wide = wideMapFilters.matches;
  // Collapse on the phone layout, pin open on the two-column layout, and reopen when the
  // viewport grows back out of the phone layout. The disclosure keeps the resident's own
  // state in the tablet range, where CSS leaves the toggle usable.
  if (compact) mapFilterPanel.open = false;
  else if (wide || filtersWereCompact) mapFilterPanel.open = true;
  filtersWereCompact = compact;
  // CSS disables the summary only on the two-column layout. Removing it from keyboard
  // order there keeps its native Details shortcut from hiding filters that cannot reopen.
  mapFilterSummary.tabIndex = wide ? -1 : 0;
}
mapFilterPanel.addEventListener("toggle", () => {
  if (wideMapFilters.matches && !mapFilterPanel.open) syncMapFilterPanel();
});
listenToMediaQuery(compactMapFilters, syncMapFilterPanel);
listenToMediaQuery(wideMapFilters, syncMapFilterPanel);
syncMapFilterPanel();
updateMapFilterCount();
for (const id of ["per", "brg", "dep"]) $("#" + id).onchange = () => {
  updateMapFilterCount();
  void drawMap();
  toast("Map filters applied.");
};
$("#retry-map").onclick = () => void drawMap();
$("#clear-map-filters").onclick = () => {
  $("#per").value = defaultPeriod;
  $("#brg").value = "";
  $("#dep").value = "";
  updateMapFilterCount();
  void drawMap();
  toast("Map filters cleared.");
};
$("#retry-stats").onclick = () => void drawStats();
$("#print-stats").onclick = () => {
  const now = new Date();
  $("#print-date").dateTime = now.toISOString();
  $("#print-date").textContent = "Printed " + new Intl.DateTimeFormat("en-PH", {
    year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Manila"
  }).format(now);
  window.print();
};
$("#toast-dismiss").onclick = dismissToast;
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("motion-paused", document.hidden);
});
document.documentElement.classList.toggle("motion-paused", document.hidden);
function syncMapSheetActivity() {
  const shell = $(".map-shell");
  if (!shell) return;
  const rect = shell.getBoundingClientRect();
  const viewport = Math.max(1, window.innerHeight);
  const visible = Math.max(0, Math.min(rect.bottom, viewport) - Math.max(rect.top, 0));
  const active = visible / Math.max(1, rect.height) >= .5 && !$("#v-map").hidden;
  document.body.classList.toggle("map-sheet-active", active);
}
if (typeof IntersectionObserver === "function") {
  const mapSheetObserver = new IntersectionObserver(([entry]) => {
    const active = entry.isIntersecting && entry.intersectionRatio >= .5 && !$("#v-map").hidden;
    document.body.classList.toggle("map-sheet-active", active);
  }, { threshold: [0, .5] });
  mapSheetObserver.observe($(".map-shell"));
} else {
  // IntersectionObserver is absent from some older WebViews. Keep the fixed phone
  // report sheet usable with a small scroll/resize fallback instead of failing app boot.
  window.addEventListener("scroll", syncMapSheetActivity, { passive: true });
  window.addEventListener("resize", syncMapSheetActivity, { passive: true });
  syncMapSheetActivity();
}
function setMapSheetSnap(snap) {
  const sheet = $("#map-report-sheet");
  const details = $("#map-reports");
  sheet.dataset.snap = snap;
  details.open = snap !== "peek";
  for (const key of ["peek", "half", "full"]) {
    $("#sheet-" + key).setAttribute("aria-pressed", String(key === snap));
  }
}
for (const snap of ["peek", "half", "full"]) {
  $("#sheet-" + snap).onclick = () => setMapSheetSnap(snap);
}
$("#map-reports").addEventListener("toggle", () => {
  const sheet = $("#map-report-sheet");
  setMapSheetSnap($("#map-reports").open ? (sheet.dataset.snap === "peek" ? "half" : sheet.dataset.snap) : "peek");
});
const sheetHandle = $(".sheet-handle");
if (sheetHandle) {
  let dragStartY = null;
  let dragged = false;
  const order = ["peek", "half", "full"];
  sheetHandle.addEventListener("pointerdown", event => {
    dragStartY = event.clientY;
    dragged = false;
    sheetHandle.setPointerCapture?.(event.pointerId);
  });
  sheetHandle.addEventListener("pointermove", event => {
    if (dragStartY == null) return;
    const delta = event.clientY - dragStartY;
    if (Math.abs(delta) < 28) return;
    dragged = true;
    const current = $("#map-report-sheet").dataset.snap || "peek";
    const index = order.indexOf(current);
    if (delta < 0 && index < order.length - 1) setMapSheetSnap(order[index + 1]);
    else if (delta > 0 && index > 0) setMapSheetSnap(order[index - 1]);
    dragStartY = event.clientY;
  });
  const endDrag = () => {
    if (dragStartY != null && !dragged) {
      const current = $("#map-report-sheet").dataset.snap || "peek";
      setMapSheetSnap(current === "peek" ? "half" : current === "half" ? "full" : "peek");
    }
    dragStartY = null;
    dragged = false;
  };
  sheetHandle.addEventListener("pointerup", endDrag);
  sheetHandle.addEventListener("pointercancel", () => { dragStartY = null; dragged = false; });
}
void clearRetiredClientData().catch(() => {});
initIdentity();
initHome();
initReport();
initAdmin();
initAdvisories();
initMapControls();
void initNames();
window.addEventListener("hashchange", () => route(true));
window.addEventListener("load", alignVisitedView);
function syncOfflineNotice() {
  $("#offline-notice").hidden = navigator.onLine;
}
window.addEventListener("online", () => {
  syncOfflineNotice();
  if (!$("#v-map").hidden) void drawMap().catch(error => toast(error.message));
});
window.addEventListener("offline", syncOfflineNotice);
syncOfflineNotice();
route();
startInactivityGuard();
