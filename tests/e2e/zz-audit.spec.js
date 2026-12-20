// Temporary pass: listen for runtime errors while exercising the public flows.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.route("https://challenges.cloudflare.com/**", route => route.abort());
});

for (const width of [390, 1280]) {
  test("runtime errors " + width, async ({ page }) => {
    test.setTimeout(120000);
    const problems = [];
    page.on("pageerror", error => problems.push("pageerror: " + error.message));
    page.on("console", message => {
      if (message.type() === "error" && !message.text().includes("net::ERR_FAILED")) problems.push("console: " + message.text());
    });
    const tap = async selector => {
      await page.locator(selector).click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(150);
    };

    await page.setViewportSize({ width, height: 900 });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");

    if (!(await page.locator("#map-filter-panel").evaluate(panel => panel.open))) {
      await tap("#map-filter-panel > summary");
    }
    await page.locator("#per").selectOption("day", { timeout: 5000 }).catch(() => {});
    await tap("#map-reports summary");
    await page.locator("#map-list button").first().click({ timeout: 3000 }).catch(() => {});
    await tap("#legend-toggle");
    await tap("#legend-toggle");
    await tap("#map-boundaries");
    await page.waitForTimeout(500);
    await tap("#language-toggle");
    await tap("#language-toggle");
    await tap(".site-nav a[href='#report']");
    await page.waitForTimeout(400);
    await tap("#next-location");
    await tap(".site-nav a[href='#stats']");
    await page.waitForTimeout(600);
    await tap(".site-nav a[href='#advisories']");
    await page.waitForTimeout(600);
    await tap(".site-nav a[href='#map']");
    await page.waitForTimeout(800);

    const unique = [...new Set(problems)];
    if (unique.length) throw new Error("RUNTIME " + JSON.stringify({ width, unique: unique.slice(0, 8) }));
  });
}
