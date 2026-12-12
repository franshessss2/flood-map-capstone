import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const workflows = new URL("../../.github/workflows/", import.meta.url);

async function workflowSources() {
  const names = (await readdir(workflows)).filter(name => /\.ya?ml$/.test(name));
  return Promise.all(names.map(async name => [name, await readFile(new URL(name, workflows), "utf8")]));
}

test("CI actions are immutable commit pins rather than mutable release tags", async () => {
  const entries = await workflowSources();
  for (const [name, source] of entries) {
    const actions = [...source.matchAll(/^\s*(?:-\s+)?uses:\s+([^@\s]+)@([^\s#]+)/gm)];
    assert.ok(actions.length, `Expected at least one action in ${name}`);
    for (const [, action, ref] of actions) {
      assert.match(ref, /^[0-9a-f]{40}$/i, `${name} must pin ${action} to an immutable commit SHA`);
    }
  }
});

test("desktop build tooling uses the patched node-tar release", async () => {
  const [desktopPackage, desktopLock] = await Promise.all([
    readFile(new URL("../../desktop/package.json", import.meta.url), "utf8"),
    readFile(new URL("../../desktop/package-lock.json", import.meta.url), "utf8")
  ]);

  assert.equal(JSON.parse(desktopPackage).overrides.tar, "8.0.2");
  assert.match(desktopLock, /"node_modules\/tar": \{\s+"version": "8\.0\.2"/);
});
