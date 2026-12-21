// TEMPORARY audit probe v2: deeper measurements for the phone layout review.
import { test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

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
        if (/(auto|scroll)/.test(getComputedStyle(node).overflowX)) return true;
      }
      return false;
    };
    const seen = el => el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false &&
      el.getClientRects().length > 0;

    const wide = [];
    const small = [];
    const taps = [];
    const tiny = new Set();
    for (const el of document.querySelectorAll("body *")) {
      if (!seen(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.right > window.innerWidth + 1 && !scrollable(el) && !el.className.includes?.("leaflet") && wide.length < 6) {
        wide.push(name(el) + ">" + Math.round(rect.right));
      }
      const style = getComputedStyle(el);
      if (Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && Number.parseFloat(style.fontSize) < 11) {
        tiny.add(name(el) + "@" + Number.parseFloat(style.fontSize));
      }
      if (el.matches("a[href], button, summary, select, input, textarea")) {
        const target = Math.min(rect.width, rect.height);
        if (target < 44 && target >= 24 && small.length < 6) small.push(name(el) + " " + Math.round(rect.width) + "x" + Math.round(rect.height));
        if (target < 24 && taps.length < 6) taps.push(name(el) + " " + Math.round(rect.width) + "x" + Math.round(rect.height));
      }
    }
    return [
      "ov=" + (document.documentElement.scrollWidth - window.innerWidth),
      "wide=" + (wide.slice(0, 2).join(",") || "-"),
      "tiny=" + ([...tiny].slice(0, 4).join(",") || "-"),
      "mid=" + small.length + ":" + (small.slice(0, 2).join(",") || "-"),
      "small=" + taps.length
    ].join(" ");
  });
}

test("phone layout audit v2", async ({ page }) => {
  const rows = [];

  for (const [width, height] of [[320, 740], [390, 844], [740, 360], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.clock.install();
    await page.goto("/index.html#map");
    await page.waitForTimeout(400);

    const shell = await page.evaluate(() => {
      const h = sel => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? 0);
      const header = document.querySelector("header.site-header");
      return {
        vp: window.innerHeight,
        header: h("header.site-header"),
        civic: h(".site-civic-strip"),
        identity: h(".identity"),
        nav: h(".site-nav"),
        sticky: getComputedStyle(header).position,
        map: h("#map"),
        filtersOpen: document.querySelector("#map-filter-panel")?.hasAttribute("open")
      };
    });
    rows.push("map " + width + "x" + height + " " + Object.entries(shell).map(([k, v]) => k + "=" + v).join(" ") + " " + (await probe(page)));

    // Filipino copy is longer; it is where narrow layouts tend to fail.
    await page.locator("#language-toggle").click();
    await page.waitForTimeout(300);
    rows.push("map-fil " + width + " " + (await page.evaluate(() => "header=" + Math.round(document.querySelector("header.site-header").getBoundingClientRect().height))) + " " + (await probe(page)));
    await page.locator("#language-toggle").click();

    await page.goto("/index.html#report");
    await page.waitForTimeout(300);
    rows.push("report " + width + "x" + height + " " + (await probe(page)));

    await page.goto("/intro.html");
    await page.waitForTimeout(300);
    const intro = await page.evaluate(() => {
      const header = document.querySelector(".intro-header");
      return { header: Math.round(header.getBoundingClientRect().height), vp: window.innerHeight };
    });
    const slides = [];
    for (let index = 0; index < 5; index += 1) {
      await page.locator(".tour-progress-step").nth(index).click();
      await page.waitForTimeout(120);
      slides.push(await page.evaluate(() => ({
        stage: Math.round(document.querySelector(".tour-stage").getBoundingClientRect().height),
        slide: Math.round(document.querySelector(".tour-slide.is-active").getBoundingClientRect().height)
      })));
    }
    rows.push("intro " + width + "x" + height + " header=" + intro.header + " slides=" + slides.map(s_ => s_.stage + "/" + s_.slide).join(",") + " " + (await probe(page)));
  }

  throw new Error("PHONE-AUDIT2 " + JSON.stringify(rows));
});
