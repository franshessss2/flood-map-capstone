// Temporary pass: measure where in-page navigation lands relative to the sticky header.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
});

const report = { hidden: [], covered: [] };

test.afterAll(() => {
  if (report.hidden.length || report.covered.length) throw new Error("NAV " + JSON.stringify(report));
});

for (const width of [390, 430, 768, 900, 1280]) {
  test("nav landing " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");

    for (const view of ["stats", "advisories", "privacy", "accessibility", "report", "map"]) {
      const link = page.locator(`a[href='#${view}']`).first();
      if (!(await link.count())) { report.hidden.push(`${width} ${view} no-link`); continue; }
      await link.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(450);
      const measured = await page.evaluate(name => {
        const section = document.querySelector("#v-" + name);
        if (!section || section.hidden) return { missing: true };
        const header = document.querySelector("header.site-header");
        const heading = section.querySelector("h2");
        const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
        const scrollPad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const top = heading ? heading.getBoundingClientRect().top : section.getBoundingClientRect().top;
        return {
          header: Math.round(headerBottom),
          scrollPad,
          top: Math.round(top),
          covered: top < headerBottom - 1,
          styles: header ? getComputedStyle(header).position : "none",
          scrollY: Math.round(scrollY)
        };
      }, view);
      if (measured.missing) { report.hidden.push(`${width} ${view} section-hidden`); continue; }
      if (measured.covered) report.covered.push(`${width} ${view} h2@${measured.top} header@${measured.header} scrollPad=${measured.scrollPad} y=${measured.scrollY}`);
    }
  });
}
