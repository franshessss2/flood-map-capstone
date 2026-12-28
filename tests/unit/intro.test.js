import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the self-hosted orientation page is plain-language, CSP-safe, and free of retired walkthrough assets", async () => {
  const [intro, css, server, redirect] = await Promise.all([
    source("intro.html"),
    source("css/orientation.css"),
    source("scripts/serve.mjs"),
    source("js/intro-redirect.js")
  ]);

  assert.match(intro, /<link rel="stylesheet" href="\.\/css\/orientation\.css">/);
  assert.match(intro, /<meta http-equiv="Content-Security-Policy"/);
  assert.match(intro, /<script src="\.\/js\/entry\.js"><\/script>/);
  assert.match(intro, /<script src="\.\/js\/intro-redirect\.js"><\/script>/);
  assert.match(intro, /href="\.\/icons\/icon-192\.png"/);
  assert.match(intro, /<main id="intro" class="intro-main" tabindex="-1">/);
  assert.match(intro, /Share flood observations safely\./);
  assert.match(intro, /Before you report/);
  assert.match(intro, /What happens next/);
  assert.match(intro, /href="\.\/map">Open flood map/);
  assert.match(intro, /href="\.\/index\.html#report">Report a flood/);
  assert.doesNotMatch(intro, /resume-panel|resume-action|Continue where you left off/);
  assert.match(redirect, /document\.addEventListener\("click", resumeFromClick, true\)/);
  assert.match(redirect, /event\.preventDefault\(\)/);
  assert.match(redirect, /event\.stopImmediatePropagation\(\)/);
  assert.match(redirect, /location\.replace\(target\)/);
  assert.match(server, /map\|index\\.html\|intro\\.html/);
  assert.doesNotMatch(intro, /intro-assets|data-arena-|rrweb|designarena\.ai|data-element-picker/i);
  assert.doesNotMatch(intro + css, /CAPSTONE PROTOTYPE|ILLUSTRATIVE MAP|AUTO-ADVANCES|data-source-loc/);
  assert.doesNotMatch(intro, /https?:\/\//);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);

  // The walkthrough is an enhancement over the same copy: the slides are in the document,
  // the script is the only thing that hides the inactive ones, and the copy still reads in
  // order when the script does not run.
  const [tour, orientation] = await Promise.all([source("js/intro-tour.js"), source("css/orientation.css")]);
  assert.match(intro, /<script type="module" src="\.\/js\/intro-tour\.js"><\/script>/);
  assert.match(intro, /id="tour-position"/);
  assert.equal((intro.match(/class="tour-slide/g) ?? []).length, 5);
  assert.equal((intro.match(/data-step-name="/g) ?? []).length, 5);
  assert.equal((intro.match(/class="tour-progress-step"/g) ?? []).length, 5);
  assert.equal((intro.match(/class="tour-art" aria-hidden="true"/g) ?? []).length, 5);
  assert.match(intro, /<section class="tour-slide is-active" id="slide-1"/);
  assert.match(intro, /<section class="tour-slide" id="slide-2" aria-labelledby="slide-2-title" data-step-name="Before you report">/);
  // The no-JavaScript fallback keeps every slide in the accessibility tree. The enhancement
  // applies aria-hidden and inert only after it initializes and can actually control the deck.
  assert.doesNotMatch(intro, /class="tour-slide"[^>]+aria-hidden="true"/);
  assert.doesNotMatch(intro, /class="tour-slide"[^>]+\sinert(?:="")?(?:\s|>)/);
  // No playback controls: the walkthrough advances on its own, the step segments jump.
  assert.doesNotMatch(intro, /tour-controls|id="tour-back"|id="tour-pause"|id="tour-next"/);
  assert.doesNotMatch(tour, /tour-back|tour-pause|tour-next|setPaused/);

  assert.match(tour, /const AUTOPLAY_MS = 6500;/);
  assert.match(tour, /prefers-reduced-motion: reduce/);
  assert.match(tour, /import \{ listenToMediaQuery \} from "\.\/media-query\.js";/);
  assert.match(tour, /listenToMediaQuery\(reduceMotion, schedule\);/);
  assert.match(tour, /if \(paused \|\| keyboardFocus \|\| reduceMotion\?\.matches \|\| document\.hidden\) return;/);
  assert.match(tour, /intro\.classList\.add\("is-tour"\)/);
  assert.match(tour, /intro\.classList\.add\("is-ready"\)/);
  assert.match(tour, /step\.setAttribute\("aria-current", "step"\)/);
  assert.match(tour, /slide\.setAttribute\("inert", ""\)/);

  // Markup alone must not hide a slide, motion must be gradual, and it must stop dead when
  // the visitor asks for less of it.
  assert.match(orientation, /\.tour-chrome \{ display: none; \}/);
  assert.match(orientation, /\.is-tour \.tour-stage \{ display: grid; \}/);
  assert.match(orientation, /\.is-tour\.is-ready \.tour-slide \{\n {2}transition: opacity 520ms/);
  assert.match(orientation, /\.is-tour \.tour-slide\.is-active \{\n {2}opacity: 1;/);
  assert.match(orientation, /@keyframes tour-rise/);
  assert.match(orientation, /@keyframes art-ripple/);
  assert.match(orientation, /\.is-tour\.is-ready \.tour-slide \{ transition: none; transform: none; \}/);
  assert.match(orientation, /\.is-tour \.tour-art \* \{ animation: none; transition: none; \}/);
  assert.match(orientation, /\.tour-progress-step \{[\s\S]*?min-height: 44px;[\s\S]*?min-width: 0;/);
  assert.match(orientation, /\.tour-progress-step::before \{[\s\S]*?height: 4px;/);
  assert.match(orientation, /@media \(max-width: 560px\) \{[\s\S]*?\.tour-stage, \.tour-slide, \.tour-copy/);

  await assert.rejects(source("intro-assets/main-HjReZGEP.js"), { code: "ENOENT" });
  await assert.rejects(source("js/intro.js"), { code: "ENOENT" });
  await assert.rejects(source("css/intro.css"), { code: "ENOENT" });

  const handoff = (hash = "") => {
    const targets = [];
    runInNewContext(redirect, { location: { hash, replace: target => targets.push(target) } });
    return targets;
  };
  assert.deepEqual(handoff("#map"), ["./map"]);
  assert.deepEqual(handoff("#not-a-route"), []);

  const interactiveHandoff = value => {
    const listeners = [];
    const targets = [];
    const documentRef = {
      addEventListener(type, listener, options) {
        if (type === "click") listeners.push({ listener, options });
      },
      removeEventListener() {}
    };
    const stored = value == null ? null : JSON.stringify(value);
    runInNewContext(redirect, {
      document: documentRef,
      location: { hash: "", replace: target => targets.push(target) },
      sessionStorage: { getItem: () => stored }
    });
    return { listeners, targets };
  };
  const resumed = interactiveHandoff({ version: 1, route: "report", reportStep: 3 });
  assert.equal(resumed.listeners.length, 1);
  assert.equal(resumed.listeners[0].options, true);
  let prevented = false;
  let stopped = false;
  resumed.listeners[0].listener({
    preventDefault: () => { prevented = true; },
    stopImmediatePropagation: () => { stopped = true; }
  });
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.deepEqual(resumed.targets, ["./index.html#report"]);
  const resumedMap = interactiveHandoff({ version: 1, route: "map", reportStep: 1 });
  resumedMap.listeners[0].listener({ preventDefault() {}, stopImmediatePropagation() {} });
  assert.deepEqual(resumedMap.targets, ["./map"]);
  assert.equal(interactiveHandoff({ version: 1, route: "admin", reportStep: 3 }).listeners.length, 0);
  assert.equal(interactiveHandoff(null).listeners.length, 0);
});

test("the public entry and orientation pages follow the deployed mode marker", async () => {
  const [entry, index, app] = await Promise.all([
    source("js/entry.js"),
    source("index.html"),
    source("js/app.js")
  ]);

  assert.match(index, /<script src="\.\/js\/entry\.js"><\/script>/);
  assert.match(index, /How it works/);
  assert.match(entry, /runtime-mode\.json/);
  assert.match(entry, /cache: "no-store"/);
  assert.match(entry, /setInterval\(checkPublishedMode, MODE_POLL_INTERVAL_MS\)/);
  assert.match(entry, /payload\?\.mode === "maintenance"/);
  assert.match(app, /const current = hasOwn\(views, hash\) \? hash : "map";/);
  assert.match(app, /admin: showAdmin/);

  assert.match(entry, /function maintenanceTarget\(\)/);
  assert.match(entry, /location\?\.replace\?\.\(maintenanceTarget\(\)\)/);
  assert.match(entry, /returnRoute = pathname\.endsWith\("\/intro\.html"\) \? "intro" : "map"/);
  assert.match(entry, /visibilitychange/);
  assert.match(entry, /pagehide/);
  assert.match(entry, /isBareApplicationDocument/);
  assert.match(entry, /current\?\.hash/);
  assert.match(entry, /current\?\.search/);

  async function runEntry(pathname) {
    const targets = [];
    let mode = "deployed";
    let onVisibilityChange;
    const context = {
      location: { pathname, replace: target => targets.push(target) },
      fetch: async () => ({ ok: true, json: async () => ({ mode }) }),
      setInterval: () => 1,
      clearInterval() {},
      addEventListener() {},
      document: {
        hidden: false,
        addEventListener(type, listener) {
          if (type === "visibilitychange") onVisibilityChange = listener;
        }
      }
    };
    runInNewContext(entry, context);
    await new Promise(resolve => setImmediate(resolve));
    mode = "maintenance";
    onVisibilityChange();
    await new Promise(resolve => setImmediate(resolve));
    return targets;
  }

  assert.deepEqual(await runEntry("/index.html"), ["./maintenance.html?return=map"]);
  assert.deepEqual(await runEntry("/intro.html"), ["./maintenance.html?return=intro"]);
});

test("public reporting config uses the Turnstile site key without browser secrets", async () => {
  const [page, bootstrap, config, report, api] = await Promise.all([
    source("index.html"),
    source("js/turnstile-bootstrap.js"),
    source("js/config.js"),
    source("js/report.js"),
    source("js/api.js")
  ]);

  assert.match(page, /src="\.\/js\/turnstile-bootstrap\.js"><\/script>/);
  assert.match(page, /id="turnstile-api" src="https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit&amp;onload=ppfmTurnstileLoaded" defer/);
  assert.match(bootstrap, /globalThis\.ppfmTurnstileLoaded = \(\) =>/);
  assert.match(config, /REPORT_MODE: "edge"/);
  assert.match(config, /TURNSTILE_SITE_KEY: "0x[0-9A-Za-z_-]+"/);
  assert.doesNotMatch(config, /TURNSTILE_SECRET_KEY|IP_HASH_KEY|REPORT_WEBHOOK_SECRET|SERVICE_ROLE/i);
  assert.match(report, /action: "submit_report"/);
  assert.match(report, /waitForTurnstileRender/);
  assert.match(report, /api\.render\("#turnstile"/);
  assert.doesNotMatch(report, /api\.ready|loadScript/);
  assert.match(api, /\/functions\/v1\/submit-report/);
});

test("dynamic third-party scripts wait for API methods after onload", async () => {
  const dom = await source("js/dom.js");
  assert.match(dom, /let loaded = false;/);
  assert.match(dom, /script\.async = true/);
  assert.match(dom, /const checkReady = \(\) =>/);
  assert.match(dom, /setTimeout\(checkReady, 25\)/);
  assert.match(dom, /loaded \? "A required service could not initialize/);
});

test("native wrappers and installed PWA support both maintenance and deployed startup modes", async () => {
  const [desktop, desktopPrepare, android, androidBuild, androidManifest, androidTheme, desktopPackage, manifest] = await Promise.all([
    source("desktop/main.cjs"),
    source("desktop/scripts/prepare-runtime.cjs"),
    source("android/app/src/main/java/com/ppfm/floodmap/MainActivity.kt"),
    source("android/app/build.gradle.kts"),
    source("android/app/src/main/AndroidManifest.xml"),
    source("android/app/src/main/res/values/themes.xml"),
    source("desktop/package.json"),
    source("manifest.webmanifest")
  ]);

  assert.match(desktop, /const APP_ORIGIN = "https:\/\/flood-map-capstone\.pages\.dev";/);
  assert.match(desktop, /require\("\.\/app\/runtime-mode\.cjs"\)/);
  assert.match(desktop, /const APP_PATH = PPFM_MODE === "deployed" \? "\/index\.html#map" : "\/maintenance\.html";/);
  assert.match(desktopPrepare, /--mode=/);
  assert.match(desktopPrepare, /maintenance|deployed/);
  assert.match(desktopPrepare, /runtime-mode\.cjs/);
  assert.match(desktop, /parsed\?\.origin === APP_ORIGIN/);
  assert.match(desktop, /will-redirect[\s\S]*?event\.preventDefault\(\);/);
  assert.doesNotMatch(desktop, /will-redirect[\s\S]{0,260}openExternalIfSafe/);
  assert.match(android, /private val APP_PATH = if \(BuildConfig\.PPFM_MODE == "deployed"\) "\/index\.html#map" else "\/maintenance\.html"/);
  assert.match(android, /private val APP_URL = "\$APP_ORIGIN\$APP_PATH"/);
  assert.match(androidBuild, /buildConfigField\("String", "PPFM_MODE", "\\"\$ppfmMode\\""\)/);
  assert.match(androidBuild, /PPFM_MODE must be either maintenance or deployed/);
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
  assert.equal(installedStart.pathname, "/maintenance.html");
  assert.equal(installedStart.hash, "");
});
