import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const report = new URL("../../js/report.js", import.meta.url);
const app = new URL("../../js/app.js", import.meta.url);

test("a report retry retains one UUID with the session draft until the resident changes the report", async () => {
  const source = await readFile(report, "utf8");
  assert.match(source, /let reportRequestId;/);
  assert.match(source, /let reportVersion = 0;/);
  assert.match(source, /function invalidateReportRetry\(\) \{\s*reportVersion\+\+;\s*reportRequestId = null;/);
  assert.match(source, /const version = reportVersion;[\s\S]*?const photo = acceptsPhotos \? await shrink[\s\S]*?if \(version !== reportVersion\)/);
  assert.match(source, /function createRequestId\(\) \{[\s\S]*?cryptoApi\?\.randomUUID[\s\S]*?cryptoApi\?\.getRandomValues[\s\S]*?bytes\[6\] = bytes\[6\] & 0x0f \| 0x40[\s\S]*?byte < 16 \? "0" : ""[\s\S]*?return hex\.slice\(0, 8\)/);
  assert.match(source, /const id = reportRequestId \?\?= createRequestId\(\);/);
  assert.match(source, /invalidateReportRetry\(\);\s*clearBarangayError\(\);/);
  assert.match(source, /function clearStoredRequestId\(\) \{[\s\S]*?saveReportDraft\(\{ \.\.\.draft, requestId: "" \}\)/);
  assert.match(source, /requestId: reportRequestId \?\? ""/);
  assert.match(source, /reportRequestId = draft\.requestId \|\| null;/);
  assert.match(source, /if \(!restoring\) invalidateReportRetry\(\);/);
  assert.match(source, /void setPin\(Number\(draft\.lat\), Number\(draft\.lng\), \{ restoring: true \}\);/);
  assert.match(source, /const id = reportRequestId \?\?= createRequestId\(\);\s*persistReportDraft\(\);/);
  assert.match(source, /invalidateReportRetry\(\);\s*updateNoteCount\(\);/);
  assert.match(source, /function resetReport\(\) \{\s*invalidateReportRetry\(\);/);
});

test("a late device-location result cannot replace a newer selected pin or a returned report draft", async () => {
  const [source, application] = await Promise.all([readFile(report, "utf8"), readFile(app, "utf8")]);

  assert.match(source, /let locationSelection = 0;/);
  assert.match(source, /async function setPin\(lat, lng, \{ restoring = false \} = \{\}\) \{\s*locationSelection\+\+;/);
  assert.match(source, /const selection = \+\+locationSelection;[\s\S]*?if \(selection !== locationSelection \|\| \$\("#v-report"\)\.hidden\) return;[\s\S]*?void setPin\(location\.coords\.latitude, location\.coords\.longitude\);/);
  assert.match(source, /if \(selection === locationSelection && !\$\("#v-report"\)\.hidden\) \{\s*\$\("#pin-status"\)\.textContent = "Location is unavailable/);
  assert.match(source, /export function cancelReportLocation\(\) \{[\s\S]*?locationSelection\+\+;\s*pinChange\+\+;/);
  assert.match(application, /import \{ cancelReportLocation, initReport, showReport \} from "\.\/report\.js";/);
  assert.match(application, /if \(current !== "report"\) cancelReportLocation\(\);/);
  assert.match(source, /function resetReport\(\) \{[\s\S]*?pinChange\+\+;\s*locationSelection\+\+;/);
});

test("a manual barangay choice survives a later pin without a boundary match", async () => {
  const source = await readFile(report, "utf8");

  assert.match(source, /const wasAutoDetected = before === lastDetected;/);
  assert.match(source, /if \(detected && field\.value === before && \(!before \|\| wasAutoDetected\)\) \{\s*field\.value = detected;\s*lastDetected = detected;/);
  assert.match(source, /else if \(!detected && field\.value === lastDetected\) \{\s*field\.value = "";\s*lastDetected = null;/);
  assert.match(source, /\$\("#fb"\)\.oninput = \(\) => \{\s*\/\/ Datalist selection and typed text are resident choices, not lookup output\.\s*lastDetected = null;/);
  assert.match(source, /function resetReport\(\) \{[\s\S]*?locationSelection\+\+;\s*lastDetected = null;/);
});

test("forcing an existing security widget to reconnect clears its stale token", async () => {
  const source = await readFile(report, "utf8");

  assert.match(source, /if \(widget != null\) \{[\s\S]*?if \(force\) \{\s*challenge = null;\s*globalThis\.turnstile\?\.reset\?\.\(widget\);\s*\}/);
});

test("report-only async feedback does not surface after leaving the report route", async () => {
  const source = await readFile(report, "utf8");

  assert.match(source, /setTimeout\(\(\) => \{[\s\S]*?!\$\("#v-report"\)\.hidden && !\$\("#report-step-3"\)\.hidden\) void ensureWidget\(true\);/);
  assert.match(source, /if \(activeStep === 3 && !form\.hidden\) updateSummary\(\);\s*\/\/ A delayed file read can finish after the resident has left the report view\.[\s\S]*?if \(!\$\("#v-report"\)\.hidden\) toast\(error\.message\);/);
});

test("the legacy reference-copy fallback restores focus after its temporary textarea is removed", async () => {
  const source = await readFile(report, "utf8");

  assert.match(source, /async function copyReference\(\)/);
  assert.match(source, /const trigger = document\.activeElement;/);
  assert.match(source, /let copied = false;[\s\S]*?copied = document\.execCommand\("copy"\);/);
  assert.match(source, /finally \{\s*buffer\.remove\(\);\s*if \(trigger instanceof HTMLElement && trigger\.isConnected\) trigger\.focus\(\);\s*\}/);
});
