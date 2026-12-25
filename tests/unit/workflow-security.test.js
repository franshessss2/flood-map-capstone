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

test("source CI compiles the self-contained submit-report Dashboard bundle", async () => {
  const [workflow, bundleScript] = await Promise.all([
    readFile(new URL("../../.github/workflows/test.yml", import.meta.url), "utf8"),
    readFile(new URL("../../scripts/build-submit-report-bundle.mjs", import.meta.url), "utf8")
  ]);

  assert.match(workflow, /build-submit-report-bundle\.mjs/);
  assert.match(workflow, /deploy\.generated\.ts/);
  assert.match(workflow, /deno@2\.9\.6 check --config supabase\/functions\/deno\.json/);
  assert.match(bundleScript, /clientIp: await readFile\(new URL\("_shared\/client-ip\.ts"/);
  assert.match(bundleScript, /sources\.clientIp\.trim\(\)/);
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

test("release tag data is passed to PowerShell as data rather than script text", async () => {
  const source = await readFile(new URL("../../.github/workflows/release.yml", import.meta.url), "utf8");
  const rename = source.slice(source.indexOf("      - name: Rename and verify Windows asset"), source.indexOf("      - name: Upload Windows release asset"));

  assert.match(rename, /RELEASE_TAG: \$\{\{ github\.ref_name \}\}/);
  assert.match(rename, /\$env:RELEASE_TAG/);
  assert.doesNotMatch(rename, /\$\{\{ github\.ref_name \}\}\.exe/);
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

test("Pages deployment secrets are scoped to the upload step", async () => {
  const source = await readFile(new URL("../../.github/workflows/deploy-pages.yml", import.meta.url), "utf8");
  const jobStart = source.indexOf("  deploy:");
  const stepsStart = source.indexOf("    steps:", jobStart);
  const publishStart = source.indexOf("      - name: Publish to the production Pages project", stepsStart);
  const publish = source.slice(publishStart);
  const prePublish = source.slice(jobStart, publishStart);

  assert.ok(jobStart >= 0 && stepsStart > jobStart && publishStart > stepsStart);
  assert.doesNotMatch(prePublish, /CLOUDFLARE_(ACCOUNT_ID|API_TOKEN|PAGES_PROJECT)/);
  assert.match(publish, /env:\n\s+CLOUDFLARE_ACCOUNT_ID: \$\{\{ secrets\.CLOUDFLARE_ACCOUNT_ID \}\}/);
  assert.match(publish, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
  assert.match(publish, /CLOUDFLARE_PAGES_PROJECT: \$\{\{ secrets\.CLOUDFLARE_PAGES_PROJECT \}\}/);
  assert.match(publish, /\.\/node_modules\/\.bin\/wrangler pages deploy/);
  assert.doesNotMatch(publish, /npx --yes wrangler/);
});

test("the Pages uploader is installed before secrets enter the job", async () => {
  const [workflow, packageJson, lock] = await Promise.all([
    readFile(new URL("../../.github/workflows/deploy-pages.yml", import.meta.url), "utf8"),
    readFile(new URL("../../package.json", import.meta.url), "utf8"),
    readFile(new URL("../../package-lock.json", import.meta.url), "utf8")
  ]);
  const buildIndex = workflow.indexOf("Build the selected static release");
  const publishIndex = workflow.indexOf("Publish to the production Pages project");
  const dependencies = JSON.parse(packageJson).devDependencies;

  assert.equal(dependencies.wrangler, "4.176.1");
  assert.match(lock, /node_modules\/wrangler/);
  assert.ok(buildIndex >= 0 && buildIndex < publishIndex);
  assert.match(workflow.slice(0, publishIndex), /npm ci/);
});

test("the protected Pages workflow accepts only a real UUID request claim", async () => {
  const source = await readFile(new URL("../../.github/workflows/deploy-pages.yml", import.meta.url), "utf8");

  assert.match(source, /\^\[0-9a-fA-F\]\{8\}-\[0-9a-fA-F\]\{4\}-\[1-5\]\[0-9a-fA-F\]\{3\}-\[89abAB\]\[0-9a-fA-F\]\{3\}-\[0-9a-fA-F\]\{12\}\$/);
  assert.doesNotMatch(source, /\^\[0-9a-fA-F-\]\{36\}\$/);
});

test("Pages consumes a one-time server proof before building or publishing", async () => {
  const source = await readFile(new URL("../../.github/workflows/deploy-pages.yml", import.meta.url), "utf8");
  const consumeIndex = source.indexOf("Consume the server-issued deployment claim");
  const buildIndex = source.indexOf("Build the selected static release");
  const publishIndex = source.indexOf("Publish to the production Pages project");

  assert.match(source, /proof:\n\s+description: One-time server-issued deployment claim proof/);
  assert.match(source, /deployment-verify/);
  assert.match(source, /x-ppfm-deployment-proof/);
  assert.match(source, /PPFM_DISPATCH_PROOF/);
  assert.match(source, /PPFM_CLAIM_VERIFY_URL: https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/functions\/v1\/deployment-verify/);
  assert.match(source, /verify_response=\$\(curl/);
  assert.match(source, /body\?\.status !== "verified"/);
  assert.match(source, /body\?\.mode !== process\.env\.PPFM_MODE/);
  assert.match(source, /body\?\.request_id !== process\.env\.PPFM_REQUEST_ID/);
  assert.ok(consumeIndex >= 0 && consumeIndex < buildIndex && buildIndex < publishIndex);
  assert.doesNotMatch(source, /GITHUB_DISPATCH_PROOF: \$\{\{ secrets\.GITHUB_DISPATCH_PROOF \}\}/);
});
