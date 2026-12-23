import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { publish } from "../../scripts/publish.mjs";

test("publishes only allowlisted assets and replaces stale output", async () => {
  const root = await mkdtemp(join(tmpdir(), "ppfm-publish-"));
  try {
    for (const name of ["index.html", "intro.html", "maintenance.html", "_headers", "manifest.webmanifest", "sw.js", ".env"]) {
      await writeFile(join(root, name), name);
    }
    for (const name of ["css", "js", "data", "icons", "vendor", ".git", "supabase", "tests", "docs", "publish"]) {
      await mkdir(join(root, name));
      await writeFile(join(root, name, "asset.txt"), name);
    }
    await writeFile(join(root, "js", ".env"), "ignored");
    await writeFile(join(root, "js", "config.local.js"), "ignored");
    await writeFile(join(root, "publish", ".env"), "stale");

    const output = await publish(root);
    assert.deepEqual((await readdir(output)).sort(), [
      ".nojekyll", "_headers", "_redirects", "css", "data", "icons", "index.html", "intro.html", "js", "maintenance.html", "manifest.webmanifest", "runtime-mode.json", "sw.js", "vendor"
    ]);
    assert.deepEqual(await readdir(join(output, "js")), ["asset.txt"]);
    assert.equal(await readFile(join(output, "js", "asset.txt"), "utf8"), "js");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("build mode writes the live marker and maintenance host redirects without changing source files", async () => {
  const root = await mkdtemp(join(tmpdir(), "ppfm-publish-mode-"));
  const entry = "shared entry guard\n";
  try {
    for (const name of ["index.html", "intro.html", "maintenance.html", "_headers", "sw.js"]) {
      await writeFile(join(root, name), name);
    }
    await writeFile(join(root, "manifest.webmanifest"), JSON.stringify({ start_url: "./maintenance.html", name: "PPFM" }));
    for (const name of ["css", "js", "data", "icons", "vendor"]) await mkdir(join(root, name));
    await writeFile(join(root, "js", "entry.js"), entry);

    const deployed = await publish(root, { mode: "deployed" });
    assert.equal(await readFile(join(deployed, "js", "entry.js"), "utf8"), entry);
    assert.deepEqual(JSON.parse(await readFile(join(deployed, "runtime-mode.json"), "utf8")), { mode: "deployed" });
    assert.equal(await readFile(join(deployed, "_redirects"), "utf8"), "/map/ /map 308\n/map /index.html 200\n");
    assert.equal(JSON.parse(await readFile(join(deployed, "manifest.webmanifest"), "utf8")).start_url, "./map");
    assert.equal(await readFile(join(root, "js", "entry.js"), "utf8"), entry);

    const maintenance = await publish(root, { mode: "maintenance" });
    assert.equal(await readFile(join(maintenance, "js", "entry.js"), "utf8"), entry);
    assert.equal(JSON.parse(await readFile(join(maintenance, "manifest.webmanifest"), "utf8")).start_url, "./maintenance.html");
    assert.deepEqual(JSON.parse(await readFile(join(maintenance, "runtime-mode.json"), "utf8")), { mode: "maintenance" });
    const redirects = await readFile(join(maintenance, "_redirects"), "utf8");
    assert.match(redirects, /^\/index\.html \/maintenance\.html\?return=map 302$/m);
    assert.match(redirects, /^\/map\/ \/map 308$/m);
    assert.match(redirects, /^\/map \/maintenance\.html\?return=map 302$/m);
    assert.match(redirects, /^\/intro\.html \/maintenance\.html\?return=intro 302$/m);
    await assert.rejects(() => publish(root, { mode: "preview" }), /PPFM_MODE must be either maintenance or deployed/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
