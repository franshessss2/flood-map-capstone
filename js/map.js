import { CFG, D, live } from "./config.js";
import { API } from "./api.js";
import { $, button, dd, finallyPromise, fmt, fmtDay, hasOwn, node, options, toast } from "./dom.js";
import { cutoff, esc, floodProneCells, groupCount } from "./domain.js";
import { BARANGAYS, loadBarangays } from "./geo.js";
import { depthLabel, getLocale, translate } from "./i18n.js";
import { listenToMediaQuery } from "./media-query.js";

export const L = globalThis.L;

function makeMap(id) {
  const map = L.map(id, { zoomAnimation: false, fadeAnimation: false }).setView(CFG.CENTER, 12);
  map.attributionControl.setPrefix(false);
  const credit = esc(CFG.TILES_ATTRIBUTION);
  const url = new URL(CFG.TILES_ATTRIBUTION_URL);
  const attribution = url.protocol === "https:" ? '<a href="' + esc(url.href) + '">' + credit + "</a>" : credit;
  L.tileLayer(CFG.TILES_URL, { maxZoom: 19, attribution }).addTo(map);
  return map;
}

export const mainMap = makeMap("map");
export const reportMap = makeMap("pin");
const markers = L.layerGroup().addTo(mainMap);
const zones = L.layerGroup().addTo(mainMap);
const reportMarkers = new Map();
let drawn = [];
let serverClusters = null;
let hasDrawn = false;
let sequence = 0;
let selectedMarker;
let userLocationMarker;
let userAccuracyCircle;
let locationRequest = 0;
let locationPending = false;
let barangayBoundaryLayer;
let boundaryLayerLoad;
let boundariesVisible = false;
let legendVisible = true;
// The phone toolbar carries its own legend control, so the inline legend starts hidden
// there. Above that breakpoint the resident's own choice stands.
let legendChosenByResident = false;
let skipViewportRefresh = false;
const compactMapControls = matchMedia("(max-width: 760px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
export function refreshMapLayout() {
  // The browser's visible viewport changes when a phone rotates or its browser chrome opens.
  // Leaflet needs an explicit recalculation after that change for each visible map.
  mainMap.invalidateSize({ pan: false, debounceMoveend: true });
  if (!$("#v-report").hidden) reportMap.invalidateSize({ pan: false, debounceMoveend: true });
}

function setLegendVisible(value) {
  legendVisible = value;
  $("#lg").hidden = !value;
  const control = $("#legend-toggle");
  control.setAttribute("aria-expanded", String(value));
  control.classList.toggle("is-active", value);
}

function setBoundaryBusy(busy) {
  const control = $("#map-boundaries");
  if (busy) control.setAttribute("aria-busy", "true");
  else control.removeAttribute("aria-busy");
}

function setBoundaryButton() {
  const control = $("#map-boundaries");
  control.setAttribute("aria-pressed", String(boundariesVisible));
  control.classList.toggle("is-active", boundariesVisible);
}

function mapViewVisible() {
  return !$("#v-map").hidden;
}

async function loadBoundaryLayer() {
  if (barangayBoundaryLayer) return barangayBoundaryLayer;
  if (!boundaryLayerLoad) {
    boundaryLayerLoad = loadBarangays().then(data => {
      if (!data.features?.length) return null;
      const line = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
      return L.geoJSON({ type: "FeatureCollection", features: data.features }, {
        style: {
          className: "brgy-boundary",
          color: line,
          weight: 1.25,
          opacity: .7,
          fillColor: line,
          fillOpacity: .025
        },
        onEachFeature: (feature, layer) => {
          const name = feature.properties?.name;
          if (!name) return;
          layer.bindTooltip("Brgy. " + name, { sticky: true, direction: "top" });
          layer.on("click", () => layer.openTooltip());
        }
      });
    }).then(layer => {
      if (layer) barangayBoundaryLayer = layer;
      return layer;
    });
    boundaryLayerLoad = finallyPromise(boundaryLayerLoad, () => { boundaryLayerLoad = null; });
  }
  return boundaryLayerLoad;
}

async function toggleBarangayBoundaries() {
  boundariesVisible = !boundariesVisible;
  setBoundaryButton();
  if (!boundariesVisible) {
    barangayBoundaryLayer?.remove();
    return;
  }
  let layer;
  setBoundaryBusy(true);
  try {
    layer = await loadBoundaryLayer();
  } catch (error) {
    if (!boundariesVisible) return;
    boundariesVisible = false;
    setBoundaryButton();
    throw error;
  } finally {
    setBoundaryBusy(false);
  }
  if (!layer) {
    if (boundariesVisible) {
      boundariesVisible = false;
      setBoundaryButton();
      if (mapViewVisible()) toast("Barangay boundary lines are unavailable. Try again when connected.");
    }
    return;
  }
  if (boundariesVisible && !mainMap.hasLayer(layer)) layer.addTo(mainMap);
}

function cancelPendingMapLocation() {
  if (!locationPending) return;
  locationPending = false;
  locationRequest++;
  $("#map-locate").disabled = false;
}

export function cancelMapLocation() {
  // A location permission response belongs to the map visit that started it. Retain the
  // map state between routes, but not a delayed request that could move it on return.
  cancelPendingMapLocation();
}

function centerOnUserLocation() {
  const control = $("#map-locate");
  if (!navigator.geolocation) {
    toast("Your browser does not support location. Pan the map or use the report location tools instead.");
    return;
  }
  const request = ++locationRequest;
  locationPending = true;
  control.disabled = true;
  navigator.geolocation.getCurrentPosition(position => {
    if (request !== locationRequest) return;
    locationPending = false;
    control.disabled = false;
    // The map may have been left while the browser was waiting for permission.
    if ($("#v-map").hidden) return;
    const { latitude, longitude, accuracy } = position.coords;
    const point = [latitude, longitude];
    const color = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    if (userLocationMarker) userLocationMarker.setLatLng(point);
    else userLocationMarker = L.circleMarker(point, {
      className: "user-dot", radius: 8, color: "#ffffff", weight: 3, fillColor: color, fillOpacity: 1, interactive: false
    }).addTo(mainMap);
    if (userAccuracyCircle) userAccuracyCircle.setLatLng(point).setRadius(accuracy);
    else userAccuracyCircle = L.circle(point, {
      className: "user-accuracy", radius: accuracy, color, weight: 1, opacity: .6, fillColor: color, fillOpacity: .1, interactive: false
    }).addTo(mainMap);
    mainMap.setView(point, Math.max(mainMap.getZoom(), 14), { animate: false });
    toast("Map centered on your device location.");
  }, () => {
    if (request !== locationRequest) return;
    locationPending = false;
    control.disabled = false;
    toast("Location is unavailable. Check permission or use the report location tools instead.");
  }, { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
}

function syncMapLegendForViewport() {
  // The compact phone toolbar includes a dedicated legend control. Do not leave the
  // full legend open beside it after a resize or rotation into that layout, and do not
  // reopen a legend the resident closed once the viewport grows back out of it.
  if (compactMapControls.matches) setLegendVisible(false);
  else if (!legendChosenByResident) setLegendVisible(true);
}

export function initMapControls() {
  $("#map-locate").onclick = centerOnUserLocation;
  // A manual pan or zoom is a newer map choice than a delayed permission result.
  mainMap.on("movestart", cancelPendingMapLocation);
  $("#map-boundaries").onclick = () => void toggleBarangayBoundaries().catch(error => {
    if (mapViewVisible()) toast(error.message);
  });
  $("#legend-toggle").onclick = () => {
    legendChosenByResident = true;
    setLegendVisible(!legendVisible);
  };
  listenToMediaQuery(compactMapControls, syncMapLegendForViewport);
  syncMapLegendForViewport();
  setBoundaryButton();
}

export async function barangayNames(extra = []) {
  const data = await loadBarangays().catch(() => null);
  const names = new Map();
  for (const name of [...(data?.names ?? []), ...extra]) {
    const key = name.toLocaleLowerCase("en-PH");
    if (!names.has(key)) names.set(key, name);
  }
  return Array.from(names.values()).sort((a, b) => a.localeCompare(b, "en-PH"));
}

export function initNames() {
  // Keep the controlled barangay list available before the boundary request finishes.
  // Without this baseline, a slow or offline boundary fetch briefly accepted arbitrary
  // barangay text even though the resident form is meant to use city names only.
  options($("#bl"), BARANGAYS.map(name => [name, name]));
  void barangayNames().then(names => options($("#bl"), names.map(name => [name, name])));
}

// Entrance motion is one-shot: the class is removed when the animation ends, and callers
// request it only for a fresh draw so panning and zooming never replay it.
function settleEntrance(element, index) {
  if (!element) return;
  element.style.setProperty("--i", String(Math.min(index, 12)));
  const done = event => {
    if (event.animationName !== "ppfm-marker-in") return;
    element.classList.remove("is-entering");
    element.removeEventListener("animationend", done);
  };
  element.addEventListener("animationend", done);
}

function addReportMarker(row, index = 0, entering = false) {
  const title = "Flood report in " + row.barangay;
  const icon = L.divIcon({ className: "flood-pin depth-" + (hasOwn(D, row.depth) ? row.depth : "ankle") + (entering ? " is-entering" : ""), iconSize: [18, 18] });
  const marker = L.marker([row.lat, row.lng], { icon, alt: title, title });
  const content = node("div", null, "map-popup");
  const place = node("strong", "Brgy. " + row.barangay);
  place.dataset.noTranslate = "";
  content.append(place, node("span", dd(row.depth)[0]), node("small", fmtDay(row.created_at)));
  if (row.note) {
    const note = node("p", row.note);
    note.dataset.noTranslate = "";
    content.append(note);
  }
  const photo = node("img");
  photo.alt = "Resident-submitted flood photo";
  photo.hidden = true;
  content.append(photo);
  marker.bindPopup(content);
  let photoTask = 0;
  marker.on("popupopen", async () => {
    const element = marker.getElement();
    if (selectedMarker && selectedMarker !== element) selectedMarker.classList.remove("is-selected");
    selectedMarker = element;
    element?.classList.add("is-selected");
    const task = ++photoTask;
    const url = await API.photo(row).catch(() => null);
    if (!url) return;
    if (task !== photoTask) {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      return;
    }
    photo.src = url;
    photo.hidden = false;
  });
  marker.on("popupclose", () => {
    const element = marker.getElement();
    element?.classList.remove("is-selected");
    if (selectedMarker === element) selectedMarker = null;
    photoTask++;
    if (photo.src.startsWith("blob:")) URL.revokeObjectURL(photo.src);
    photo.removeAttribute("src");
    photo.hidden = true;
  });
  marker.on("add", () => {
    const element = marker.getElement();
    element?.setAttribute("aria-label", title);
    if (entering) settleEntrance(element, index);
  });
  marker.addTo(markers);
  reportMarkers.set(row.id, marker);
}

function addClusterMarker(center, count, entering, index) {
  const title = count + " flood reports. Activate to zoom in.";
  const countNode = node("span", count);
  countNode.setAttribute("aria-hidden", "true");
  const icon = L.divIcon({ className: "flood-cluster" + (entering ? " is-entering" : ""), html: countNode, iconSize: [38, 38] });
  const marker = L.marker(center, { icon, title, alt: title });
  marker.on("add", () => {
    const element = marker.getElement();
    element?.setAttribute("aria-label", title);
    if (entering) settleEntrance(element, index);
  });
  marker.on("click", () => mainMap.setView(center, Math.max(mainMap.getZoom() + 1, CFG.CLUSTER_UNTIL_ZOOM), { animate: false }));
  marker.addTo(markers);
}

function renderMarkers(animate = false) {
  markers.clearLayers();
  reportMarkers.clear();
  const entering = animate && !reducedMotion.matches;
  let index = 0;
  const zoom = mainMap.getZoom();
  if (zoom >= CFG.CLUSTER_UNTIL_ZOOM) {
    drawn.forEach(row => addReportMarker(row, index++, entering));
    return;
  }
  // Server clusters (public_map_clusters) use the same 56px grid when available;
  // any fetch/RPC failure leaves serverClusters null and the client grouping below
  // produces the identical markers from the already-fetched public rows.
  if (Array.isArray(serverClusters)) {
    for (const cluster of serverClusters) {
      if (!cluster || !(cluster.count >= 1) || !Number.isFinite(cluster.lat) || !Number.isFinite(cluster.lng)) continue;
      if (cluster.count === 1) addReportMarker(cluster, index++, entering);
      else addClusterMarker(L.latLng(cluster.lat, cluster.lng), cluster.count, entering, index++);
    }
    return;
  }
  const cells = new Map();
  for (const row of drawn) {
    const point = mainMap.project([row.lat, row.lng], zoom);
    const key = [Math.floor(point.x / 56), Math.floor(point.y / 56)].join(",");
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(row);
  }
  for (const rows of cells.values()) {
    if (rows.length === 1) {
      addReportMarker(rows[0], index++, entering);
      continue;
    }
    const center = L.latLngBounds(rows.map(row => [row.lat, row.lng])).getCenter();
    addClusterMarker(center, rows.length, entering, index++);
  }
}

function setMapDataStatus(message, stale = false) {
  const status = $("#map-data-status");
  status.textContent = message;
  status.classList.toggle("is-stale", stale);
}

function renderMapFreshness(reportsOnly = false) {
  const sources = [API.freshness("reports"), ...(reportsOnly ? [] : [API.freshness("prone-cells")])].filter(Boolean);
  const copy = reportsOnly ? {
    available: "Reports in this map area are available.",
    cached: "Reports in this map area served by the shared service cache, updated {date}.",
    fetched: "Reports in this map area fetched at {date}."
  } : {
    available: "Map data is available.",
    cached: "Map data served by the shared service cache, updated {date}.",
    fetched: "Map data fetched at {date}."
  };
  if (!sources.length) {
    setMapDataStatus(translate(copy.available, getLocale()));
    return;
  }
  const sharedCached = sources.filter(source => source.sharedCached);
  const timestamp = Math.min(...(sharedCached.length ? sharedCached : sources).map(source => source.updatedAt));
  if (sharedCached.length) {
    setMapDataStatus(translate(copy.cached, getLocale(), { date: fmt(timestamp) }));
    return;
  }
  setMapDataStatus(translate(copy.fetched, getLocale(), { date: fmt(timestamp) }));
}

function focusReportFromList(row) {
  const openSelectedReport = () => {
    const marker = reportMarkers.get(row.id);
    marker?.openPopup();
    marker?.getElement()?.focus();
  };
  const needsClusterZoom = mainMap.getZoom() < CFG.CLUSTER_UNTIL_ZOOM;
  // This movement selects an already-rendered report. A viewport refresh would clear and
  // recreate that marker just after its popup opens, so skip this one programmatic move.
  skipViewportRefresh = true;
  let fallback;
  const allowViewportRefresh = () => {
    skipViewportRefresh = false;
    clearTimeout(fallback);
  };
  mainMap.once("moveend", allowViewportRefresh);
  fallback = setTimeout(allowViewportRefresh, 500);
  // Pure pans are short and animated; zoom changes stay instant because markers are rebuilt on zoomend.
  const animatePan = !needsClusterZoom && !reducedMotion.matches;
  if (needsClusterZoom) mainMap.once("zoomend", openSelectedReport);
  else if (animatePan) mainMap.once("moveend", openSelectedReport);
  mainMap.setView([row.lat, row.lng], CFG.CLUSTER_UNTIL_ZOOM, { animate: animatePan, duration: 0.3 });
  if (!needsClusterZoom && !animatePan) openSelectedReport();
}

function renderReportList() {
  const locale = getLocale();
  const shown = drawn.slice(0, 50);
  $("#map-list-heading").textContent = translate("Reports in this view (" + drawn.length + ")", locale);
  $("#map-list").replaceChildren(...shown.map(row => {
    const item = node("li");
    const label = row.barangay + " · " + depthLabel(row.depth, locale) + " · " + fmtDay(row.created_at);
    item.append(button(label, () => focusReportFromList(row)));
    return item;
  }));
  $("#map-list-limit").hidden = drawn.length <= shown.length;
  // An empty list only means the filters excluded everything when filters were chosen.
  // With the shipped defaults the area simply has no verified reports yet, and offering to
  // clear filters nobody set is misleading. The filter panel publishes that state to the
  // DOM through the same class that highlights it.
  const filtered = Boolean($("#map-filter-panel")?.classList.contains("has-active-filters"));
  const empty = $("#map-list-empty");
  empty.textContent = filtered
    ? "No verified flood reports match these filters."
    : "No verified flood reports in this map area yet.";
  empty.hidden = drawn.length > 0;
  $("#clear-map-filters").hidden = drawn.length > 0 || !filtered;
}

export async function drawMap({ preserveContent = false } = {}) {
  const request = ++sequence;
  const loading = $("#map-list-loading");
  if (preserveContent) {
    // Panning should update only the reports that belong to the new viewport. Keep the
    // existing markers, list, and summary visible while that small request completes.
    setMapDataStatus("Updating reports in this map area…");
  } else {
    hasDrawn = false;
    setMapDataStatus("Loading latest map data…");
    loading.hidden = false;
    $("#map-error").hidden = true;
    $("#map-list-error").hidden = true;
    $("#map-list-empty").hidden = true;
    $("#clear-map-filters").hidden = true;
    for (const id of ["k1", "k2", "k3"]) {
      $("#" + id).classList.add("skeleton");
      $("#" + id).textContent = "Loading";
    }
    $("#map-list").replaceChildren(...Array.from({ length: 3 }, () => {
      const item = node("li", "Loading report", "skeleton");
      return item;
    }));
  }
  $("#map-kpis").setAttribute("aria-busy", "true");
  try {
    if (!preserveContent) mainMap.invalidateSize();
    const bounds = mainMap.getBounds();
    const view = { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() };
    const zoom = mainMap.getZoom();
    const clusterFilters = { depth: $("#dep")?.value || null, barangay: $("#brg")?.value || null };
    const fromTs = cutoff($("#per")?.value);
    if (Number.isFinite(fromTs)) clusterFilters.from = new Date(fromTs).toISOString();
    const clusterPromise = zoom < CFG.CLUSTER_UNTIL_ZOOM
      ? API.publicMapClusters(view, zoom, clusterFilters).catch(() => null)
      : Promise.resolve(null);
    const [history, prone, clusters] = await Promise.all([
      API.listPublic(view),
      preserveContent ? null : API.proneCells(),
      clusterPromise
    ]);
    const names = await barangayNames(history.map(row => row.barangay));
    if (request !== sequence) return;
    serverClusters = zoom < CFG.CLUSTER_UNTIL_ZOOM && Array.isArray(clusters?.clusters) ? clusters.clusters : null;
    const depth = $("#dep").value;
    const barangay = $("#brg").value.toLocaleLowerCase("en-PH");
    const from = cutoff($("#per").value);
    drawn = history.filter(row => Date.parse(row.created_at) >= from && (!depth || row.depth === depth) && (!barangay || row.barangay.toLocaleLowerCase("en-PH") === barangay));
    // The option list follows the barangays the boundary data knows plus this viewport's
    // reports. When the boundary request is unavailable, rebuilding from the viewport alone
    // would drop a chosen barangay and silently reset the filter, so keep the selection.
    const chosen = $("#brg").value;
    const entries = names.map(name => [name, name]);
    if (chosen && !names.some(name => name.toLocaleLowerCase("en-PH") === chosen.toLocaleLowerCase("en-PH"))) {
      entries.push([chosen, chosen]);
    }
    options($("#brg"), entries, "All barangays");

    if (!preserveContent) {
      zones.clearLayers();
      const zoneColor = getComputedStyle(document.documentElement).getPropertyValue("--danger").trim();
      const proneCells = prone ?? floodProneCells(history);
      proneCells.forEach(cell => {
        const info = node("span", cell.count + " verified reports within " + CFG.PRONE_DAYS + " days");
        L.circle([cell.lat, cell.lng], { className: "flood-zone", radius: CFG.PRONE_RADIUS, color: zoneColor, weight: 2, fillOpacity: .15 })
          .bindTooltip(info).addTo(zones);
      });
    }
    renderMarkers(!preserveContent);
    renderReportList();
    renderMapFreshness(preserveContent);
    hasDrawn = true;
    const nameMap = new Map(names.map(name => [name.toLocaleLowerCase("en-PH"), name]));
    const counts = groupCount(drawn, row => nameMap.get(row.barangay.toLocaleLowerCase("en-PH")) ?? row.barangay)
      .sort((a, b) => b[1] - a[1]);
    // Phase-2 prep: when the server-cluster RPC answered for this viewport, its
    // totals describe the identical filtered set, so the KPIs come from there.
    // Individual rows are still fetched for the report list and filter options
    // until report volume justifies skipping that fetch at low zoom; the drawn
    // counts remain the fallback whenever no cluster totals are available.
    const clusterTotals = clusters && Number.isFinite(Number(clusters.total)) ? clusters : null;
    $("#k1").textContent = clusterTotals ? Number(clusters.total) : drawn.length;
    $("#k2").textContent = clusterTotals && Number.isFinite(Number(clusters.barangay_count))
      ? Number(clusters.barangay_count)
      : counts.length;
    $("#k3").textContent = clusterTotals ? (clusters.top_barangay ?? "—") : (counts[0]?.[0] ?? "—");
    for (const id of ["k1", "k2", "k3"]) $("#" + id).classList.remove("skeleton");
  } catch (error) {
    if (request !== sequence) return;
    if (preserveContent && hasDrawn) {
      setMapDataStatus("Reports in this map area could not be updated. Showing the previous map data.", true);
      return;
    }
    $("#map-error-message").textContent = error?.message
      ? "Verified reports could not be loaded: " + error.message
      : "Verified reports could not be loaded.";
    $("#map-error").hidden = false;
    $("#map-list-error").hidden = false;
    setMapDataStatus("Map data could not be loaded. Reconnect and try again.", true);
    $("#map-list").replaceChildren();
    $("#map-list-loading").hidden = true;
    for (const id of ["k1", "k2", "k3"]) {
      $("#" + id).classList.remove("skeleton");
      $("#" + id).textContent = "Unavailable";
    }
  } finally {
    if (request === sequence) {
      if (!preserveContent) loading.hidden = true;
      $("#map-kpis").setAttribute("aria-busy", "false");
    }
  }
}

mainMap.on("zoomend", () => renderMarkers());
let viewportTimer;
mainMap.on("moveend", () => {
  if (!live || $("#v-map").hidden || skipViewportRefresh) return;
  clearTimeout(viewportTimer);
  viewportTimer = setTimeout(() => {
    if (!$("#v-map").hidden) void drawMap({ preserveContent: hasDrawn });
  }, 180);
});
document.addEventListener("ppfm:localechange", () => {
  if (!hasDrawn) return;
  renderReportList();
  renderMapFreshness();
});
