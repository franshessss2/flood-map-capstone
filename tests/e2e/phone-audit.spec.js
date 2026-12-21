// TEMPORARY probe: where does the map side column overlap at desktop widths?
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

test("side column probe", async ({ page }) => {
  const rows = [];
  for (const [width, height] of [[1115, 860], [1024, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/index.html#map");
    await page.waitForTimeout(400);
    const data = await page.evaluate(() => {
      const box = sel => {
        const el = document.querySelector(sel);
        if (!el) return sel + "=missing";
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return sel + "=[" + Math.round(r.top) + ".." + Math.round(r.bottom) + " x " + Math.round(r.width) + " m:" + s.margin + " z:" + s.zIndex + " pos:" + s.position + " max:" + s.maxWidth + "]";
      };
      return [
        box(".map-workspace"), box(".map-side-column"),
        box("#home-rainfall"), box("#map-filter-panel"), box("#map-filter-panel .map-filters"),
        box("#per"), box("#brg"), box("#dep"),
        box("#map-kpis"), box("#map-report-sheet"), box("#map")
      ];
    });
    rows.push(width + " :: " + data.join(" | "));
  }
  throw new Error("PROBE3 " + rows.join(" || "));
});
