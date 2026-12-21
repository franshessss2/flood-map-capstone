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
  await page.setViewportSize({ width: 1115, height: 860 });
  await page.goto("/index.html#map");
  await page.waitForTimeout(400);
  const data = await page.evaluate(() => {
    const box = sel => {
      const el = document.querySelector(sel);
      if (!el) return sel + "=missing";
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return sel + "=[" + Math.round(r.left) + "," + Math.round(r.top) + ".." + Math.round(r.right) + "," + Math.round(r.bottom) + " w" + Math.round(r.width) + " m:" + s.margin + " pos:" + s.position + "]";
    };
    return [
      box(".map-workspace"), box(".map-canvas-column"), box(".map-toolbar"), box(".map-tools"),
      box("#home-rainfall"), box(".map-side-column"), box("#map-filter-panel"), box("#map")
    ];
  });
  throw new Error("PROBE4 " + data.join(" | "));
});
