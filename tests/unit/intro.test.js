import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the supplied walkthrough is CSP-safe, relative, automatic, and has no visible slide controls", async () => {
  const [intro, css, script, server] = await Promise.all([
    source("intro.html"),
    source("css/intro.css"),
    source("js/intro.js"),
    source("scripts/serve.mjs")
  ]);

  assert.match(intro, /<link rel="stylesheet" href="\.\/css\/intro\.css">/);
  assert.match(intro, /<meta name="referrer" content="no-referrer">/);
  assert.match(intro, /<script src="\.\/js\/intro\.js" defer><\/script>/);
  assert.match(intro, /src="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /href="\.\/index\.html#map"/);
  assert.match(intro, /class="skip-link"/);
  assert.match(server, /index\\\.html\|intro\\\.html/);
  assert.doesNotMatch(intro, /<style[\s>]/);
  assert.doesNotMatch(intro, /<script>(?:\s|.)*?<\/script>/s);
  assert.doesNotMatch(intro, /https?:\/\//);
  assert.doesNotMatch(intro, /id="walkthrough-(?:previous|next|open-map)"/);
  assert.doesNotMatch(intro, /<button\b/);
  assert.match(intro, /CDRRMO REVIEW DESK/);
  assert.match(intro, /PPFM resident report/);
  assert.doesNotMatch(intro, /PPRM resident report/);
  assert.match(intro, /class="review-console" aria-hidden="true"/);
  assert.match(intro, /class="observation-meter" aria-hidden="true"/);
  assert.match(intro, /class="distribution-link" aria-hidden="true"/);
  assert.match(css, /\.app\.leaving/);
  assert.match(css, /@media\s*\(prefers-reduced-motion: reduce\)/);
  assert.match(script, /const AUTOPLAY_MS = 6500;/);
  assert.match(script, /const nextIndex = \(index \+ pages\.length\) % pages\.length;/);
  assert.match(script, /window\.location\.assign\("\.\/index\.html#map"\)/);
  assert.match(script, /intro\.addEventListener\("click"/);
  assert.match(script, /\["Enter", " "\]/);
  assert.match(script, /\["ArrowRight", "PageDown"\]/);
  assert.match(script, /\["ArrowLeft", "PageUp"\]/);
  assert.match(script, /pointerdown/);
  assert.match(script, /visibilitychange/);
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
