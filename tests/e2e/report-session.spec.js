import { expect, test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.abort());
});

test("an unfinished report restores its fields and step after a refresh without restoring a photo", async ({ page }) => {
  await page.goto("/index.html#report");
  await page.locator("#manual-coordinates summary").click();
  await page.locator("#lat").fill("9.778071");
  await page.locator("#lng").fill("118.760375");
  await page.locator("#lng").dispatchEvent("change");
  await expect(page.locator("#pin-status")).not.toHaveText("");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fb").fill("San Manuel");
  await page.locator("#fd input[value='waist']").check();
  await page.locator("#fn").fill("Road is passable");

  await expect(page.locator("#report-draft-panel")).toBeVisible();
  await expect(page.locator("#report-step-2")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("ppfm_report_draft_v1")));
  expect(saved).toMatchObject({
    route: "report",
    step: 2,
    lat: "9.778071",
    lng: "118.760375",
    barangay: "San Manuel",
    depth: "waist",
    note: "Road is passable"
  });
  expect(saved).not.toHaveProperty("photo");

  await page.reload();
  await expect(page.locator("#report-step-2")).toBeVisible();
  await expect(page.locator("#lat")).toHaveValue("9.778071");
  await expect(page.locator("#lng")).toHaveValue("118.760375");
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await expect(page.locator("#fd input[value='waist']")).toBeChecked();
  await expect(page.locator("#fn")).toHaveValue("Road is passable");
  await expect(page.locator("#photo-draft-note")).toBeVisible();

  await page.getByRole("button", { name: "Clear unfinished report" }).click();
  await expect(page.locator("#report-draft-panel")).toBeHidden();
  await expect(page.locator("#report-step-1")).toBeVisible();
  await expect(page.locator("#lat")).toHaveValue("");
  await expect(page.locator("#fn")).toHaveValue("");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("ppfm_report_draft_v1"))).toBeNull();
});

test("the localhost demo warns after 20 seconds, can stay, then returns to the intro after five more", async ({ page }) => {
  await page.clock.install();
  await page.goto("/index.html#map");
  await page.clock.fastForward(20_000);
  await expect(page.locator("#inactivity-warning")).toBeVisible();
  await expect(page.locator("#inactivity-countdown")).toHaveText("5");

  await page.getByRole("button", { name: "Stay on this page" }).click();
  await expect(page.locator("#inactivity-warning")).toBeHidden();
  await page.clock.fastForward(20_000);
  await expect(page.locator("#inactivity-warning")).toBeVisible();
  await page.clock.fastForward(5_500);
  await expect(page).toHaveURL(/\/intro\.html$/);
  await expect(page.getByRole("link", { name: "Continue where you left off" })).toBeVisible();
});

test("the demo inactivity guard does not run on the admin route", async ({ page }) => {
  await page.clock.install();
  await page.goto("/index.html#admin");
  await page.clock.fastForward(30_000);
  await expect(page).toHaveURL(/\/index\.html#admin$/);
  await expect(page.locator("#inactivity-warning")).toBeHidden();
});
