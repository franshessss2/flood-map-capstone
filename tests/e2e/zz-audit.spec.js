// Temporary measurement pass. Removed once the findings are folded into the suite.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.route("https://challenges.cloudflare.com/**", route => route.abort());
});

async function snapshot(page) {
  return page.evaluate(() => {
    const box = selector => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return [Math.round(rect.top), Math.round(rect.bottom), Math.round(rect.left), Math.round(rect.right)];
    };
    const visible = element => {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const overflow = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.closest(".leaflet-container") || !visible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.right > innerWidth + 1.5 || rect.left < -1.5) {
        overflow.push((element.id || element.className || element.tagName) + " " + Math.round(rect.left) + ".." + Math.round(rect.right));
      }
    }
    const clipped = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.children.length || !element.textContent?.trim() || !visible(element)) continue;
      if (element.closest(".nav-link-text, .visually-hidden, .copy-buffer")) continue;
      const style = getComputedStyle(element);
      if (!["hidden", "clip"].includes(style.overflow) && style.textOverflow !== "ellipsis") continue;
      if (element.scrollWidth > element.clientWidth + 1) clipped.push((element.className || element.tagName) + " '" + element.textContent.trim().slice(0, 24) + "'");
    }
    const overlap = (a, b) => {
      const first = document.querySelector(a)?.getBoundingClientRect();
      const second = document.querySelector(b)?.getBoundingClientRect();
      if (!first || !second) return null;
      const horizontal = Math.min(first.right, second.right) - Math.max(first.left, second.left);
      const vertical = Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top);
      return horizontal > 1 && vertical > 1 ? Math.round(horizontal) + "x" + Math.round(vertical) : null;
    };
    return {
      scrollY: Math.round(scrollY),
      lang: document.documentElement.lang,
      heading: box("#map-title"),
      card: box("#home-rainfall"),
      tools: box(".map-tools"),
      map: box("#map"),
      overflowN: overflow.length,
      overflow: overflow.slice(0, 5),
      clippedN: clipped.length,
      clipped: clipped.slice(0, 6),
      pairs: {
        cardTools: overlap("#home-rainfall", ".map-tools"),
        cardMap: overlap("#home-rainfall", "#map"),
        toolsMap: overlap(".map-tools", "#map"),
        statusMap: overlap("#map-data-status", "#map"),
        filtersMap: overlap("#map-filter-panel", "#map")
      },
      retry: box("#retry-rainfall"),
      rain: document.querySelector("#home-rainfall-value")?.textContent
    };
  });
}

for (const [width, height] of [[1440, 900], [1024, 900], [900, 1100], [390, 844]]) {
  test("scroll and filipino " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");
    await page.waitForTimeout(1200);
    const english = await snapshot(page);

    await page.locator("#language-toggle").click();
    await page.waitForTimeout(600);
    const filipino = await snapshot(page);

    throw new Error("SNAP " + JSON.stringify({ width, english, filipino }));
  });
}
