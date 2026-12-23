import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the PPFM public-map redesign keeps the established map route and self-hosted assets", async () => {
  const [html, css, app, map, report] = await Promise.all([
    source("index.html"),
    source("css/ppfm-public-map.css"),
    source("js/app.js"),
    source("js/map.js"),
    source("js/report.js")
  ]);

  assert.match(html, /href="\.\/css\/ppfm-public-map\.css"/);
  assert.match(html, /id="v-map"/);
  assert.match(html, /id="map"/);
  assert.match(html, /href="\.\/map"/);
  assert.match(html, /<h1>PPFM<\/h1>/);
  assert.match(html, /<div class="nav-actions">[\s\S]*?class="intro-link" href="\.\/intro\.html"/);
  assert.doesNotMatch(css, /\.site-nav \.intro-link \{ display: none;/);
  assert.match(css, /\.site-civic-strip \{[\s\S]*?padding-top: 0;/);
  assert.doesNotMatch(css, /\.site-civic-strip \{[\s\S]*?padding-top: env\(safe-area-inset-top\)/);
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?\.map-tools \{ display: grid; grid-template-columns: repeat\(3, 48px\); width: max-content;/);
  assert.match(css, /\.map-tools button \{ width: 48px; min-height: 48px; justify-content: center; padding: 0; \}/);
  assert.match(css, /\.map-tools button \{[\s\S]*?min-height: 44px;/);
  assert.match(css, /\.map-filters select \{ min-height: 44px;/);
  assert.match(css, /\.map-filters \{[\s\S]*?position: static;[\s\S]*?width: auto;[\s\S]*?min-width: 0;[\s\S]*?max-width: none;/);
  assert.match(css, /\.map-action \{ top: auto; right: auto; left: 12px; bottom: 12px;/);
  assert.match(css, /body\.map-sheet-active \.map-report-sheet \{[\s\S]*?position: static;[\s\S]*?bottom: auto;[\s\S]*?height: auto;/);
  assert.match(css, /body\.map-sheet-active \.map-sheet-controls \{ display: none; \}/);
  assert.match(app, /const compactMapFilters = matchMedia\("\(max-width: 760px\)"\);/);
  assert.match(app, /const wideMapFilters = matchMedia\("\(min-width: 1024px\)"\);/);
  assert.match(app, /const isMapPath = current === "map" && link\.pathname\?\.endsWith\("\/map"\);/);
  assert.match(report, /location\.replace\("\.\/map"\)/);
  assert.match(app, /import \{ listenToMediaQuery \} from "\.\/media-query\.js";/);
  assert.match(app, /listenToMediaQuery\(compactMapFilters, syncMapFilterPanel\);/);
  assert.match(app, /listenToMediaQuery\(wideMapFilters, syncMapFilterPanel\);/);
  assert.match(app, /mapFilterSummary\.tabIndex = wide \? -1 : 0;/);
  assert.match(app, /if \(wideMapFilters\.matches && !mapFilterPanel\.open\) syncMapFilterPanel\(\);/);
  assert.match(map, /const compactMapControls = matchMedia\("\(max-width: 760px\)"\);/);
  assert.match(map, /import \{ listenToMediaQuery \} from "\.\/media-query\.js";/);
  assert.match(map, /listenToMediaQuery\(compactMapControls, syncMapLegendForViewport\);/);
  assert.doesNotMatch(html, /id="last-updated"/);
  assert.doesNotMatch(html, /data-arena|rrweb|designarena|element-picker/i);
  assert.doesNotMatch(css, /@import\s+url\s*\(/i);
  assert.match(css, /\.site-nav \.public-links a\[aria-current="page"\][\s\S]*?box-shadow: none;/);
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?\.site-nav \.nav-actions \{ display: flex; flex-wrap: wrap; width: 100%; justify-content: flex-end; gap: 6px; margin-left: auto; \}[\s\S]*?\.site-nav \.nav-actions > \* \{ width: auto; \}/);
  assert.match(css, /\.site-nav \.nav-actions \.intro-link,[\s\S]*?\.site-nav \.nav-actions a\.p,[\s\S]*?\.site-nav \.nav-actions \.language-toggle \{ min-height: 44px; \}/);
  // The final phone pass owns the cascade after the older redesign blocks: controls stack
  // rather than shrinking into a second visual column, and the map action clears the
  // attribution strip.
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?\.map-toolbar \{\n\x20{4}display: grid;\n\x20{4}grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /\.map-toolbar > \.home-rainfall \{[\s\S]*?width: 100%;[\s\S]*?flex: none;/);
  assert.match(css, /\.map-action \{\n\x20{4}top: 12px;\n\x20{4}right: 12px;\n\x20{4}bottom: auto;\n\x20{4}left: auto;/);
  assert.match(css, /\.footer-links a \{ min-height: 44px; align-items: center; \}/);
});


test("the rainfall estimate belongs to the map tool band, not the heading", async () => {
  const [html, css, base] = await Promise.all([
    source("index.html"),
    source("css/ppfm-public-map.css"),
    source("css/styles.css")
  ]);

  // The card closes the tool band, ahead of the freshness line and the map itself.
  assert.match(html, /<div class="map-tools"[\s\S]*?<\/div>\s*<section id="home-rainfall"/);
  assert.match(html, /<section id="home-rainfall"[\s\S]*?<\/section>\s*<\/div>\s*<div class="map-canvas-column">[\s\S]*?<p id="map-data-status"/);
  // It hugs the band's right edge and shrinks before it wraps.
  assert.match(css, /\.map-toolbar \{ grid-column: 1 \/ -1; justify-content: flex-start; margin: 0 0 8px; \}/);
  assert.match(css, /@media \(min-width: 761px\) \{[\s\S]*?\.map-workspace \{ padding-top: 40px; \}/);
  assert.match(css, /\.map-toolbar > \.home-rainfall \{ flex: 1 1 20rem; min-width: 0; margin: 0; margin-inline-start: auto; \}/);
  // No header grid column parks it beside the title any more.
  assert.doesNotMatch(base, /#v-map > #home-rainfall/);
  // A status message must not sit on top of the fixed quick-report bar on the phone layout.
  assert.match(base, /body\.mobile-cta-visible #toast \{ bottom: calc\(76px \+ env\(safe-area-inset-bottom\)\); \}/);
  // Keep a small rounding margin above the 44px compact target floor in Chromium's
  // narrow emulated-phone layout.
  assert.match(base, /#report-step-1 input, #report-step-1 button \{ min-height: 45px; \}/);
  assert.match(base, /@media \(max-width: 760px\) \{[\s\S]*?dialog \{[\s\S]*?max-height: calc\(100dvh - 24px\);[\s\S]*?overflow: auto;/);
  assert.match(base, /@media \(max-width: 365px\) \{[\s\S]*?\.field-pair \{ grid-template-columns: minmax\(0, 1fr\)/);
});

test("critical phone enhancements keep a baseline WebView fallback", async () => {
  const [base, publicMap, tokens] = await Promise.all([
    source("css/styles.css"),
    source("css/ppfm-public-map.css"),
    source("css/tokens.css")
  ]);

  assert.match(base, /\.report-steps li\.is-complete/);
  assert.match(base, /\.depth-choice\.is-selected/);
  assert.match(publicMap, /\.identity\.has-site-seal \.brand-mark/);
  assert.match(publicMap, /\.depth-choice\.is-selected/);
  assert.match(tokens, /--sheet-half-height: 48vh;/);
  assert.match(tokens, /@supports \(height: 1dvh\)/);
});

test("the empty verified-report state is centered inside the map report card", async () => {
  const base = await source("css/styles.css");

  assert.match(base, /\.map-reports #map-list-empty \{ margin: 8px 0; color: var\(--ink\); text-align: center; \}/);
});

function pngDimensions(bytes) {
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "expected a PNG asset");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test("the supplied PPFM artwork anchors visible, installed, and native product identities", async () => {
  const [publicMap, intro, orientationStyles, manifestSource, icon192, icon512, maskable512, androidIcon, androidForeground] = await Promise.all([
    source("index.html"),
    source("intro.html"),
    source("css/orientation.css"),
    source("manifest.webmanifest"),
    readFile(new URL("icons/icon-192.png", root)),
    readFile(new URL("icons/icon-512.png", root)),
    readFile(new URL("icons/maskable-512.png", root)),
    readFile(new URL("android/app/src/main/res/mipmap-mdpi/ic_launcher.png", root)),
    readFile(new URL("android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.png", root))
  ]);
  const manifest = JSON.parse(manifestSource);

  assert.match(publicMap, /<img class="brand-mark" src="\.\/icons\/icon-192\.png" width="46" height="46" alt="">/);
  assert.doesNotMatch(publicMap, /<svg class="brand-mark"/);
  assert.match(intro, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(intro, /rel="apple-touch-icon" href="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /<img src="\.\/icons\/icon-192\.png" width="46" height="46" alt="">/);
  assert.match(orientationStyles, /\.brand img \{ width: 46px; height: 46px;/);
  assert.match(await source("css/ppfm-public-map.css"), /\.brand-mark \{ padding: 0; \}/);

  assert.equal(manifest.short_name, "PPFM");
  assert.deepEqual(manifest.icons.map(icon => [icon.src, icon.sizes, icon.purpose]), [
    ["./icons/icon-192.png", "192x192", "any"],
    ["./icons/icon-512.png", "512x512", "any"],
    ["./icons/maskable-512.png", "512x512", "maskable"]
  ]);
  assert.deepEqual(pngDimensions(icon192), { width: 192, height: 192 });
  assert.deepEqual(pngDimensions(icon512), { width: 512, height: 512 });
  assert.deepEqual(pngDimensions(maskable512), { width: 512, height: 512 });
  assert.deepEqual(pngDimensions(androidIcon), { width: 48, height: 48 });
  assert.deepEqual(pngDimensions(androidForeground), { width: 432, height: 432 });
});

test("map motion is gated by reduced-motion preference and pauses in hidden tabs", async () => {
  const [css, map] = await Promise.all([
    source("css/ppfm-public-map.css"),
    source("js/map.js")
  ]);

  const motionBlock = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
  const gatedBlock = motionBlock.slice(0, motionBlock.indexOf("\n}\n"));
  for (const rule of [
    "@keyframes ppfm-marker-in",
    "@keyframes ppfm-fade-in",
    "@keyframes ppfm-busy",
    ".leaflet-marker-icon.flood-pin.is-entering::before",
    ".leaflet-marker-icon.flood-cluster.is-entering span",
    ".flood-zone, .brgy-boundary, .user-accuracy",
    ".user-dot",
    "#map-boundaries[aria-busy=\"true\"]"
  ]) {
    assert.ok(gatedBlock.includes(rule), `Entrance motion must stay inside the no-preference block: ${rule}`);
  }
  for (const selector of [".leaflet-marker-icon.flood-pin.is-entering::before", ".leaflet-marker-icon.flood-cluster.is-entering span", ".flood-zone", ".brgy-boundary", ".user-accuracy", ".user-dot", "#map-boundaries"]) {
    assert.ok(css.includes(`html.motion-paused ${selector}`), `Hidden tabs must pause: ${selector}`);
  }

  assert.match(map, /const reducedMotion = matchMedia\("\(prefers-reduced-motion: reduce\)"\);/);
  assert.match(map, /const entering = animate && !reducedMotion\.matches;/);
  assert.match(map, /renderMarkers\(!preserveContent\);/);
  assert.match(map, /mainMap\.on\("zoomend", \(\) => renderMarkers\(\)\);/);
  assert.match(map, /const animatePan = !needsClusterZoom && !reducedMotion\.matches;/);
  assert.match(map, /setView\(\[row\.lat, row\.lng\], CFG\.CLUSTER_UNTIL_ZOOM, \{ animate: animatePan, duration: 0\.3 \}\);/);
  assert.match(map, /if \(!needsClusterZoom && !animatePan\) openSelectedReport\(\);/);
  assert.match(map, /element\.classList\.remove\("is-entering"\);/);
  assert.match(map, /if \(busy\) control\.setAttribute\("aria-busy", "true"\);/);
  assert.match(map, /\} finally \{\n {4}setBoundaryBusy\(false\);/);
});

test("the redesign honors reduced motion and keeps selected-pin feedback finite", async () => {
  const css = await source("css/ppfm-public-map.css");

  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /\.leaflet-marker-icon\.flood-pin\.is-selected::before \{ animation-duration: 180ms;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.map-action::before \{ display: none; animation: none !important; \}/);

  const finalHighContrastBlock = css.slice(css.lastIndexOf("@media (prefers-contrast: more)"));
  assert.match(finalHighContrastBlock, /--focus: #000000;/);
  assert.match(finalHighContrastBlock, /@media \(prefers-color-scheme: dark\)[\s\S]*?--focus: #ffffff;/);
});
