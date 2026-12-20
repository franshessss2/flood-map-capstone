// Temporary measurement pass: narrow WebView widths and the print layout.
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
    const visible = element => {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
      if (element.closest("[hidden]")) return false;
      return element.getClientRects().length > 0;
    };
    const label = element => (element.id ? "#" + element.id : element.tagName.toLowerCase() + (element.className ? "." + String(element.className).split(" ")[0] : ""));
    const box = selector => {
      const element = document.querySelector(selector);
      if (!element || !element.getClientRects().length) return null;
      const rect = element.getBoundingClientRect();
      return [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)];
    };
    const overflow = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.closest(".leaflet-container") || !visible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.right > innerWidth + 1.5 || rect.left < -1.5) overflow.push(label(element) + " " + Math.round(rect.left) + ".." + Math.round(rect.right));
    }
    const small = [];
    for (const element of document.querySelectorAll("button, a[href], select, summary, input, [role='button']")) {
      if (!visible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 24) small.push(label(element) + " " + Math.round(rect.width) + "x" + Math.round(rect.height));
    }
    const clipped = [];
    for (const element of document.querySelectorAll("main *")) {
      if (element.children.length || !element.textContent?.trim() || !visible(element)) continue;
      if (element.closest(".nav-link-text, .visually-hidden, .copy-buffer")) continue;
      const style = getComputedStyle(element);
      if (!["hidden", "clip"].includes(style.overflow) && style.textOverflow !== "ellipsis") continue;
      if (element.scrollWidth > element.clientWidth + 1) clipped.push(label(element) + " '" + element.textContent.trim().slice(0, 20) + "'");
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      overflow: overflow.slice(0, 5),
      small: small.slice(0, 6),
      clipped: clipped.slice(0, 5),
      boxes: {
        map: box("#map"),
        card: box("#home-rainfall"),
        toolbar: box(".map-toolbar"),
        filters: box("#map-filter-panel"),
        statsGrid: box("#stats-grid"),
        form: box("#f"),
        nav: box("header.site-header"),
        toast: box("#toast")
      }
    };
  });
}

for (const view of ["map", "report", "stats"]) {
  test("narrow " + view, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/index.html#" + view);
    await page.waitForTimeout(900);
    const report = await measure(page);
    const interesting = {
      view,
      width: report.width,
      scrollWidth: report.scrollWidth,
      innerWidth: report.innerWidth,
      overflow: report.overflow,
      small: report.small,
      clipped: report.clipped,
      boxes: report.boxes
    };
    if (report.overflow.length || report.clipped.length || report.small.length) throw new Error("NARROW " + JSON.stringify(interesting));
  });
}

for (const view of ["map", "stats"]) {
  test("print " + view, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto("/index.html#" + view);
    await page.waitForTimeout(800);
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(200);
    const report = await measure(page);
    const extra = await page.evaluate(() => {
      const hidden = [];
      for (const selector of ["header.site-header", "nav", "#mobile-report-bar", "#toast", "footer", "#print-date", "#print-stats"]) {
        const element = document.querySelector(selector);
        if (!element) continue;
        hidden.push(selector + ":" + (getComputedStyle(element).display === "none" ? "hidden" : "shown"));
      }
      return { hidden, bodyHeight: document.body.scrollHeight };
    });
    const interesting = {
      view,
      scrollWidth: report.scrollWidth,
      innerWidth: report.innerWidth,
      overflow: report.overflow,
      boxes: report.boxes,
      ...extra
    };
    if (report.overflow.length || report.scrollWidth > report.innerWidth + 1) throw new Error("PRINT " + JSON.stringify(interesting));
  });
}
