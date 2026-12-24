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

test("source CI gates high-severity dependency advisories in both package roots", async () => {
  const source = await readFile(new URL("../../.github/workflows/test.yml", import.meta.url), "utf8");

  assert.match(source, /npm audit --audit-level=high/);
  assert.match(source, /npm --prefix desktop audit --audit-level=high/);
});

test("tagged releases package maintenance-safe artifacts without activating deployed mode", async () => {
  const source = await readFile(new URL("../../.github/workflows/release.yml", import.meta.url), "utf8");

  assert.match(source, /tags:\n\s+- ["']v\*\.\*\.\*["']/);
  assert.match(source, /npm run release:check/);
  assert.match(source, /prepare:runtime:maintenance/);
  assert.match(source, /dist:win:maintenance/);
  assert.match(source, /:app:assembleDebug/);
  assert.doesNotMatch(source, /build:deployed|prepare:runtime:deployed|dist:win:deployed/);
  assert.match(source, /gh release create/);
});

test("the required Supabase Deno lockfile is tracked instead of silently ignored", async () => {
  const [ignore, config, lock] = await Promise.all([
    readFile(new URL("../../.gitignore", import.meta.url), "utf8"),
    readFile(new URL("../../supabase/functions/deno.json", import.meta.url), "utf8"),
    readFile(new URL("../../supabase/functions/deno.lock", import.meta.url), "utf8")
  ]);

  assert.match(ignore, /^deno\.lock\n!supabase\/functions\/deno\.lock$/m);
  assert.equal(JSON.parse(config).lock, true);
  assert.equal(JSON.parse(lock).version, "5");
});
