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

function removeDelimitedBlocks(source, opening, closing) {
  let cleaned = source;
  const openingToken = opening.toLowerCase();
  const closingToken = closing.toLowerCase();
  while (true) {
    const lower = cleaned.toLowerCase();
    const start = lower.indexOf(openingToken);
    if (start < 0) return cleaned;
    const end = lower.indexOf(closingToken, start + openingToken.length);
    if (end < 0) return cleaned;
    cleaned = cleaned.slice(0, start) + cleaned.slice(end + closingToken.length);
  }
}

function cleanStaticShell(source) {
  let cleaned = removeDelimitedBlocks(source, "<script", "</script>");
  cleaned = removeDelimitedBlocks(cleaned, "<style", "</style>");
  while (true) {
    const start = cleaned.indexOf("<!--");
    if (start < 0) return cleaned;
    const end = cleaned.indexOf("-->", start + 4);
    if (end < 0) return cleaned;
    cleaned = cleaned.slice(0, start) + cleaned.slice(end + 3);
  }
}

function decodeEntities(value) {
  return Object.entries(entities).reduce(
    (text, [encoded, decoded]) => text.split(encoded).join(decoded),
    value,
  );
}

function normalizeText(value) {
  const words = [];
  let word = "";
  for (const character of value.trim()) {
    if (character.trim() === "") {
      if (word) words.push(word);
      word = "";
    } else {
      word += character;
    }
  }
  if (word) words.push(word);
  return words.join(" ");
}

function* textNodes(source) {
  for (let cursor = 0; ; ) {
    const start = source.indexOf(">", cursor);
    if (start < 0) return;
    const end = source.indexOf("<", start + 1);
    if (end < 0) return;
    const value = source.slice(start + 1, end);
    if (!value.includes(">")) yield { index: start, value };
    cursor = end + 1;
  }
}

test("every dictionary key can match the text the page gives it", () => {
  // The page trims a text node before looking it up, so an entry whose key starts or ends
  // with whitespace can never match and silently leaves the English copy in place.
  const unreachable = Object.keys(FILIPINO).filter(key => key !== key.trim());
  assert.deepEqual(unreachable, []);
});

test("every multi-word string in the static shell has a Filipino entry", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const cleaned = cleanStaticShell(html);

  const missing = [];
  for (const match of textNodes(cleaned)) {
    const text = normalizeText(decodeEntities(match.value));
    if (!text || text.split(" ").length < 2 || unchanged.has(text)) continue;
    const before = cleaned.slice(Math.max(0, match.index - 240), match.index);
    if (before.slice(before.lastIndexOf("<")).includes("data-no-translate")) continue;
    if (translate(text, "fil") === text) missing.push(text);
  }
  assert.deepEqual(missing, []);
});
