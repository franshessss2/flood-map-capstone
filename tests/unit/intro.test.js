import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("hosted walkthrough is CSP-safe and opens only the approved shared map", async () => {
  const [intro, css, script, prototype] = await Promise.all([
    source("intro.html"),
    source("css/intro.css"),
    source("js/intro.js"),
    source("prototypes/deepseek-ui-concept.html")
  ]);

  assert.match(intro, /<link rel="stylesheet" href="\.\/css\/intro\.css">/);
  assert.match(intro, /<script src="\.\/js\/intro\.js" defer><\/script>/);
  assert.doesNotMatch(intro, /<style[\s>]/);
  assert.doesNotMatch(intro, /<script>(?:\s|.)*?<\/script>/s);
  assert.match(intro, /src="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /https:\/\/flood-map-capstone\.pages\.dev\/#map/);
  assert.match(css, /\.walkthrough-steps/);
  assert.match(script, /const sharedMapUrl = 'https:\/\/flood-map-capstone\.pages\.dev\/#map';/);
  assert.match(script, /window\.location\.assign\(sharedMapUrl\)/);
  assert.match(script, /let autoplayFinished = false;/);
  assert.match(script, /autoplayFinished \|\| document\.hidden/);
  assert.doesNotMatch(script, /%pages\.length/);
  assert.match(prototype, /url=\.\.\/intro\.html/);
});

test("native wrappers and installed PWA begin at the hosted walkthrough", async () => {
  const [desktop, android, androidBuild, androidTheme, desktopPackage, manifest] = await Promise.all([
    source("desktop/main.cjs"),
    source("android/app/src/main/java/com/ppfm/floodmap/MainActivity.kt"),
    source("android/app/build.gradle.kts"),
    source("android/app/src/main/res/values/themes.xml"),
    source("desktop/package.json"),
    source("manifest.webmanifest")
  ]);

  assert.match(desktop, /const APP_ORIGIN = "https:\/\/flood-map-capstone\.pages\.dev";/);
  assert.match(desktop, /const APP_URL = `\$\{APP_ORIGIN\}\/intro\.html`;/);
  assert.match(desktop, /parsed\?\.origin === APP_ORIGIN/);
  assert.match(desktop, /will-redirect[\s\S]*?event\.preventDefault\(\);/);
  assert.doesNotMatch(desktop, /will-redirect[\s\S]{0,260}openExternalIfSafe/);
  assert.match(android, /private const val APP_URL = "\$APP_ORIGIN\/intro\.html"/);
  assert.match(android, /candidate\.scheme == "https"/);
  assert.match(android, /candidate\.port == approved\.port/);
  assert.match(android, /request\.hasGesture\(\)/);
  assert.match(android, /setAcceptThirdPartyCookies\(this, false\)/);
  assert.doesNotMatch(android, /restoreState|saveState/);
  assert.match(androidBuild, /versionCode = 6/);
  assert.match(androidBuild, /versionName = "1\.1\.2"/);
  assert.doesNotMatch(androidTheme, /android:windowOptOutEdgeToEdgeEnforcement/);
  assert.match(android, /Build\.VERSION\.SDK_INT >= 36/);
  assert.match(android, /Intent\(Intent\.ACTION_VIEW, Uri\.parse\(APP_URL\)\)/);
  assert.match(android, /applyWebViewInsets/);
  assert.match(android, /WindowInsetsCompat\.Type\.systemBars/);
  assert.match(android, /View\.OVER_SCROLL_NEVER/);
  assert.match(android, /applySystemBarStyle/);
  assert.match(android, /private var webView: WebView\? = null/);
  assert.doesNotMatch(android, /private lateinit var webView/);
  assert.match(android, /override fun onRenderProcessGone\(view: WebView, detail: RenderProcessGoneDetail\): Boolean/);
  assert.match(android, /onRenderProcessGone[\s\S]*?showWebViewUnavailable\(\)[\s\S]*?return true/);
  assert.equal(JSON.parse(desktopPackage).version, "1.1.0");

  const installedStart = new URL(JSON.parse(manifest).start_url, "https://flood-map-capstone.pages.dev/");
  assert.equal(installedStart.pathname, "/intro.html");
  assert.equal(installedStart.hash, "");
});
