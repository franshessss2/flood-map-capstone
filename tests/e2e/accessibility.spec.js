import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test("public views have no serious or critical axe violations at mobile and desktop sizes in English and Filipino", async ({ page }) => {
  test.setTimeout(150000);
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  const views = ["map", "report", "stats", "advisories", "privacy", "accessibility"];
  const widths = [390, 1280];
  const themes = ["light", "dark"];
  const locales = ["en", "fil"];
  const serious = [];
  const other = new Map();

  for (const locale of locales) {
    await page.goto("/index.html#map");
    if (locale === "fil") await page.locator("#language-toggle").click();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      for (const theme of themes) {
        await page.emulateMedia({ colorScheme: theme });
        for (const view of views) {
          await page.goto("/#" + view);
          await expect(page.locator("#v-" + view)).toBeVisible();
          await page.locator("#v-" + view).evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
          if (view === "map") {
            const rainfallValue = page.locator("#home-rainfall-value");
            // Rainfall completes after the view's initial animation collection. Wait for
            // its finite number-reveal too, so Axe evaluates settled visible text rather
            // than a partially transparent transition frame.
            await expect(rainfallValue).not.toHaveClass(/skeleton/);
            await rainfallValue.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
          }
          if (view === "stats") await expect(page.locator("#stats-grid")).toHaveAttribute("aria-busy", "false");
          await page.evaluate(() => document.fonts.ready);
          const results = await new AxeBuilder({ page }).analyze();
          for (const violation of results.violations) {
            const entry = {
              view, width, theme, locale, rule: violation.id, impact: violation.impact,
              help: violation.help,
              details: violation.nodes.map(node => ({
                target: node.target.join(" "), summary: node.failureSummary,
                contrast: node.any.map(check => check.data)
              }))
            };
            if (["serious", "critical"].includes(violation.impact)) serious.push(entry);
            else other.set(violation.id, { impact: violation.impact, help: violation.help });
          }
        }
      }
    }
  }

  console.info("Axe non-serious findings:", JSON.stringify([...other.entries()]));
  console.info("Axe serious findings:", JSON.stringify(serious));
  expect(serious).toEqual([]);
});

test("the orientation page has no serious or critical axe violations at mobile and desktop sizes", async ({ page }) => {
  const serious = [];
  const other = new Map();

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/intro.html");
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).analyze();
      for (const violation of results.violations) {
        const entry = { width, theme, rule: violation.id, help: violation.help, nodes: violation.nodes.map(node => node.target.join(" ")) };
        if (["serious", "critical"].includes(violation.impact)) serious.push(entry);
        else other.set(violation.id, { impact: violation.impact, help: violation.help });
      }
    }
  }

  console.info("Orientation page axe non-serious findings:", JSON.stringify([...other.entries()]));
  console.info("Orientation page axe serious findings:", JSON.stringify(serious));
  expect(serious).toEqual([]);
});

test("high contrast preference loads stronger light and dark focus tokens", async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.goto("/index.html#map");
  for (const theme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: theme, contrast: "more" });
    const tokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return ["--ink-muted", "--line", "--focus"].map(name => style.getPropertyValue(name).trim());
    });
    expect(tokens).toEqual(theme === "light"
      ? ["#35424a", "#34404a", "#000000"]
      : ["#d2dbe1", "#d2dbe1", "#ffffff"]);
  }
});
