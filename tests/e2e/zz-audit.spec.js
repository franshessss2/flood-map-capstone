// Temporary measurement pass for navigation scroll behavior. Removed once folded in.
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

async function measure(page) {
  return page.evaluate(() => {
    const box = selector => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return [Math.round(rect.top), Math.round(rect.bottom), Math.round(rect.left), Math.round(rect.width)];
    };
    const header = document.querySelector("header.site-header");
    const heading = document.querySelector("main section:not([hidden]) h2");
    return {
      scrollY: Math.round(scrollY),
      innerHeight,
      header: box("header.site-header"),
      headerPosition: getComputedStyle(header).position,
      headerHeight: Math.round(header.getBoundingClientRect().height),
      main: box("#main"),
      vmap: box("#v-map"),
      mapCanvas: box("#map"),
      heading: heading ? heading.textContent.trim() + " @" + Math.round(heading.getBoundingClientRect().top) : null,
      activeHeading: box("main section:not([hidden]) h2"),
      status: document.querySelector("#map-data-status")?.textContent,
      rain: document.querySelector("#home-rainfall-value")?.textContent,
      focused: document.activeElement?.tagName + "#" + (document.activeElement?.id || "")
    };
  });
}

for (const [width, height] of [[1440, 900], [1024, 900], [900, 1100], [390, 844]]) {
  test("navigate " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");
    await page.waitForTimeout(900);
    const onLoad = await measure(page);

    await page.locator(".site-nav a[href='#stats']").first().click();
    await page.waitForTimeout(400);
    const onStats = await measure(page);

    await page.locator(".site-nav a[href='#map']").first().click();
    await page.waitForTimeout(400);
    const backToMap = await measure(page);

    await page.locator(".site-nav a[href='#report']").first().click();
    await page.waitForTimeout(400);
    const onReport = await measure(page);

    const footer = await page.evaluate(() => {
      const link = document.querySelector("small.footer-note a");
      if (!link) return null;
      const rect = link.getBoundingClientRect();
      return [Math.round(rect.width), Math.round(rect.height), getComputedStyle(link).display];
    });

    throw new Error("NAV " + JSON.stringify({ width, onLoad, onStats, backToMap, onReport, footer }));
  });
}
