import { expect, test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test("Filipino language selection localizes the interface for the current session without persistence", async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.goto("/index.html#map");
  await page.setViewportSize({ width: 320, height: 760 });
  const toggle = page.locator("#language-toggle");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fil");
  await expect(page).toHaveTitle("Mapa ng Baha sa Puerto Princesa");
  await expect(page.locator("#map-title")).toHaveText("Mga beripikadong ulat ng baha");
  await expect(page.locator("#map")).toHaveAttribute("aria-label", "Mapa ng mga beripikadong ulat ng baha");
  await expect(page.locator("#map-filter-panel summary")).toHaveAttribute("aria-label", "Mga filter ng mapa");
  await expect(page.locator("#map-locate")).toHaveAttribute("aria-label", "Aking lokasyon");
  await expect(toggle).toHaveText("English");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator("#home-advisory-title").evaluate(element => { element.textContent = "Map"; });
  await page.locator("#summary-note").evaluate(element => { element.textContent = "Map"; });
  await expect(page.locator("#home-advisory-title")).toHaveText("Map");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#map-title")).toHaveText("Verified flood reports");
  await page.locator("#language-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fil");
  await expect(page.locator("#language-toggle")).toHaveText("English");
});
