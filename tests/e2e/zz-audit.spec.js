// Temporary measurement pass across the public views. Removed once folded in.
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

const views = ["report", "stats", "advisories", "privacy", "accessibility"];

for (const width of [390, 1280]) {
  for (const view of views) {
    test("view " + view + " " + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/index.html#" + view);
      await page.waitForTimeout(900);
      const findings = await page.evaluate(() => {
        const visible = element => {
          const style = getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
          if (element.closest("[hidden]")) return false;
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        };
        const label = element => (element.id ? "#" + element.id : element.tagName.toLowerCase() + (element.className ? "." + String(element.className).split(" ")[0] : ""));
        const out = {};
        const overflow = [];
        for (const element of document.querySelectorAll("main *, footer *")) {
          if (element.closest(".leaflet-container") || !visible(element)) continue;
          const rect = element.getBoundingClientRect();
          if (rect.right > innerWidth + 1.5 || rect.left < -1.5) overflow.push(label(element) + " " + Math.round(rect.left) + ".." + Math.round(rect.right));
        }
        out.overflow = overflow.slice(0, 5);
        const clipped = [];
        for (const element of document.querySelectorAll("main *")) {
          if (element.children.length || !element.textContent?.trim() || !visible(element)) continue;
          if (element.closest(".nav-link-text, .visually-hidden, .copy-buffer, .sr-only")) continue;
          const style = getComputedStyle(element);
          if (!["hidden", "clip"].includes(style.overflow) && style.textOverflow !== "ellipsis") continue;
          if (element.scrollWidth > element.clientWidth + 1) clipped.push(label(element) + " '" + element.textContent.trim().slice(0, 22) + "'");
        }
        out.clipped = clipped.slice(0, 5);
        const unnamed = [];
        for (const element of document.querySelectorAll("button, a[href], input, select, textarea")) {
          if (!visible(element)) continue;
          if (element.tagName === "INPUT" && ["hidden"].includes(element.type)) continue;
          const name = (element.getAttribute("aria-label") || element.getAttribute("title") || element.textContent || "").trim();
          const labelled = element.id && (document.querySelector("label[for='" + element.id + "']") || element.closest("label"));
          const describedBy = element.getAttribute("aria-labelledby");
          if (!name && !element.getAttribute("alt") && !describedBy && !labelled) unnamed.push(label(element) + " <" + element.tagName.toLowerCase() + ">" + (element.getAttribute("placeholder") || ""));
        }
        out.unnamed = unnamed.slice(0, 8);
        const ids = new Map();
        for (const element of document.querySelectorAll("[id]")) ids.set(element.id, (ids.get(element.id) ?? 0) + 1);
        out.duplicateIds = [...ids].filter(([, count]) => count > 1).map(([id]) => id);
        const dangling = [];
        for (const element of document.querySelectorAll("[aria-controls],[aria-labelledby],[aria-describedby],label[for]")) {
          for (const attribute of ["aria-controls", "aria-labelledby", "aria-describedby", "for"]) {
            const value = element.getAttribute(attribute);
            if (!value) continue;
            for (const id of value.split(/\s+/)) if (!document.getElementById(id)) dangling.push(label(element) + " " + attribute + "=" + id);
          }
        }
        out.dangling = dangling.slice(0, 6);
        out.imagesNoAlt = [...document.images].filter(image => !image.hasAttribute("alt")).map(image => image.getAttribute("src")).slice(0, 4);
        out.heading = document.querySelector("main section:not([hidden]) h2")?.textContent?.trim() ?? null;
        out.scrollWidth = document.documentElement.scrollWidth;
        return out;
      });
      const interesting = Object.fromEntries(Object.entries(findings).filter(([key, value]) =>
        Array.isArray(value) ? value.length > 0 : key === "heading"));
      if (Object.keys(interesting).some(key => Array.isArray(interesting[key]))) {
        throw new Error("VIEW " + JSON.stringify({ view, width, ...interesting }));
      }
    });
  }
}
