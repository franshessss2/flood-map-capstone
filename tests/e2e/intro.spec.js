import { expect, test } from "@playwright/test";

test("the CDRRMO handoff walkthrough remains manual, contained on a phone, and honors reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/intro.html");

  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "0");
  await expect(page.locator(".map-signal")).toBeVisible();
  await expect(page.locator(".distribution-link")).toBeHidden();
  await expect(page.locator("#walkthrough-previous")).toBeDisabled();
  await expect(page.locator("#walkthrough-next")).toBeVisible();
  await expect(page.locator("#walkthrough-open-map")).toBeHidden();

  await page.locator("#walkthrough-next").click();
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "1");
  await expect(page.locator(".observation-meter")).toBeVisible();
  await expect(page.locator("#walkthrough-previous")).toBeEnabled();
  await page.locator("#walkthrough-next").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "2");
  await expect(page.locator(".review-console")).toBeVisible();
  await expect(page.locator(".review-console")).toContainText("CDRRMO REVIEW DESK");
  await page.keyboard.press("End");
  await expect(page.locator(".page.active")).toHaveAttribute("data-index", "4");
  await expect(page.locator("#walkthrough-next")).toBeHidden();
  await expect(page.locator("#walkthrough-open-map")).toBeVisible();
  await expect(page.locator("#walkthrough-open-map")).toBeFocused();

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.locator(".review-rail").first().evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("none");
});
