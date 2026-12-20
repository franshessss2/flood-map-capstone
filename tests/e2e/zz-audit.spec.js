// Temporary measurement pass: prints layout and reference-integrity facts for the
// public map at representative widths so they can be read from the CI log.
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

test("audit the public map layout", async ({ page }) => {
  const collected = [];
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto("/index.html#map");
    await page.waitForSelector("#map-kpis[aria-busy='false']");
    const report = await page.evaluate(() => {
      const path = element => {
        const parts = [];
        let node = element;
        while (node && node.nodeType === 1 && parts.length < 4) {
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
      out.overflow = {
        innerWidth,
        docScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth
      };
      const overflowers = [];
      for (const element of document.querySelectorAll("body *")) {
        if (!visible(element)) continue;
        const rect = element.getBoundingClientRect();
        if (rect.right > innerWidth + 1.5 || rect.left < -1.5) {
          overflowers.push({ path: path(element), left: Math.round(rect.left), right: Math.round(rect.right) });
        }
      }
      out.overflowCount = overflowers.length;
      out.overflowers = overflowers.slice(0, 8);
      const ids = new Map();
      for (const element of document.querySelectorAll("[id]")) ids.set(element.id, (ids.get(element.id) ?? 0) + 1);
      out.duplicateIds = [...ids].filter(([, count]) => count > 1).map(([id]) => id);
      const dangling = [];
      for (const element of document.querySelectorAll("[aria-controls],[aria-labelledby],[aria-describedby],label[for]")) {
        for (const attribute of ["aria-controls", "aria-labelledby", "aria-describedby", "for"]) {
          const value = element.getAttribute(attribute);
          if (!value) continue;
          for (const id of value.split(/\s+/)) {
            if (!document.getElementById(id)) dangling.push({ path: path(element), attribute, id });
          }
        }
      }
      out.dangling = dangling.slice(0, 10);
      out.danglingCount = dangling.length;
      const small = [];
      for (const element of document.querySelectorAll("button, a[href], select, summary, input, [role='button']")) {
        if (!visible(element)) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width < 24 || rect.height < 24) small.push({ path: path(element), w: Math.round(rect.width), h: Math.round(rect.height) });
      }
      out.smallCount = small.length;
      out.small = small.slice(0, 10);
      const hiddenFocusable = [];
      for (const element of document.querySelectorAll("a[href],button,select,input,textarea,summary")) {
        if (visible(element)) continue;
        hiddenFocusable.push(path(element));
      }
      out.hiddenControls = hiddenFocusable.slice(0, 14);
      out.hiddenControlCount = hiddenFocusable.length;
      const box = selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
      };
      out.boxes = {
        card: box("#home-rainfall"),
        toolbar: box(".map-toolbar"),
        tools: box(".map-tools"),
        status: box("#map-data-status"),
        map: box("#map"),
        filters: box("#map-filter-panel"),
        side: box(".map-side-column"),
        sheet: box("#map-report-sheet")
      };
      out.state = {
        panelOpen: document.querySelector("#map-filter-panel")?.open,
        summaryTabIndex: document.querySelector("#map-filter-panel > summary")?.tabIndex,
        legendHidden: document.querySelector("#lg")?.hidden,
        legendExpanded: document.querySelector("#legend-toggle")?.getAttribute("aria-expanded"),
        sheetActive: document.body.classList.contains("map-sheet-active"),
        badgeHidden: document.querySelector("#map-filter-count")?.hidden,
        statusText: document.querySelector("#map-data-status")?.textContent,
        rainText: document.querySelector("#home-rainfall-value")?.textContent
      };
      return out;
    });
    collected.push({ viewport: width + "x" + height, report });
  }
  throw new Error("AUDIT " + JSON.stringify(collected));
});
