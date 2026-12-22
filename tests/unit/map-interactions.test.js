import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

test("map controls cancel a previous-visit location request and wait for clustered markers before opening a list selection", async () => {
  const [map, app] = await Promise.all([
    readFile(new URL("js/map.js", root), "utf8"),
    readFile(new URL("js/app.js", root), "utf8")
  ]);

  assert.match(map, /let boundaryLayerLoad;/);
  assert.match(map, /async function loadBoundaryLayer\(\)/);
  assert.match(map, /if \(!boundaryLayerLoad\) \{/);
  assert.match(map, /boundaryLayerLoad = loadBarangays\(\)/);
  assert.match(map, /boundaryLayerLoad = null;/);
  assert.match(map, /async function toggleBarangayBoundaries\(\)[\s\S]*?!mainMap\.hasLayer\(layer\)/);
  assert.match(map, /function mapViewVisible\(\) \{\s*return !\$\("#v-map"\)\.hidden;\s*\}/);
  assert.match(map, /if \(mapViewVisible\(\)\) toast\("Barangay boundary lines are unavailable/);
  assert.match(map, /toggleBarangayBoundaries\(\)\.catch\(error => \{\s*if \(mapViewVisible\(\)\) toast\(error\.message\);/);
  assert.match(map, /let locationRequest = 0;/);
  assert.match(map, /function cancelPendingMapLocation\(\) \{\s*if \(!locationPending\) return;[\s\S]*?locationRequest\+\+;/);
  assert.match(map, /export function cancelMapLocation\(\) \{[\s\S]*?cancelPendingMapLocation\(\);/);
  assert.match(app, /import \{ cancelMapLocation, drawMap, initMapControls, initNames, refreshMapLayout \} from "\.\/map\.js";/);
  assert.match(app, /if \(current !== "map"\) cancelMapLocation\(\);/);
  assert.match(map, /const request = \+\+locationRequest;[\s\S]*?if \(request !== locationRequest\) return;/);
  assert.match(map, /mainMap\.on\("movestart", cancelPendingMapLocation\)/);
  assert.match(map, /function focusReportFromList\(row\)/);
  assert.match(map, /const needsClusterZoom = mainMap\.getZoom\(\) < CFG\.CLUSTER_UNTIL_ZOOM;/);
  assert.match(map, /mainMap\.once\("zoomend", openSelectedReport\)/);
  assert.match(map, /button\(label, \(\) => focusReportFromList\(row\)\)/);
});

test("the report form starts with the complete controlled barangay list before boundaries load", async () => {
  const [map, report] = await Promise.all([
    readFile(new URL("js/map.js", root), "utf8"),
    readFile(new URL("js/report.js", root), "utf8")
  ]);

  assert.match(map, /import \{ BARANGAYS, loadBarangays \} from "\.\/geo\.js"/);
  assert.match(map, /options\(\$\("#bl"\), BARANGAYS\.map\(name => \[name, name\]\)\)/);
  assert.doesNotMatch(report, /if \(!choices\.length\) return normalized\.length >= 2 \? value\.trim\(\) : null;/);
});

test("selecting a report does not refresh away its popup after the programmatic map move", async () => {
  const map = await readFile(new URL("js/map.js", root), "utf8");

  assert.match(map, /skipViewportRefresh = true;/);
  assert.match(map, /mainMap\.once\("moveend", allowViewportRefresh\)/);
  assert.match(map, /fallback = setTimeout\(allowViewportRefresh, 500\)/);
  assert.match(map, /if \(!live \|\| \$\("#v-map"\)\.hidden \|\| skipViewportRefresh\) return;/);
});

test("panning refreshes viewport reports without replacing visible map content or reloading prone zones", async () => {
  const map = await readFile(new URL("js/map.js", root), "utf8");

  assert.match(map, /export async function drawMap\(\{ preserveContent = false \} = \{\}\)/);
  assert.match(map, /preserveContent \? null : API\.proneCells\(\)/);
  assert.match(map, /if \(!preserveContent\) \{\s+zones\.clearLayers\(\)/);
  assert.match(map, /if \(preserveContent && hasDrawn\) \{\s+setMapDataStatus\("Reports in this map area could not be updated\. Showing the previous map data\.", true\)/);
  assert.match(map, /mainMap\.on\("moveend", \(\) => \{[\s\S]*?drawMap\(\{ preserveContent: hasDrawn \}\)/);
});

test("the filter disclosure is operable exactly where the CSS leaves the toggle clickable", async () => {
  const [app, css] = await Promise.all([
    readFile(new URL("js/app.js", root), "utf8"),
    readFile(new URL("css/ppfm-public-map.css", root), "utf8")
  ]);

  assert.match(app, /const compactMapFilters = matchMedia\("\(max-width: 760px\)"\);/);
  assert.match(app, /const wideMapFilters = matchMedia\("\(min-width: 1024px\)"\);/);
  assert.match(app, /import \{ listenToMediaQuery \} from "\.\/media-query\.js";/);
  assert.match(app, /listenToMediaQuery\(compactMapFilters, syncMapFilterPanel\);/);
  assert.match(app, /listenToMediaQuery\(wideMapFilters, syncMapFilterPanel\);/);
  assert.match(app, /if \(compact\) mapFilterPanel\.open = false;\n {2}else if \(wide \|\| filtersWereCompact\) mapFilterPanel\.open = true;/);
  // The native Details shortcut may only be reversed where CSS already disables the toggle.
  assert.match(app, /if \(wideMapFilters\.matches && !mapFilterPanel\.open\) syncMapFilterPanel\(\);/);
  assert.match(app, /mapFilterSummary\.tabIndex = wide \? -1 : 0;/);

  const wideBlock = css.slice(css.indexOf("@media (min-width: 1024px)"));
  const wideRules = wideBlock.slice(0, wideBlock.indexOf("\n}\n"));
  assert.match(wideRules, /\.map-filter-panel > summary \{ pointer-events: none; \}/);
  assert.match(wideRules, /\.map-filter-panel > summary \.map-filter-toggle-icon \{ display: none; \}/);
});

test("the filter count ignores the period the select ships with", async () => {
  const app = await readFile(new URL("js/app.js", root), "utf8");

  assert.match(app, /const defaultPeriod = \$\("#per"\)\.querySelector\("option\[selected\]"\)\?\.value \?\? "month";/);
  assert.match(app, /const count = \[\$\("#per"\)\.value !== defaultPeriod, Boolean\(\$\("#brg"\)\.value\), Boolean\(\$\("#dep"\)\.value\)\]/);
  assert.match(app, /\$\("#clear-map-filters"\)\.onclick = \(\) => \{\n {2}\$\("#per"\)\.value = defaultPeriod;/);
});

test("a visited view starts at its heading rather than the map canvas", async () => {
  const app = await readFile(new URL("js/app.js", root), "utf8");

  // "#map" is both the route name and the Leaflet canvas, so the browser's fragment
  // scroll lands on the canvas and hides the heading, rainfall estimate, and tool band.
  assert.match(app, /function alignVisitedView\(\) \{/);
  assert.match(app, /if \(!heading \|\| heading\.getBoundingClientRect\(\)\.top >= 0\) return;/);
  assert.match(app, /heading\.scrollIntoView\(\{ block: "start" \}\);/);
  assert.match(app, /requestAnimationFrame\(alignVisitedView\);/);
  assert.match(app, /window\.addEventListener\("load", alignVisitedView\);/);
});

test("a pan cannot drop the chosen barangay filter when the boundary list is unavailable", async () => {
  const map = await readFile(new URL("js/map.js", root), "utf8");

  assert.match(map, /const chosen = \$\("#brg"\)\.value;/);
  assert.match(map, /if \(chosen && !names\.some\(name => name\.toLocaleLowerCase\("en-PH"\) === chosen\.toLocaleLowerCase\("en-PH"\)\)\) \{/);
  assert.match(map, /entries\.push\(\[chosen, chosen\]\);/);
});

test("a legend closed above the phone breakpoint is not reopened by a resize", async () => {
  const map = await readFile(new URL("js/map.js", root), "utf8");

  assert.match(map, /let legendChosenByResident = false;/);
  assert.match(map, /if \(compactMapControls\.matches\) setLegendVisible\(false\);\n {2}else if \(!legendChosenByResident\) setLegendVisible\(true\);/);
  assert.match(map, /\$\("#legend-toggle"\)\.onclick = \(\) => \{\n {4}legendChosenByResident = true;/);
});
