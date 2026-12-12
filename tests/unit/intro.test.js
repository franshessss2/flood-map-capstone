import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("hosted walkthrough is CSP-safe and opens only the approved shared map", async () => {
  const [intro, css, script, server] = await Promise.all([
    source("intro.html"),
    source("css/intro.css"),
    source("js/intro.js"),
    source("scripts/serve.mjs")
  ]);

  assert.match(intro, /<link rel="stylesheet" href="\.\/css\/intro\.css">/);
  assert.match(intro, /<meta name="referrer" content="no-referrer">/);
  assert.match(intro, /<script src="\.\/js\/intro\.js" defer><\/script>/);
  assert.match(server, /index\\\.html\|intro\\\.html/);
  assert.doesNotMatch(intro, /<style[\s>]/);
  assert.doesNotMatch(intro, /<script>(?:\s|.)*?<\/script>/s);
  assert.match(intro, /src="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /https:\/\/flood-map-capstone\.pages\.dev\/#map/);
  assert.match(css, /\.walkthrough-steps/);
  assert.match(intro, /CDRRMO REVIEW DESK/);
  assert.match(intro, /PPFM resident report/);
  assert.doesNotMatch(intro, /PPRM resident report/);
  assert.match(intro, /class="review-console" aria-hidden="true"/);
  assert.match(intro, /class="observation-meter" aria-hidden="true"/);
  assert.match(intro, /class="distribution-link" aria-hidden="true"/);
  assert.doesNotMatch(intro, /[←→➜➝➞]/);
  assert.match(css, /@keyframes review-packet/);
  assert.match(css, /@keyframes water-readout/);
  assert.match(css, /\.map-signal span,[\s\S]*?\.closing-signal i \{ animation: none !important; \}/);
  assert.match(css, /\.page\.active,[\s\S]*?transition: none !important/);
  assert.match(css, /\.nav a\[hidden\] \{ display: none; \}/);
  assert.match(intro, /id="walkthrough-previous" type="button" disabled>Previous<\/button>/);
  assert.match(intro, /id="walkthrough-next" type="button">Next<\/button>/);
  assert.match(intro, /id="walkthrough-open-map" href="https:\/\/flood-map-capstone\.pages\.dev\/#map" hidden>Open shared map<\/a>/);
  assert.match(script, /const previous = document\.getElementById\("walkthrough-previous"\);/);
  assert.match(script, /const next = document\.getElementById\("walkthrough-next"\);/);
  assert.match(script, /const openMap = document\.getElementById\("walkthrough-open-map"\);/);
  assert.match(script, /const isFinalPage = current === pages\.length - 1;/);
  assert.match(script, /previous\.disabled = current === 0;/);
  assert.match(script, /openMap\.hidden = !isFinalPage;/);
  assert.match(script, /const moveFocusToMap = isFinalPage && document\.activeElement === next;/);
  assert.match(script, /if \(moveFocusToMap\) openMap\.focus\(\);/);
  assert.match(script, /previous\.addEventListener\("click", \(\) => show\(current - 1\)\);/);
  assert.match(script, /next\.addEventListener\("click", advance\);/);
  assert.doesNotMatch(script, /autoplay|window\.location\.assign|setTimeout\(\(\) => show\(current \+ 1\)/i);
  assert.doesNotMatch(script, /Arrow(?:Left|Right)/);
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

test("native wrappers and installed PWA begin at the hosted walkthrough", async () => {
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
