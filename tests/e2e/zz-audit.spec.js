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
    test.setTimeout(90000);
    const problems = [];
    page.on("pageerror", error => problems.push("pageerror: " + error.message));
    page.on("console", message => {
      if (message.type() === "error" && !message.text().includes("net::ERR_FAILED")) problems.push("console: " + message.text());
    });

    await page.setViewportSize({ width, height: 900 });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");

    // Filter, list, legend, boundaries, language, and the report form's validation path.
    if (await page.locator("#map-filter-panel").evaluate(panel => !panel.open)) {
      await page.locator("#map-filter-panel > summary").click();
    }
    await page.locator("#per").selectOption("week");
    await page.locator("#dep").selectOption("waist");
    await page.waitForTimeout(300);
    const clear = page.locator("#clear-map-filters");
    if (await clear.isVisible()) await clear.evaluate(button => button.click());
    await page.locator("#map-reports summary").click();
    await page.waitForTimeout(200);
    await page.locator("#legend-toggle").click();
    await page.locator("#legend-toggle").click();
    await page.locator("#map-boundaries").click();
    await page.waitForTimeout(400);
    await page.locator("#language-toggle").click();
    await page.waitForTimeout(300);
    await page.locator("#language-toggle").click();
    await page.locator("#next-location").click();
    await page.waitForTimeout(200);
    await page.locator(".site-nav a[href='#stats']").first().click();
    await page.waitForTimeout(500);
    await page.locator(".site-nav a[href='#advisories']").first().click();
    await page.waitForTimeout(500);
    await page.locator(".site-nav a[href='#map']").first().click();
    await page.waitForTimeout(800);
    await page.locator("#clear-map-filters").evaluate(button => button.click());
    await page.waitForTimeout(500);

    const unique = [...new Set(problems)];
    if (unique.length) throw new Error("RUNTIME " + JSON.stringify({ width, unique: unique.slice(0, 8) }));
  });
}
