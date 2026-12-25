import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

function desktopNavigationHelpers(sourceCode) {
  const boundary = sourceCode.indexOf('app.setAppUserModelId("com.ppfm.floodmap.desktop")');
  assert.ok(boundary > 0, "Expected desktop app bootstrap marker");
  const opened = [];
  const context = {
    URL,
    module: { exports: {} },
    require(name) {
      if (name === "electron") return { shell: { openExternal: url => opened.push(url) } };
      if (name === "node:path") return { join: (...parts) => parts.join("/") };
      if (name === "./app/runtime-mode.cjs") return { PPFM_MODE: "maintenance" };
      throw new Error("Unexpected module: " + name);
    }
  };
  runInNewContext(sourceCode.slice(0, boundary) + "\nmodule.exports = { isAppUrl, openExternalIfSafe };", context);
  return { isAppUrl: context.module.exports.isAppUrl, openExternalIfSafe: context.module.exports.openExternalIfSafe, opened };
}

test("native wrappers reject credential-bearing HTTPS URLs before external navigation", async () => {
  const [desktop, android] = await Promise.all([
    source("desktop/main.cjs"),
    source("android/app/src/main/java/com/ppfm/floodmap/MainActivity.kt")
  ]);
  const { isAppUrl, openExternalIfSafe, opened } = desktopNavigationHelpers(desktop);

  assert.equal(isAppUrl("https://flood-map-capstone.pages.dev/map"), true);
  assert.equal(isAppUrl("https://user:password@flood-map-capstone.pages.dev/map"), false);
  assert.equal(isAppUrl("http://flood-map-capstone.pages.dev/map"), false);
  assert.equal(isAppUrl("https://flood-map-capstone.pages.dev.evil.example/map"), false);

  openExternalIfSafe("https://official.example/flood-guidance");
  openExternalIfSafe("https://official.example@lookalike.example/flood-guidance");
  openExternalIfSafe("https://person:password@lookalike.example/flood-guidance");
  openExternalIfSafe("javascript:alert(1)");
  openExternalIfSafe("mailto:help@example.test");

  assert.deepEqual(opened, ["https://official.example/flood-guidance", "mailto:help@example.test"]);
  assert.match(desktop, /function safeExternalUrl\(rawUrl\)[\s\S]*?url\.protocol === "https:" && \(url\.username \|\| url\.password\)/);
  assert.match(android, /private fun isSafeExternalUri\(uri: Uri\): Boolean[\s\S]*?uri\.userInfo == null && uri\.host != null/);
  assert.match(android, /private fun openExternal\(uri: Uri\) \{\s+if \(!isSafeExternalUri\(uri\)\) return/);
});
