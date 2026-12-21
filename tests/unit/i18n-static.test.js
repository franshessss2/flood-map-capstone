import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { FILIPINO, translate } from "../../js/i18n.js";

const root = new URL("../../", import.meta.url);

// Names, citations, and identifiers read the same in both languages.
const unchanged = new Set([
  "Puerto Princesa · Palawan",
  "CC BY 3.0 IGO",
  "Data Privacy Act of 2012 (RA 10173)",
  "Reference ID:"
]);

const entities = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'" };

test("every dictionary key can match the text the page gives it", () => {
  // The page trims a text node before looking it up, so an entry whose key starts or ends
  // with whitespace can never match and silently leaves the English copy in place.
  const unreachable = Object.keys(FILIPINO).filter(key => key !== key.trim());
  assert.deepEqual(unreachable, []);
});

test("every multi-word string in the static shell has a Filipino entry", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const missing = [];
  for (const match of cleaned.matchAll(/>([^<>]+)</g)) {
    const text = match[1]
      .replace(/&(amp|lt|gt|quot|#39);/g, entity => entities[entity])
      .replace(/\s+/g, " ")
      .trim();
    if (!text || text.split(" ").length < 2 || unchanged.has(text)) continue;
    const before = cleaned.slice(Math.max(0, match.index - 240), match.index);
    if (/data-no-translate/.test(before.slice(before.lastIndexOf("<")))) continue;
    if (translate(text, "fil") === text) missing.push(text);
  }
  assert.deepEqual(missing, []);
});
