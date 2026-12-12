import { expect, test } from "@playwright/test";

test("the CDRRMO handoff walkthrough remains contained on a phone and honors reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/intro.html");

  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "0");
  await expect(page.locator(".map-signal")).toBeVisible();
  await expect(page.locator(".distribution-link")).toBeHidden();

  await page.locator("#intro").focus();
  await page.keyboard.press("PageDown");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "1");
  await expect(page.locator(".observation-meter")).toBeVisible();
  await page.keyboard.press("PageDown");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "2");
  await expect(page.locator(".review-console")).toBeVisible();
  await expect(page.locator(".review-console")).toContainText("CDRRMO REVIEW DESK");

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.locator(".review-rail").first().evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("none");
});
