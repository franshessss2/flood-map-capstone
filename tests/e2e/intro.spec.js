import { expect, test } from "@playwright/test";

test("the public entry opens a timed orientation walkthrough without prototype or decorative UI", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page).toHaveURL(/\/intro\.html$/);
  const main = page.locator("#intro");
  await expect(main).toBeVisible();
  await expect(page.getByRole("heading", { name: "Share flood observations safely." })).toBeVisible();
  await expect(main.getByRole("link", { name: "Open flood map" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Report a flood" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy notice" })).toBeVisible();
  await expect(page.getByText("CAPSTONE PROTOTYPE", { exact: true })).toHaveCount(0);
  await expect(page.getByText("ILLUSTRATIVE MAP", { exact: false })).toHaveCount(0);

  // One step at a time, with the rest of the copy still in the document behind it.
  await expect(page.locator("#slide-1")).toBeVisible();
  await expect(page.locator("#slide-2")).toBeHidden();
  await expect(page.locator("#slide-2 h2")).toHaveCount(1);
  await expect(page.locator("#slide-2 h2")).toBeHidden();
  await expect(page.locator("#tour-position")).toHaveText("01 / 05 · Share what you see");
  await expect(page.locator(".tour-progress-step")).toHaveCount(5);
  await expect(page.locator(".tour-progress-step").first()).toHaveAttribute("aria-current", "step");
  await expect(page.getByText("Immediate danger?")).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("the walkthrough advances on its own and can be paused", async ({ page }) => {
  await page.clock.install();
  await page.goto("/intro.html");
  await expect(page.locator("#slide-1")).toBeVisible();

  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-2")).toBeVisible();
  await expect(page.locator("#slide-1")).toBeHidden();
  await expect(page.locator("#tour-position")).toHaveText("02 / 05 · Before you report");
  await expect(page.locator(".tour-progress-step").nth(1)).toHaveAttribute("aria-current", "step");

  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-3")).toBeVisible();
  await expect(page).toHaveTitle(/03 \/ 05/);

  // A pause has to outrank the timer, and resuming has to restore it.
  await page.locator("#tour-pause").click();
  await expect(page.locator("#tour-pause")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#tour-pause")).toHaveText("Play");
  await page.clock.fastForward(30_000);
  await expect(page.locator("#slide-3")).toBeVisible();

  await page.locator("#tour-pause").click();
  await expect(page.locator("#tour-pause")).toHaveAttribute("aria-pressed", "false");
  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-4")).toBeVisible();

  // Keyboard and the step buttons both move it, and the last step wraps without leaving.
  await page.locator("#intro").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#slide-5")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#slide-1")).toBeVisible();
  await page.locator(".tour-progress-step").nth(3).click();
  await expect(page.locator("#slide-4")).toBeVisible();
  await expect(page).toHaveURL(/\/intro\.html$/);
});

test("a resident who asks for less motion gets no autoplay but keeps the steps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/intro.html");

  await page.clock.fastForward(60_000);
  await expect(page.locator("#slide-1")).toBeVisible();

  await page.locator("#tour-next").click();
  await expect(page.locator("#slide-2")).toBeVisible();
  await page.locator("#tour-back").click();
  await expect(page.locator("#slide-1")).toBeVisible();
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
