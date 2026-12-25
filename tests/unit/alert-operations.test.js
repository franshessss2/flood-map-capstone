import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("email alerts remain opt-in while Realtime is the default reviewer notification path", async () => {
  const [readme, supabase, rollout, cases] = await Promise.all([
    source("README.md"),
    source("supabase/README.md"),
    source("docs/PRODUCTION_ROLLOUT.md"),
    source("docs/TEST_CASES.md")
  ]);

  assert.doesNotMatch(readme, /Alert\[admin-alert Edge Function\]/);
  assert.match(readme, /default reviewer notification path is the authenticated Supabase Realtime queue/);
  const requiredSetup = supabase.slice(0, supabase.indexOf("**Optional email-alert path"));
  assert.doesNotMatch(requiredSetup, /functions deploy admin-alert/);
  assert.match(supabase, /Optional email-alert path, not part of the default launch/);
  assert.match(supabase, /Realtime queue and pending dashboard as the operational notification path/);
  assert.match(rollout, /do not list email as available unless the optional `admin-alert` function/);
  assert.match(cases, /HST-09[\s\S]*email is explicitly reported as unavailable/);
});
