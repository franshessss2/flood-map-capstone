import { expect, test } from "@playwright/test";

test("the public entry opens the redesigned automatic walkthrough with exactly the requested controls absent", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page).toHaveURL(/\/intro\.html$/);
  await expect(page.locator("#intro")).toBeVisible();
  await expect(page.locator(".slide-active")).toContainText("A clearer picture starts with a safer observation.");
  await expect(page.locator(".visual-active .overview-card")).toBeVisible();
  await expect(page.getByText("Skip to map", { exact: true })).toHaveCount(0);
  await expect(page.locator('[aria-label="Open menu"]')).toHaveCount(0);
  await expect(page.locator('[aria-label="Pause automatic slideshow"]')).toHaveCount(0);
  await expect(page.locator('[aria-label="Previous step"]')).toHaveCount(0);
  await expect(page.locator('[aria-label="Next step"]')).toHaveCount(0);

  await expect(page.locator(".slide-active")).toContainText("Notice what’s happening. Stay where it’s safe.", { timeout: 8_000 });
  await expect(page.locator(".visual-active .report-card")).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("the redesigned walkthrough supports keyboard movement, reduced motion, and map handoff on Enter or click", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/intro.html");

  await page.locator("#intro").press("ArrowRight");
  await expect(page.locator(".slide-active")).toContainText("Notice what’s happening. Stay where it’s safe.");
  await page.locator("#intro").press("ArrowRight");
  await expect(page.locator(".slide-active")).toContainText("A person checks it before it goes public.");
  await expect(page.locator(".visual-active .review-card")).toContainText("Before a public pin");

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
