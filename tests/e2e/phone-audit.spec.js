// TEMPORARY audit probe: measures the phone layouts in real Chromium and reports the
// numbers through a failing assertion. Deleted once the findings are turned into fixes.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

const WIDTHS = [320, 360, 390, 414];

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.abort());
});

async function probe(page) {
  return page.evaluate(() => {
    const name = el => {
      const cls = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + cls;
    };
    const scrollable = el => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowX)) return true;
      }
      return false;
    };
    const seen = el => el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false &&
      el.getClientRects().length > 0;

    const wide = [];
    const tiny = new Set();
    const taps = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!seen(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.right > window.innerWidth + 1 && !scrollable(el) && wide.length < 8) {
        wide.push(name(el) + "→" + Math.round(rect.right) + " " + (el.textContent ?? "").trim().slice(0, 18));
      }
      const style = getComputedStyle(el);
      const ownText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      const size = Number.parseFloat(style.fontSize);
      if (ownText && size < 11) tiny.add(name(el) + "@" + size);
      if (el.matches("a[href], button, summary, select, input, textarea, [role=\"button\"]") && taps.length < 8) {
        if (rect.height < 24 || rect.width < 24) taps.push(name(el) + " " + Math.round(rect.width) + "x" + Math.round(rect.height));
      }
    }
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      wide,
      tiny: [...tiny].slice(0, 10),
      taps
    };
  });
}

test("phone layout audit", async ({ page }) => {
  const rows = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 740 });
    await page.clock.install();
    await page.goto("/index.html#map");
    await page.waitForTimeout(400);
    const map = await page.evaluate(() => ({
      map: Math.round(document.querySelector("#map")?.getBoundingClientRect().height ?? 0),
      header: Math.round(document.querySelector("header.site-header")?.getBoundingClientRect().height ?? 0),
      viewport: window.innerHeight
    }));
    rows.push({ page: "map", width, ...(await probe(page)), ...map });

    await page.goto("/intro.html");
    await page.waitForTimeout(300);
    const stage = await page.evaluate(() => {
      const stageBox = document.querySelector(".tour-stage")?.getBoundingClientRect();
      return { stage: Math.round(stageBox?.height ?? 0), slide: Math.round(document.querySelector(".tour-slide.is-active")?.getBoundingClientRect().height ?? 0) };
    });
    rows.push({ page: "intro", width, ...(await probe(page)), ...stage });
  }
  throw new Error("PHONE-AUDIT " + JSON.stringify(rows));
});
