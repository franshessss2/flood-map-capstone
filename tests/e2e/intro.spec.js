import { expect, test } from "@playwright/test";

test("the public entry opens the automatic, looping walkthrough without visible slide controls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page).toHaveURL(/\/intro\.html$/);
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "0");
  await expect(page.locator(".map-signal")).toBeVisible();
  await expect(page.locator(".distribution-link")).toBeHidden();
  await expect(page.locator("#walkthrough-previous")).toHaveCount(0);
  await expect(page.locator("#walkthrough-next")).toHaveCount(0);
  await expect(page.locator("#walkthrough-open-map")).toHaveCount(0);
  await expect(page.locator(".nav-hint")).toContainText("TAP OR PRESS ENTER TO OPEN THE MAP");

  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "1", { timeout: 8_000 });
  await expect(page.locator(".observation-meter")).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("the walkthrough supports keyboard movement, honors reduced motion, and enters the map on Enter or click", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/intro.html");

  await page.locator("#intro").press("ArrowRight");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "1");
  await page.locator("#intro").press("ArrowRight");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "2");
  await expect(page.locator(".review-console")).toContainText("CDRRMO REVIEW DESK");
  await expect.poll(() => page.locator(".review-rail").first().evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("none");

  await page.locator("#intro").press("Enter");
  await page.waitForURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  await page.goto("/intro.html");
  await page.locator("#intro").click({ position: { x: 12, y: 400 } });
  await page.waitForURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();
});

test("direct map, CDRRMO, and query routes bypass the intro and remain reloadable", async ({ page }) => {
  await page.goto("/index.html#map");
  await expect(page).toHaveURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  await page.goto("/index.html#admin");
  await expect(page).toHaveURL(/\/index\.html#admin$/);
  await expect(page.locator("#v-admin")).toBeVisible();
  await expect(page.locator("#lf")).toBeVisible();

  await page.goto("/index.html?preview=1");
  await expect(page).toHaveURL(/\/index\.html\?preview=1$/);
  await expect(page.locator("#v-map")).toBeVisible();
});
