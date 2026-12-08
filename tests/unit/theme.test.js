import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../../css/tokens.css", import.meta.url), "utf8");

function tokens(block) {
  return Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*(#[\da-f]{6})/gi)]
    .map(([, name, value]) => [name, value]));
}

const lightBlock = source.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1];
const darkBlock = source.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([\s\S]*?)\n\s{2}\}/)?.[1];
const highContrastBlock = source.match(/@media\s*\(prefers-contrast:\s*more\)\s*\{([\s\S]*)\n\}\s*$/)?.[1];
const highContrastLight = highContrastBlock?.match(/:root\s*\{([^}]+)\}/)?.[1];
const highContrastDark = highContrastBlock?.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]+)\}\s*\}/)?.[1];
assert.ok(lightBlock, "light design token block exists");
assert.ok(darkBlock, "dark design token block exists");

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
  const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const textPairs = [
  ["ink", "surface"], ["ink-muted", "surface"], ["primary", "surface-raised"],
  ["on-primary", "primary"], ["on-accent", "accent"], ["on-accent", "accent-glow"],
  ["ink", "surface-tint"], ["ink-muted", "surface-tint"], ["primary", "surface-tint"],
  ["surface-raised", "ink"], ["danger", "surface"],
  ["success", "success-surface"], ["warning", "warning-surface"],
  ["danger", "danger-surface"], ["info", "info-surface"]
];

const depthChartPairs = ["depth-ankle", "depth-knee", "depth-waist", "depth-chest"];

for (const [theme, block] of [["light", lightBlock], ["dark", darkBlock]]) {
  const palette = theme === "light" ? tokens(block) : { ...tokens(lightBlock), ...tokens(block) };
  test(`${theme} text token pairs meet WCAG AA contrast`, () => {
    for (const [foreground, background] of textPairs) {
      const ratio = contrast(palette[`--${foreground}`], palette[`--${background}`]);
      assert.ok(ratio >= 4.5, `${foreground} on ${background} is ${ratio.toFixed(2)}:1`);
    }
  });
  test(`${theme} focus and control boundaries meet non-text contrast`, () => {
    for (const foreground of ["focus", "line"]) {
      const ratio = contrast(palette[`--${foreground}`], palette["--surface-raised"]);
      assert.ok(ratio >= 3, `${foreground} on surface-raised is ${ratio.toFixed(2)}:1`);
    }
  });
  test(`${theme} depth chart colors meet non-text contrast`, () => {
    for (const token of depthChartPairs) {
      const ratio = contrast(palette[`--${token}`], palette["--surface-soft"]);
      assert.ok(ratio >= 3, `${token} on surface-soft is ${ratio.toFixed(2)}:1`);
    }
  });
}

test("higher contrast preference keeps muted text, controls and chart marks distinct", () => {
  assert.ok(highContrastLight, "light high-contrast token block exists");
  assert.ok(highContrastDark, "dark high-contrast token block exists");
  for (const [theme, overrides] of [["light", highContrastLight], ["dark", highContrastDark]]) {
    const base = theme === "light" ? tokens(lightBlock) : { ...tokens(lightBlock), ...tokens(darkBlock) };
    const palette = { ...base, ...tokens(overrides) };
    for (const [foreground, background, minimum] of [
      ["ink-muted", "surface", 4.5], ["focus", "surface-raised", 3], ["line", "surface-raised", 3]
    ]) {
      const ratio = contrast(palette[`--${foreground}`], palette[`--${background}`]);
      assert.ok(ratio >= minimum, `${theme} high-contrast ${foreground} on ${background} is ${ratio.toFixed(2)}:1`);
    }
    for (const depth of depthChartPairs) {
      const ratio = contrast(palette[`--${depth}`], palette["--surface-soft"]);
      assert.ok(ratio >= 3, `${theme} high-contrast ${depth} on surface-soft is ${ratio.toFixed(2)}:1`);
    }
  }
});
