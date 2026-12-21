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
      ".nojekyll", "_headers", "css", "data", "icons", "index.html", "intro.html", "js", "maintenance.html", "manifest.webmanifest", "sw.js", "vendor"
    ]);
    assert.deepEqual(await readdir(join(output, "js")), ["asset.txt"]);
    assert.equal(await readFile(join(output, "js", "asset.txt"), "utf8"), "js");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
