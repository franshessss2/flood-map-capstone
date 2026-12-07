import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

const port = Number(process.env.PPFM_SCREENSHOT_PORT || 4179);
const baseURL = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["scripts/serve.mjs", "--port", String(port)], { stdio: "ignore" });
let browser;

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode != null) throw new Error(`Preview server exited with code ${server.exitCode}.`);
    try {
      const response = await fetch(baseURL);
      if (response.ok) return;
    } catch { /* The local preview is still starting. */ }
    await delay(100);
  }
  throw new Error(`Preview server did not start at ${baseURL}.`);
}

try {
  await waitForServer();
  browser = await chromium.launch();
  for (const view of ["map", "report", "stats", "advisories", "admin"]) {
    for (const width of [390, 1280]) {
      for (const theme of ["light", "dark"]) {
        const height = width === 390 ? 844 : 900;
        const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        await page.goto(`${baseURL}/`);
        if (view !== "map") await page.locator(`nav.site-nav a[href='#${view}']`).click();
        await page.locator(`#v-${view}`).waitFor({ state: "visible" });
        await page.evaluate(() => globalThis.document.fonts.ready);
        if (view === "map") {
          await page.waitForFunction(() => globalThis.document.querySelector("#map-kpis")?.getAttribute("aria-busy") === "false");
          await page.waitForFunction(() => !globalThis.document.querySelector("#home-rainfall-value")?.classList.contains("skeleton"), null, { timeout: 8000 }).catch(() => {});
        }
        if (view === "stats") await page.waitForFunction(() => globalThis.document.querySelector("#stats-grid")?.getAttribute("aria-busy") === "false");
        if (view === "admin") {
          await page.locator("#lpw").fill("cdrrmo-demo");
          await page.locator("#lf button[type='submit']").click();
          await page.locator("#ad").waitFor({ state: "visible" });
          await page.evaluate(() => globalThis.scrollTo(0, 0));
        }
        await page.waitForTimeout(200);
        const path = `docs/screenshots/after-${view}-${width}-${theme}.png`;
        await page.screenshot({ path, fullPage: !(view === "admin" && width === 390) });
        console.info(path);
        if (view === "map" && width === 390 && theme === "light") {
          await page.locator("#map").scrollIntoViewIfNeeded();
          await page.waitForFunction(() => globalThis.document.body.classList.contains("map-sheet-active"));
          await page.locator("#sheet-half").click();
          await page.waitForTimeout(170);
          const sheetPath = "docs/screenshots/after-map-sheet-390-light.png";
          await page.screenshot({ path: sheetPath });
          console.info(sheetPath);
        }
        await context.close();
      }
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
