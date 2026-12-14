import { $, $$, dismissToast, node, options, toast } from "./dom.js";
import { CFG, D } from "./config.js";
import { clearRetiredClientData } from "./live-bootstrap.js";
import { drawMap, initMapControls, initNames, refreshMapLayout } from "./map.js";
import { initReport, showReport } from "./report.js";
import { drawStats } from "./stats.js";
import { initAdmin, showAdmin } from "./admin.js";
import { initAdvisories, showAdvisories } from "./advisories.js";
import { initIdentity } from "./identity.js";
import { initHome, showHome } from "./home.js";
import { initI18n } from "./i18n.js";

initI18n();

let viewportFrame;
function syncAdaptiveViewport() {
  // The browser's visible viewport changes when a phone rotates or its browser
  // chrome opens. Leaflet needs an explicit layout recalculation afterwards.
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

document.addEventListener("invalid", event => {
  if (event.target instanceof HTMLElement && event.target.id !== "hp") event.target.setAttribute("aria-invalid", "true");
}, true);
document.addEventListener("input", event => {
  if (event.target instanceof HTMLElement && !["lat", "lng"].includes(event.target.id) && event.target.validity?.valid) {
    event.target.removeAttribute("aria-invalid");
  }
});

function route(focus = false) {
  const hash = location.hash.slice(1);
  const current = Object.hasOwn(views, hash) ? hash : "map";
  for (const name of Object.keys(views)) {
    const section = $("#v-" + name);
    section.hidden = name !== current;
    section.classList.toggle("view-enter", name === current);
  }
  const mobileCta = !["map", "report"].includes(current);
  $("#mobile-report-bar").hidden = !mobileCta;
  document.body.classList.toggle("mobile-cta-visible", mobileCta);
  // Phone reports stay in the edge drawer for the whole Map route. Tying this
  // state to scroll intersection makes the panel fall back into the page below
  // the map, which puts it back at the bottom instead of at the side.
  document.body.classList.toggle("map-sheet-active", current === "map" && compactMapDrawer.matches);
  if (current !== "map") setMapDrawerOpen(false);
  else if (compactMapDrawer.matches) setMapDrawerOpen(false);
  for (const link of $$("nav a, footer a")) {
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (focus) {
    const heading = $("#v-" + current + " h2");
    heading.tabIndex = -1;
    heading.focus();
  }
  scheduleAdaptiveViewport();
  Promise.resolve(views[current]()).catch(error => toast(error.message));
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
const compactMapFilters = matchMedia("(max-width: 480px)");
function updateMapFilterCount() {
  const count = [$("#per").value !== "all", Boolean($("#brg").value), Boolean($("#dep").value)]
    .filter(Boolean).length;
  const badge = $("#map-filter-count");
  badge.hidden = count === 0;
  badge.textContent = count ? String(count) : "";
  mapFilterPanel.classList.toggle("has-active-filters", count > 0);
}
function syncMapFilterPanel() {
  mapFilterPanel.open = !compactMapFilters.matches;
}
compactMapFilters.addEventListener?.("change", syncMapFilterPanel);
syncMapFilterPanel();
updateMapFilterCount();
for (const id of ["per", "brg", "dep"]) $("#" + id).onchange = () => {
  updateMapFilterCount();
  void drawMap();
  toast("Map filters applied.");
};
$("#retry-map").onclick = () => void drawMap();
$("#clear-map-filters").onclick = () => {
  $("#per").value = "all";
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
    dateStyle: "long", timeZone: "Asia/Manila"
  }).format(now);
  window.print();
};
$("#skip").onclick = event => { event.preventDefault(); $("#main").focus(); };
$("#toast-dismiss").onclick = dismissToast;
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("motion-paused", document.hidden);
});
document.documentElement.classList.toggle("motion-paused", document.hidden);
const mapSheet = $("#map-report-sheet");
const mapSheetContent = $("#map-sheet-content");
const mapSheetHandle = $("#map-sheet-handle");
const mapSheetClose = $("#map-sheet-close");
const mapDrawerBackdrop = $("#map-drawer-backdrop");
const mapReports = $("#map-reports");
const compactMapDrawer = matchMedia("(max-width: 760px)");

function mapDrawerMode() {
  return compactMapDrawer.matches && document.body.classList.contains("map-sheet-active") && !$("#v-map").hidden;
}

function setMapDrawerOpen(open, restoreFocus = false) {
  const drawerMode = mapDrawerMode();
  const isOpen = Boolean(open && drawerMode);
  mapSheet.dataset.open = String(isOpen);
  mapSheet.style.removeProperty("--map-drawer-translate");
  delete mapSheet.dataset.dragging;
  mapSheetHandle.setAttribute("aria-expanded", String(isOpen));
  mapSheetHandle.setAttribute("aria-label", isOpen ? "Close reports" : "Open reports in this view");
  mapDrawerBackdrop.hidden = !isOpen;

  // Keep the off-canvas report rows out of the tab order and accessibility tree.
  // Away from the live map, retain the normal in-page details list as a fallback.
  mapSheetContent.hidden = compactMapDrawer.matches && document.body.classList.contains("map-sheet-active") && !isOpen;
  if (drawerMode) mapReports.open = true;
  else if (!document.body.classList.contains("map-sheet-active")) mapReports.open = false;

  if (isOpen) {
    requestAnimationFrame(() => mapSheetClose.focus());
  } else if (restoreFocus) {
    mapSheetHandle.focus();
  }
}

function syncMapDrawer() {
  document.body.classList.toggle("map-sheet-active", compactMapDrawer.matches && !$("#v-map").hidden);
  if (!compactMapDrawer.matches) {
    mapSheetContent.hidden = false;
    mapDrawerBackdrop.hidden = true;
    mapSheet.dataset.open = "false";
    mapSheetHandle.setAttribute("aria-expanded", "false");
    mapSheetHandle.setAttribute("aria-label", "Open reports in this view");
    mapReports.open = false;
    return;
  }
  setMapDrawerOpen(false);
}

compactMapDrawer.addEventListener?.("change", syncMapDrawer);
syncMapDrawer();

mapSheetHandle.addEventListener("click", () => {
  if (mapSheet.dataset.dragged === "true") {
    delete mapSheet.dataset.dragged;
    return;
  }
  setMapDrawerOpen(true);
});
mapSheetClose.addEventListener("click", () => setMapDrawerOpen(false, true));
mapDrawerBackdrop.addEventListener("click", () => setMapDrawerOpen(false, true));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && mapSheet.dataset.open === "true") {
    event.preventDefault();
    setMapDrawerOpen(false, true);
  }
});

let drawerDrag;
mapSheetHandle.addEventListener("pointerdown", event => {
  if (!mapDrawerMode()) return;
  const tabWidth = mapSheetHandle.getBoundingClientRect().width;
  drawerDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    base: mapSheet.dataset.open === "true" ? 0 : Math.max(0, mapSheet.offsetWidth - tabWidth),
    max: Math.max(0, mapSheet.offsetWidth - tabWidth),
    moved: false
  };
  mapSheet.dataset.dragging = "true";
  mapSheetHandle.setPointerCapture?.(event.pointerId);
});
mapSheetHandle.addEventListener("pointermove", event => {
  if (!drawerDrag || event.pointerId !== drawerDrag.pointerId) return;
  const next = Math.max(0, Math.min(drawerDrag.max, drawerDrag.base + event.clientX - drawerDrag.startX));
  drawerDrag.moved ||= Math.abs(event.clientX - drawerDrag.startX) > 8;
  mapSheet.style.setProperty("--map-drawer-translate", next + "px");
});
function finishMapDrawerDrag(event) {
  if (!drawerDrag || (event && event.pointerId !== drawerDrag.pointerId)) return;
  const current = Number.parseFloat(mapSheet.style.getPropertyValue("--map-drawer-translate"));
  const translate = Number.isFinite(current) ? current : drawerDrag.base;
  const moved = drawerDrag.moved;
  // From the edge tab, a deliberate leftward pull should open instead of forcing
  // someone to drag halfway across the drawer before it will snap into view.
  const open = moved ? translate < drawerDrag.base : translate < drawerDrag.max / 2;
  drawerDrag = null;
  if (moved) mapSheet.dataset.dragged = "true";
  setMapDrawerOpen(open);
}
mapSheetHandle.addEventListener("pointerup", finishMapDrawerDrag);
mapSheetHandle.addEventListener("pointercancel", finishMapDrawerDrag);
void clearRetiredClientData().catch(() => {});
initIdentity();
initHome();
initReport();
initAdmin();
initAdvisories();
initMapControls();
void initNames();
window.addEventListener("hashchange", () => route(true));
window.addEventListener("online", () => {
  if (!$("#v-map").hidden) void drawMap().catch(error => toast(error.message));
});
route();
