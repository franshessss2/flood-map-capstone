import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["vendor/**", "intro-assets/**", "publish/**", "playwright-report/**", "test-results/**", "coverage/**", ".playwright-cli/**", "desktop/app/**", "desktop/dist/**"] },
  js.configs.recommended,
  {
    files: ["js/**/*.js", "prototypes/**/*.js"],
    languageOptions: { globals: { ...globals.browser, L: "readonly" } }
  },
  {
    files: ["sw.js", "service-worker.js"],
    languageOptions: { globals: globals.serviceworker }
  },
  {
    files: ["scripts/**/*.mjs", "prototypes/**/*.mjs", "tests/**/*.js", "*.config.js", "desktop/**/*.cjs"],
    languageOptions: { globals: globals.node }
  },
  {
    files: ["tests/e2e/**/*.js"],
    languageOptions: { globals: globals.browser }
  }
];
