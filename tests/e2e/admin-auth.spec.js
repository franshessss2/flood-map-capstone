import { expect, test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

async function mockReviewerAuth(page, { recovery = false, resetError = false, recoveryError = false } = {}) {
  await page.route("**/vendor/supabase/supabase.js", route => route.fulfill({
    contentType: "text/javascript; charset=utf-8",
    body: `
      globalThis.supabase = {
        createClient() {
          return {
            auth: {
              resetPasswordForEmail: async (email, options) => {
                globalThis.__reviewerReset = { email, redirectTo: options.redirectTo };
                return { data: {}, error: ${resetError ? "{ message: 'Account not found' }" : "null"} };
              },
              getSession: async () => ({ data: { session: ${recovery ? "{ user: { id: 'reviewer-id' } }" : "null"} }, error: ${recoveryError ? "{ message: 'Expired token' }" : "null"} }),
              updateUser: async ({ password }) => {
                globalThis.__reviewerPassword = password;
                return { data: {}, error: null };
              },
              signOut: async () => {
                globalThis.__reviewerSignedOut = true;
                return { error: null };
              }
            }
          };
        }
      };
    `
  }));
}

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
});

test("reviewer login requests a generic password reset email without revealing account eligibility", async ({ page }) => {
  await mockReviewerAuth(page);
  await page.goto("/#admin");

  await page.locator("#lem").fill("reviewer@example.com");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.locator("#toast")).toContainText("If this email is eligible for reviewer sign-in");
  await expect.poll(() => page.evaluate(() => globalThis.__reviewerReset)).toEqual({
    email: "reviewer@example.com",
    redirectTo: "https://flood-map-capstone.pages.dev"
  });
});

test("a reset request stays generic when Auth declines it", async ({ page }) => {
  await mockReviewerAuth(page, { resetError: true });
  await page.goto("/#admin");

  await page.locator("#lem").fill("not-an-account@example.com");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.locator("#toast")).toContainText("If this email is eligible for reviewer sign-in");
  await expect(page.locator("#toast")).not.toContainText("Account not found");
});

test("an invalid recovery callback clears its token and returns the reviewer to sign-in", async ({ page }) => {
  await mockReviewerAuth(page, { recoveryError: true });
  await page.goto("/#access_token=expired-token&token_type=bearer&type=recovery");

  await expect(page).toHaveURL(/#admin$/);
  await expect(page.locator("#lf")).toBeVisible();
  await expect(page.locator("#lem")).toBeFocused();
  await expect(page.locator("#toast")).toContainText("This password reset link is invalid or expired.");
  expect(page.url()).not.toContain("access_token");
});

test("a recovery link opens a one-time password form, removes its token, and signs the reviewer out after saving", async ({ page }) => {
  await mockReviewerAuth(page, { recovery: true });
  await page.goto("/#access_token=test-token&token_type=bearer&type=recovery");

  await expect(page.locator("#password-recovery")).toBeVisible();
  await expect(page.locator("#reset-password")).toBeFocused();
  await expect(page).toHaveURL(/#admin$/);
  expect(page.url()).not.toContain("access_token");

  await page.locator("#reset-password").fill("a secure new password");
  await page.locator("#reset-password-confirm").fill("different password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.locator("#toast")).toContainText("Passwords do not match.");
  expect(await page.evaluate(() => globalThis.__reviewerPassword)).toBeUndefined();

  await page.locator("#reset-password-confirm").fill("a secure new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.locator("#toast")).toContainText("Password updated. Sign in with your new password.");
  await expect(page.locator("#lf")).toBeVisible();
  await expect.poll(() => page.evaluate(() => ({ password: globalThis.__reviewerPassword, signedOut: globalThis.__reviewerSignedOut }))).toEqual({
    password: "a secure new password",
    signedOut: true
  });
});
