// Temporary measurement pass: one test per width so each failure message stays under
// the annotation size limit. Removed once the findings are folded into the suite.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

const viewports = [[360, 780], [390, 844], [768, 1024], [900, 1100], [1024, 900], [1280, 900], [1440, 900]];

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.route("https://challenges.cloudflare.com/**", route => route.abort());
});

for (const [width, height] of viewports) {
  test("audit " + width + "x" + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");
    const report = await page.evaluate(() => {
      const path = element => {
        const parts = [];
        let node = element;
        while (node && node.nodeType === 1 && parts.length < 3) {
          let part = node.tagName.toLowerCase();
          if (node.id) part += "#" + node.id;
          else if (node.classList.length) part += "." + [...node.classList].slice(0, 2).join(".");
          parts.unshift(part);
          node = node.parentElement;
        }
        return parts.join(">");
      };
      const visible = element => {
        const style = getComputedStyle(element);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const out = {};
      out.w = innerWidth;
      out.scroll = document.documentElement.scrollWidth;
      const overflowers = [];
      for (const element of document.querySelectorAll("body *")) {
        if (element.closest(".leaflet-container")) continue;
        if (!visible(element)) continue;
        const rect = element.getBoundingClientRect();
        if (rect.right > innerWidth + 1.5 || rect.left < -1.5) overflowers.push(path(element) + " " + Math.round(rect.left) + ".." + Math.round(rect.right));
      }
      out.overflow = overflowers.slice(0, 6);
      out.overflowN = overflowers.length;
      const clipped = [];
      for (const element of document.querySelectorAll("body *")) {
        if (element.children.length || !element.textContent?.trim()) continue;
        if (!visible(element)) continue;
        const style = getComputedStyle(element);
        if (!["hidden", "clip"].includes(style.overflow) && style.textOverflow !== "ellipsis") continue;
        if (element.scrollWidth > element.clientWidth + 1) clipped.push(path(element) + " " + element.scrollWidth + ">" + element.clientWidth + " '" + element.textContent.trim().slice(0, 28) + "'");
      }
      out.clipped = clipped.slice(0, 6);
      out.clippedN = clipped.length;
      const small = [];
      for (const element of document.querySelectorAll("button, a[href], select, summary, input")) {
        if (!visible(element)) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width < 24 || rect.height < 24) small.push(path(element) + " " + Math.round(rect.width) + "x" + Math.round(rect.height));
      }
      out.smallN = small.length;
      out.small = small.slice(0, 8);
      const box = selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)];
      };
      out.box = {
        card: box("#home-rainfall"),
        tools: box(".map-tools"),
        toolbar: box(".map-toolbar"),
        status: box("#map-data-status"),
        map: box("#map"),
        filters: box("#map-filter-panel"),
        side: box(".map-side-column"),
        list: box("#map-reports")
      };
      const mapStyle = getComputedStyle(document.querySelector("#map"));
      out.mapHeight = mapStyle.height;
      out.state = {
        panelOpen: document.querySelector("#map-filter-panel")?.open,
        summaryTab: document.querySelector("#map-filter-panel > summary")?.tabIndex,
        legendHidden: document.querySelector("#lg")?.hidden,
        sheetActive: document.body.classList.contains("map-sheet-active"),
        badgeHidden: document.querySelector("#map-filter-count")?.hidden,
        status: document.querySelector("#map-data-status")?.textContent,
        rain: document.querySelector("#home-rainfall-value")?.textContent
      };
      return out;
    });
    throw new Error("AUDIT " + JSON.stringify(report));
  });
}
