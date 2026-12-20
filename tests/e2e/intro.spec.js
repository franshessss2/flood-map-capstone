import { expect, test } from "@playwright/test";

test("the public entry opens a plain-language orientation page without prototype or decorative walkthrough UI", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page).toHaveURL(/\/intro\.html$/);
  const main = page.locator("#intro");
  await expect(main).toBeVisible();
  await expect(page.getByRole("heading", { name: "Share flood observations safely." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Before you report" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What happens next" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Open flood map" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Report a flood" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy notice" })).toBeVisible();
  await expect(page.getByText("CAPSTONE PROTOTYPE", { exact: true })).toHaveCount(0);
  await expect(page.getByText("ILLUSTRATIVE MAP", { exact: false })).toHaveCount(0);

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("the orientation page links directly to the public map and report form", async ({ page }) => {
  await page.goto("/intro.html");

  await page.locator("#intro").getByRole("link", { name: "Open flood map" }).click();
  await page.waitForURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  await page.goto("/intro.html");
  await page.locator("#intro").getByRole("link", { name: "Report a flood" }).click();
  await page.waitForURL(/\/index\.html#report$/);
  await expect(page.locator("#v-report")).toBeVisible();
});

test("direct map, CDRRMO, and query routes bypass the orientation page and remain reloadable", async ({ page }) => {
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
