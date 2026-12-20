import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the redesigned walkthrough is self-hosted, CSP-safe, automatic, and has only the requested controls removed", async () => {
  const [intro, server, redirect] = await Promise.all([
    source("intro.html"),
    source("scripts/serve.mjs"),
    source("js/intro-redirect.js")
  ]);
  const scriptPath = intro.match(/<script type="module" crossorigin src="\.\/(intro-assets\/main-[\w-]+\.js)"><\/script>/)?.[1];
  const stylesheetPath = intro.match(/<link rel="stylesheet" crossorigin href="\.\/(intro-assets\/main-[\w-]+\.css)">/)?.[1];

  assert.ok(scriptPath, "the intro must load its self-hosted behavior bundle");
  assert.ok(stylesheetPath, "the intro must load its self-hosted stylesheet");
  const [script, css] = await Promise.all([source(scriptPath), source(stylesheetPath)]);

  assert.match(intro, /<meta name="referrer" content="no-referrer"/);
  assert.match(intro, /<script src="\.\/js\/intro-redirect\.js"><\/script>/);
  assert.match(intro, /href="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /<div id="root"><\/div>/);
  assert.match(server, /index\\.html\|intro\\.html/);
  assert.match(server, /intro-assets/);
  assert.doesNotMatch(intro, /<script(?![^>]*\bsrc=)[^>]*>/);
  assert.doesNotMatch(intro, /https?:\/\//);
  assert.doesNotMatch(intro, /data-arena-|rrweb|designarena\.ai|data-element-picker/i);
  assert.doesNotMatch(script, /data-arena-|rrweb|designarena\.ai|data-element-picker/i);
  assert.doesNotMatch(intro + script, /PPRM/);

  for (const removedControl of ["Skip to map", "Open menu", "Previous step", "Next step", "Pause automatic slideshow"]) {
    assert.doesNotMatch(intro + script, new RegExp(removedControl));
  }
  assert.match(script, /index\.html#map/);
  assert.match(script, /location\.assign/);
  assert.match(script, /prefers-reduced-motion/);
  assert.match(script, /visibilitychange/);
  assert.match(script, /ArrowRight/);
  assert.match(script, /ArrowLeft/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /\.intro-shell/);

  const handoff = (hash = "") => {
    const targets = [];
    runInNewContext(redirect, { location: { hash, replace: target => targets.push(target) } });
    return targets;
  };
  assert.deepEqual(handoff("#map"), ["./index.html#map"]);
  assert.deepEqual(handoff("#not-a-route"), []);
});

test("the bare browser entry uses the intro while map, CDRRMO, and recovery routes remain direct", async () => {
  const [entry, index, app] = await Promise.all([
    source("js/entry.js"),
    source("index.html"),
    source("js/app.js")
  ]);

  assert.match(index, /<script src="\.\/js\/entry\.js"><\/script>/);
  assert.match(entry, /if \(!location\.hash && !location\.search\) location\.replace\("\.\/intro\.html"\);/);
  assert.match(entry, /Hash routes \(including the[\s\S]*?password-recovery routes\)/);
  assert.match(app, /const current = Object\.hasOwn\(views, hash\) \? hash : "map";/);
  assert.match(app, /admin: showAdmin/);

  const redirects = (hash = "", search = "") => {
    const targets = [];
    runInNewContext(entry, { location: { hash, search, replace: target => targets.push(target) } });
    return targets;
  };
  assert.deepEqual(redirects(), ["./intro.html"]);
  assert.deepEqual(redirects("#map"), []);
  assert.deepEqual(redirects("#admin"), []);
  assert.deepEqual(redirects("#access_token=one&type=recovery"), []);
  assert.deepEqual(redirects("", "?type=recovery"), []);
});

test("public reporting config uses the Turnstile site key without browser secrets", async () => {
  const [config, report, api] = await Promise.all([
    source("js/config.js"),
    source("js/report.js"),
    source("js/api.js")
  ]);

  assert.match(config, /REPORT_MODE: "edge"/);
  assert.match(config, /TURNSTILE_SITE_KEY: "0x[0-9A-Za-z_-]+"/);
  assert.doesNotMatch(config, /TURNSTILE_SECRET_KEY|IP_HASH_KEY|REPORT_WEBHOOK_SECRET|SERVICE_ROLE/i);
  assert.match(report, /action: "submit_report"/);
  assert.match(api, /\/functions\/v1\/submit-report/);
});

test("native wrappers and installed PWA begin at the hosted walkthrough and allow its same-origin map handoff", async () => {
  const [desktop, android, androidBuild, androidManifest, androidTheme, desktopPackage, manifest] = await Promise.all([
    source("desktop/main.cjs"),
    source("android/app/src/main/java/com/ppfm/floodmap/MainActivity.kt"),
    source("android/app/build.gradle.kts"),
    source("android/app/src/main/AndroidManifest.xml"),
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
  assert.match(android, /allowContentAccess = false/);
  assert.match(android, /override fun onPageStarted\(view: WebView, url: String, favicon: Bitmap\?\)[\s\S]*?view\.settings\.allowContentAccess = false/);
  assert.match(android, /override fun onPermissionRequest\(request: PermissionRequest\)[\s\S]*?request\.deny\(\)/);
  assert.match(android, /private var pendingFileChooser: ValueCallback<Array<Uri>>\? = null/);
  assert.match(android, /override fun onShowFileChooser\(/);
  assert.match(android, /view !== webView \|\| !isApprovedPpfmUri\(Uri\.parse\(view\.url \?: ""\)\)/);
  assert.match(android, /onShowFileChooser[\s\S]*?view\.settings\.allowContentAccess = true/);
  assert.match(android, /Intent\(Intent\.ACTION_OPEN_DOCUMENT\)/);
  assert.match(android, /addCategory\(Intent\.CATEGORY_OPENABLE\)/);
  assert.match(android, /arrayOf\("image\/jpeg", "image\/png", "image\/webp"\)/);
  assert.match(android, /Intent\.FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(android, /ActivityNotFoundException[\s\S]*?Photo picker is unavailable/);
  assert.match(android, /uri\?\.takeIf \{ it\.scheme == "content" \}\?\.let \{ arrayOf\(it\) \}/);
  assert.match(android, /private fun cancelPendingFileChooser\(\)/);
  assert.doesNotMatch(android, /ACTION_GET_CONTENT|ACTION_IMAGE_CAPTURE/);
  assert.doesNotMatch(android, /restoreState|saveState/);
  assert.match(androidBuild, /versionCode = 7/);
  assert.match(androidBuild, /versionName = "1\.1\.3"/);
  assert.doesNotMatch(androidManifest, /READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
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
