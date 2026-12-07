import { expect, test } from "@playwright/test";

test("Filipino language selection localizes the interface, persists, and restores English", async ({ page }) => {
  await page.goto("/");
  await page.setViewportSize({ width: 320, height: 760 });
  const toggle = page.locator("#language-toggle");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fil");
  await expect(page).toHaveTitle("Mapa ng Baha sa Puerto Princesa");
  await expect(page.locator("#map-title")).toHaveText("Mga beripikadong ulat ng baha");
  await expect(page.locator("#map")).toHaveAttribute("aria-label", "Mapa ng mga beripikadong ulat ng baha");
  await expect(toggle).toHaveText("English");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator("#home-advisory-title").evaluate(element => { element.textContent = "Map"; });
  await page.locator("#summary-note").evaluate(element => { element.textContent = "Map"; });
  await expect(page.locator("#home-advisory-title")).toHaveText("Map");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fil");
  await expect(page.locator("#map-title")).toHaveText("Mga beripikadong ulat ng baha");
  await page.locator("#home-advisory-title").evaluate(element => { element.textContent = "Map"; });
  await page.locator("#summary-note").evaluate(element => { element.textContent = "Map"; });
  await page.locator("nav.site-nav a[href='#admin']").click();
  await page.locator("#lpw").fill("cdrrmo-demo");
  await page.locator("#lf button[type='submit']").click();
  await expect(page.locator("#ad")).toBeVisible();
  await expect(page.locator("#filter-status").locator("xpath=.." )).toContainText("Katayuan");
  await expect(page.locator("#bulk-verify")).toHaveText("Beripikahin ang mga napili");
  await expect(page.locator("#selection-count")).toHaveText("0 ang napili");
  await page.locator("#language-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#map-title")).toHaveText("Verified flood reports");
  await expect(page.locator("#home-advisory-title")).toHaveText("Map");
});
