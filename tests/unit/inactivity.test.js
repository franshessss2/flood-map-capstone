import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("inactivity warning has an explicit stay action and tracks authenticated admin routes", async () => {
  const [html, guard, app, authConfig, rollout] = await Promise.all([
    source("index.html"),
    source("js/inactivity.js"),
    source("js/app.js"),
    source("supabase/config.toml"),
    source("docs/PRODUCTION_ROLLOUT.md")
  ]);
  assert.match(html, /id="inactivity-warning"[^>]*role="alertdialog"/);
  assert.match(html, /Still there\?/);
  assert.match(html, /id="inactivity-countdown"/);
  assert.match(html, /id="stay-on-page"/);
  assert.match(guard, /const PUBLIC_ROUTES = new Set\(\["map", "report", "stats", "advisories", "privacy", "accessibility"\]\)/);
  assert.match(guard, /isTrackedRoute = defaultTrackedRoute/);
  assert.match(guard, /if \(!tracked\) \{[\s\S]*?clearTimers\(\);[\s\S]*?hideWarning\(\);/);
  assert.match(guard, /onTimeout\(\{ route, reportStep: route === "report" \? getReportStep\(\) : null \}\)/);
  assert.match(app, /isTrackedRoute: route => route !== "admin" \|\| isAdminSessionActive\(\)/);
  assert.match(app, /if \(previousRoute !== current\) inactivityGuard\?\.recordActivity\(\);/);
  assert.match(app, /if \(current !== "admin"\) \{[\s\S]*?leaveAdmin\(\);[\s\S]*?previousRoute === "admin"[\s\S]*?expireAdminSession/);
  assert.doesNotMatch(app, /previousRoute !== current && current !== "admin"/);
  assert.match(app, /if \(details\.route === "admin"\) \{[\s\S]*?expireAdminSession\(\)/);
  assert.match(app, /location\.replace\("\.\/intro\.html"\)/);
  assert.doesNotMatch(app, /rememberPublicRoute\("admin"/);
  assert.match(authConfig, /\[auth\.sessions\]\s+timebox = "12h"\s+inactivity_timeout = "30m"/);
  assert.match(rollout, /sessions_inactivity_timeout.*30 minutes/);
  assert.match(rollout, /sessions_timebox.*12 hours/);
  assert.match(rollout, /zero or missing values as a release blocker/);
});

test("report markup and privacy copy describe refresh recovery without persisting photos", async () => {
  const [html, manual, notes] = await Promise.all([
    source("index.html"),
    source("docs/USER_MANUAL.md"),
    source("docs/UI_NOTES.md")
  ]);
  assert.match(html, /id="clear-report-draft"/);
  assert.match(html, /session-only browser storage/);
  assert.match(html, /Photo files are never persisted/);
  assert.match(manual, /current browser tab/);
  assert.match(manual, /must be selected again/);
  assert.match(notes, /visible clear control/);
});
