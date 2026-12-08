import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const geolocation = { latitude: 9.77807129, longitude: 118.76037558 };
const barangay = "San Manuel";

test.use({ geolocation, permissions: ["geolocation"] });

test.beforeEach(async ({ context }) => {
  // Keep the acceptance suite independent of public tile and weather quotas.
  await context.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await context.route("https://api.open-meteo.com/**", route => route.abort());
});

async function openReportForm(page) {
  await page.locator("nav.site-nav a[href='#report']").click();
  await expect(page.locator("#pin")).toHaveClass(/leaflet-container/);
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue(barangay);
  await page.getByRole("button", { name: "Next: Details" }).click();
  await expect(page.locator("#report-step-2")).toBeVisible();
}

async function openAdmin(page) {
  await page.locator("nav.site-nav a[href='#admin']").click();
  await page.locator("#lpw").fill("cdrrmo-demo");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.locator("#ad")).toBeVisible();
}

async function submitReport(page, showConfirmation = true) {
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await page.getByRole("button", { name: "Submit report" }).click();
  if (showConfirmation) await expect(page.locator("#report-confirmation")).toBeVisible();
}

async function tabTo(page, locator, maxTabs = 40) {
  for (let index = 0; index < maxTabs; index++) {
    if (await locator.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Keyboard could not reach the requested control.");
}

test("safety guidance and demo state are visible without presenting the prototype as a dispatch service", async ({ page }) => {
  await page.goto("/");
  const safety = page.locator("#safety-panel");
  await expect(safety.getByRole("heading", { name: "For immediate danger, call 911" })).toBeVisible();
  await expect(safety.getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
  await expect(safety.getByRole("link", { name: "Official PAGASA flood guidance" })).toHaveAttribute("href", /pagasa\.dost\.gov\.ph/);
  await expect(safety).toContainText("does not dispatch responders");
  await expect(page.locator("#demo")).toContainText("DEMO");
});

test("map tools can locate the resident, show barangay boundaries, and collapse the legend", async ({ page }) => {
  await page.goto("/");
  const map = page.locator("#map");
  await page.getByRole("button", { name: "My location" }).click();
  await expect.poll(async () => map.locator(".leaflet-overlay-pane svg").count()).toBeGreaterThan(0);

  const boundaries = page.getByRole("button", { name: "Barangay boundaries" });
  await boundaries.click();
  await expect(boundaries).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => map.locator(".leaflet-overlay-pane path").count()).toBeGreaterThan(60);

  const legend = page.locator("#lg");
  const toggle = page.getByRole("button", { name: "Legend" });
  await toggle.click();
  await expect(legend).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(legend).toBeVisible();
  expect(await page.locator(".map-shell").evaluate(element => getComputedStyle(element, "::after").content)).toContain("DEMO DATA");
});

test("a demo report stays pending until admin verification and appears on the map", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const note = 'Playwright report with <strong>literal markup</strong>';

  await page.goto("/");
  await expect(page.locator("#demo")).toBeVisible();
  await page.locator("#per").selectOption("all");
  await expect(page.locator("#toast-message")).toHaveText("Map filters applied.");
  await expect(page.locator("#k1")).toHaveText(/[1-9]\d*/);
  const initial = Number(await page.locator("#k1").innerText());

  await openReportForm(page);
  await page.locator("#fd input[value='waist']").check();
  await page.locator("#fn").fill(note);
  await submitReport(page);
  await page.locator("#report-back-map").click();
  await expect(page.locator("#v-map")).toBeVisible();
  await expect(page.locator("#k1")).toHaveText(String(initial));

  await openAdmin(page);
  const pending = page.locator("#tb tr").filter({ hasText: barangay }).filter({ hasText: "pending" }).first();
  await expect(pending).toBeVisible();
  await pending.getByRole("button").first().click();
  await expect(page.locator("#dt")).toContainText(note);
  await page.locator("#dt").getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.locator("#toast")).toContainText(/verified/i);
  await expect(page.locator("#a4")).toHaveText("n/a");

  await page.locator("nav.site-nav a[href='#map']").click();
  await expect(page.locator("#k1")).toHaveText(String(initial + 1));
  await page.locator("#map-list-heading").click();
  await page.locator("#map-list").getByRole("button", { name: /^San Manuel · Waist · / }).first().click();
  await expect(page.locator("#map .leaflet-popup-content")).toContainText(note);
  await expect(page.locator(".leaflet-marker-icon.flood-pin.is-selected")).toHaveCount(1);
  await expect(page.locator("#map .leaflet-popup-content p strong")).toHaveCount(0);
  await expect(page.locator('#map [aria-label="Flood report in San Manuel"]').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("an administrator publishes, edits and deletes a demo advisory", async ({ page }) => {
  await page.goto("/");
  await openAdmin(page);
  const title = "High water advisory";
  const changed = "Updated message for residents";
  const tomorrowManila = new Date(Date.now() + 32 * 3_600_000).toISOString().slice(0, 16);
  await page.locator("#at").fill(title);
  await page.locator("#ab").fill("Avoid flooded roads while water levels are high.");
  await page.locator("#as").selectOption("warning");
  await page.locator("#ae").fill(tomorrowManila);
  await page.getByRole("button", { name: "Publish advisory" }).click();
  await expect(page.locator("#admin-notices").getByRole("heading", { name: title })).toBeVisible();

  await page.locator("nav.site-nav a[href='#advisories']").click();
  await expect(page.locator("#notices").getByRole("heading", { name: title })).toBeVisible();
  await page.locator("nav.site-nav a[href='#admin']").click();
  await page.locator("#admin-notices").getByRole("button", { name: "Edit" }).click();
  await page.locator("#ab").fill(changed);
  await page.getByRole("button", { name: "Save advisory" }).click();
  await expect(page.locator("#admin-notices")).toContainText(changed);
  await page.locator("nav.site-nav a[href='#advisories']").click();
  await expect(page.locator("#notices")).toContainText(changed);

  await page.locator("nav.site-nav a[href='#admin']").click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#admin-notices").getByRole("button", { name: "Delete" }).click();
  await page.locator("nav.site-nav a[href='#advisories']").click();
  await expect(page.locator("#notices")).toContainText("No active advisories");
});

test("report details require a barangay from the sourced city boundary list", async ({ page }) => {
  await page.goto("/");
  await openReportForm(page);
  await page.waitForFunction(() => document.querySelectorAll("#bl option").length >= 66);
  await page.locator("#fb").fill("San ManueI");
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#barangay-error")).toBeVisible();
  await expect(page.locator("#barangay-error")).toContainText("Choose a barangay from the city boundary list");
  await expect(page.locator("#report-step-2")).toBeVisible();
  await page.locator("#fb").fill("san manuel");
  await page.locator("#fd input[value='ankle']").check();
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await expect(page.locator("#summary-barangay")).toHaveText("San Manuel");
});

test("offline app reload keeps the draft and reconnecting sends it once", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("#demo")).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await openReportForm(page);
  await context.setOffline(true);
  await expect(page.locator("#queue-connection")).toContainText("Offline");
  await page.locator("#fd input[value='chest']").check();
  await page.locator("#fn").fill("Queued during the browser offline test");
  await submitReport(page, false);
  await expect(page.locator("#queue-count")).toHaveText("(1)");

  await page.reload();
  await expect(page.locator("#demo")).toBeVisible();
  await expect(page.locator("#queue-count")).toHaveText("(1)");
  await context.setOffline(false);
  await expect(page.locator("#queue-count")).toHaveText("");
  await expect(page.locator("#toast")).toContainText("Report sent");

  await openAdmin(page);
  const queued = page.locator("#tb tr").filter({ hasText: barangay })
    .filter({ hasText: "Chest or higher" }).filter({ hasText: "pending" });
  await expect(queued).toHaveCount(1);
  await queued.getByRole("button", { name: barangay }).click();
  await expect(page.locator("#dt")).toContainText("Queued during the browser offline test");
});

test("admin bulk rejection preserves review details and exports only filtered rows", async ({ page }) => {
  const reason = "Test inspection confirmed the roads were clear.";
  await page.goto("/");
  await openAdmin(page);
  await page.locator("#filter-status").selectOption("pending");
  await page.getByRole("button", { name: "Apply filters" }).click();
  const pending = page.locator("#tb tr").filter({ hasText: "pending" });
  await expect(pending.first()).toBeVisible();
  const filtered = await pending.count();
  expect(filtered).toBeGreaterThan(1);
  await expect(page.locator("#queue-summary")).toContainText(/pending reports? on this page; oldest is/);
  await page.locator("#all-reports").check();
  await page.getByRole("button", { name: "Reject selected" }).click();
  await expect(page.locator("#bulk-confirm-copy")).toContainText(String(filtered));
  await page.getByRole("button", { name: "Continue to rejection" }).click();
  await expect(page.locator("#reject-count")).toContainText(String(filtered));
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.locator("#reject-reason")).toHaveValue("Duplicate");
  await page.locator("#reject-reason").fill(reason);
  await page.getByRole("button", { name: "Confirm rejection" }).click();
  await expect(page.locator("#tb")).toContainText("No reports match these filters");

  await page.locator("#filter-status").selectOption("rejected");
  await page.getByRole("button", { name: "Apply filters" }).click();
  const rejected = page.locator("#tb tr").filter({ hasText: "rejected" });
  await expect(rejected).toHaveCount(filtered);
  await rejected.first().getByRole("button").click();
  await expect(page.locator("#dt")).toContainText("Demo admin");
  await expect(page.locator("#dt")).toContainText(reason);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export filtered CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("flood-reports.csv");
  const csv = await readFile(await file.path(), "utf8");
  expect(csv.trim().split(/\r?\n/)).toHaveLength(filtered + 1);
  expect(csv).toContain('"reviewed_by","reject_reason"');
  expect(csv).toContain(reason);
  expect(csv).not.toMatch(/","(?:pending|verified)","/);
});

test("bulk verification requires confirmation and Escape returns focus", async ({ page }) => {
  await page.goto("/");
  await openAdmin(page);
  await page.locator("#filter-status").selectOption("pending");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator("#tb tr").filter({ hasText: "pending" }).first()).toBeVisible();
  await page.locator("#all-reports").check();
  const trigger = page.getByRole("button", { name: "Verify selected" });
  const selected = await page.locator("#tb tr").filter({ hasText: "pending" }).count();
  await trigger.click();
  await expect(page.locator("#bulk-confirm-copy")).toContainText(String(selected));
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator("#bulk-confirm-dialog")).toBeHidden();
  await trigger.click();
  await page.getByRole("button", { name: "Confirm verification" }).click();
  await expect(page.locator("#toast")).toContainText("verified");
  await expect(page.locator("#tb")).toContainText("No reports match these filters");
});

test("admin review controls stay usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openAdmin(page);
  await expect(page.locator(".table-hint")).toBeVisible();
  await expect(page.getByRole("region", { name: "Flood reports table" })).toHaveAttribute("tabindex", "0");
  await expect(page.locator("#filter-form")).toHaveCSS("position", "sticky");
});

test("admin photo preview opens larger and returns keyboard focus", async ({ page }) => {
  await page.goto("/");
  await openAdmin(page);
  await page.evaluate(async () => {
    const { API } = await import("/js/api.js");
    window.__testPhotoUrl = URL.createObjectURL(new Blob([
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#287e89"/></svg>'
    ], { type: "image/svg+xml" }));
    API.photo = async () => window.__testPhotoUrl;
  });
  await page.locator("#tb tr").filter({ hasText: "pending" }).first().getByRole("button").click();
  const preview = page.getByRole("button", { name: "Open larger flood photo preview" });
  await expect(preview).toBeVisible();
  await preview.click();
  await expect(page.locator("#photo-dialog")).toBeVisible();
  await expect(page.locator("#photo-large")).toHaveAttribute("src", /^blob:/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#photo-dialog")).toBeHidden();
  await expect(preview).toBeFocused();
});

test("mobile map report sheet has three keyboard-operable snap heights", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const sheet = page.locator("#map-report-sheet");
  const list = page.locator("#map-reports");
  await expect(page.locator("#sheet-peek")).toBeHidden();
  await page.locator("#map").scrollIntoViewIfNeeded();
  await expect(page.locator("body")).toHaveClass(/map-sheet-active/);
  await expect(page.locator("#sheet-peek")).toBeVisible();
  await expect(sheet).toHaveAttribute("data-snap", "peek");
  await expect(list).not.toHaveAttribute("open", "");
  const peekHeight = (await sheet.boundingBox()).height;
  expect(peekHeight).toBeGreaterThan(100);
  const half = page.getByRole("button", { name: "Show half-height report list" });
  await half.focus();
  await page.keyboard.press("Enter");
  await expect(sheet).toHaveAttribute("data-snap", "half");
  await expect(list).toHaveAttribute("open", "");
  const halfHeight = (await sheet.boundingBox()).height;
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  await expect.poll(async () => (await sheet.boundingBox()).height).toBeGreaterThan(viewportHeight * .45);
  await page.getByRole("button", { name: "Show full-height report list" }).click();
  await expect(sheet).toHaveAttribute("data-snap", "full");
  await expect.poll(async () => (await sheet.boundingBox()).height).toBeGreaterThan(halfHeight);
  await page.getByRole("button", { name: "Show a peek of the report list" }).click();
  await expect(sheet).toHaveAttribute("data-snap", "peek");
  await expect(list).not.toHaveAttribute("open", "");
  await page.locator("#map-list-heading").click();
  await expect(sheet).toHaveAttribute("data-snap", "half");
});

test("mobile report action bar appears only outside Map and Report and clears the footer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#stats");
  const reportBar = page.locator("#mobile-report-bar");
  await expect(reportBar).toBeVisible();
  await page.locator("#last-updated").scrollIntoViewIfNeeded();
  const footer = await page.locator("#last-updated").boundingBox();
  const bar = await reportBar.boundingBox();
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y);
  await page.goto("/#map");
  await expect(reportBar).toBeHidden();
  await page.goto("/#report");
  await expect(reportBar).toBeHidden();
});

test("touch controls in the main views are at least 44 by 44 at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const views = ["map", "report", "stats", "advisories", "admin"];
  const failures = [];
  for (const view of views) {
    if (view !== "map") await page.locator("nav.site-nav a[href='#" + view + "']").click();
    await expect(page.locator("#v-" + view)).toBeVisible();
    if (view === "admin") {
      await page.locator("#lpw").fill("cdrrmo-demo");
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await expect(page.locator("#ad")).toBeVisible();
    }
    await page.evaluate(() => document.fonts.ready);
    const tooSmall = await page.evaluate(() => {
      const selectors = "a[href], button, input:not([type=hidden]), select, textarea, summary, .leaflet-marker-icon.leaflet-interactive";
      return [...document.querySelectorAll(selectors)].flatMap(element => {
        if (!element.getClientRects().length) return [];
        const rect = element.getBoundingClientRect();
        return rect.width < 44 || rect.height < 44
          ? [{ name: element.getAttribute("aria-label") || element.textContent.trim().slice(0, 36) || element.tagName, width: Math.round(rect.width), height: Math.round(rect.height) }]
          : [];
      });
    });
    failures.push(...tooSmall.map(target => ({ view, ...target })));
  }
  expect(failures).toEqual([]);
});

test("main views have no horizontal overflow at required widths and color schemes", async ({ page }) => {
  test.setTimeout(60000);
  const widths = [320, 390, 768, 1280];
  const themes = ["light", "dark"];
  const views = ["map", "report", "stats", "advisories", "admin"];
  const overflows = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of themes) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/");
      for (const view of views) {
        if (view !== "map") await page.locator("nav.site-nav a[href='#" + view + "']").click();
        await expect(page.locator("#v-" + view)).toBeVisible();
        if (view === "admin") {
          await page.locator("#lpw").fill("cdrrmo-demo");
          await page.getByRole("button", { name: "Log in", exact: true }).click();
          await expect(page.locator("#ad")).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        const actual = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth
        }));
        if (actual.document > actual.viewport) overflows.push({ width, theme, view, ...actual });
      }
    }
  }
  expect(overflows).toEqual([]);
});

test("a new demo report updates the admin badge in a second browser tab", async ({ page, context }) => {
  await page.goto("/");
  await openAdmin(page);
  await expect(page.locator("#filter-status")).toBeFocused();
  const resident = await context.newPage();
  await resident.goto("/");
  await openReportForm(resident);
  await resident.locator("#fd input[value='knee']").check();
  await resident.locator("#fn").fill("Submitted from the resident tab");
  await submitReport(resident);
  await expect(resident.locator("#toast")).toContainText("Report sent");
  await expect(page.locator("#admin-badge")).toHaveText("1");
  await page.getByRole("button", { name: "1 new report", exact: true }).click();
  await expect(page.locator("#admin-badge")).toBeHidden();
  await page.locator("#tb tr").filter({ hasText: barangay }).first().getByRole("button").click();
  await expect(page.locator("#dt")).toContainText("Submitted from the resident tab");
});

test("mobile dark mode has a keyboard skip link, visible focus and readable primary action", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("#demo")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  const contrast = await page.getByRole("link", { name: "Report a flood", exact: true }).evaluate(link => {
    function luminance(rgb) {
      return rgb.match(/\d+/g).slice(0, 3).reduce((sum, channel, index) => {
        const component = Number(channel) / 255;
        const linear = component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
        return sum + [0.2126, 0.7152, 0.0722][index] * linear;
      }, 0);
    }
    const { color, backgroundColor } = getComputedStyle(link);
    const levels = [luminance(color), luminance(backgroundColor)].sort((a, b) => b - a);
    return (levels[0] + 0.05) / (levels[1] + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
});

test("local preview serves the strict CSP header and required PWA assets", async ({ request }) => {
  const page = await request.get("/");
  expect(page.ok()).toBeTruthy();
  const csp = page.headers()["content-security-policy"];
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
  expect((await request.get("/css/tokens.css")).ok()).toBeTruthy();
  const font = await request.get("/css/fonts/PublicSans-Variable.woff2");
  expect(font.ok()).toBeTruthy();
  expect(font.headers()["content-type"]).toBe("font/woff2");
  expect((await request.get("/.git/config")).status()).toBe(404);
  expect((await request.get("/.env.example")).status()).toBe(404);
  const missing = await request.get("/not-a-real-page");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("That page could not be found.");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  const icons = await Promise.all(manifest.icons.map(icon => request.get(icon.src)));
  expect(icons.every(icon => icon.ok() && icon.headers()["content-type"] === "image/png")).toBeTruthy();
});

test("prototype identity hides the hotline, seal and unconfigured contacts", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#portal-status")).toHaveText("Capstone prototype. Not an official CDRRMO channel.");
  await expect(page.locator("#site-seal")).toBeHidden();
  await expect(page.locator("#emergency-bar")).toBeHidden();
  await expect(page.locator("#footer-contact-empty")).toBeVisible();
  await expect(page.locator("#footer-contact")).toBeHidden();
});

test("official identity renders only with explicit test configuration", async ({ page }) => {
  await page.route("**/js/config.js", async route => {
    const response = await route.fetch();
    const source = await response.text();
    const configured = source
      .replace("OFFICIAL_PORTAL: false", "OFFICIAL_PORTAL: true")
      .replace('EMERGENCY_HOTLINE: ""', 'EMERGENCY_HOTLINE: "0000000000"')
      .replace('CDRRMO_CONTACT: { phone: "", email: "", website: "" }',
        'CDRRMO_CONTACT: { phone: "0000000000", email: "test@example.invalid", website: "https://example.invalid" }')
      .replace('SEAL_URL: ""', 'SEAL_URL: "./icons/icon-192.png"')
      .replace('ORG_NAME: ""', 'ORG_NAME: "Test Office"');
    await route.fulfill({ response, body: configured });
  });
  await page.goto("/");
  await expect(page.locator("#portal-status")).toHaveText("Official reporting portal");
  await expect(page.locator("#organization-name")).toHaveText("Test Office");
  await expect(page.locator("#site-seal")).toBeVisible();
  await expect(page.locator("#site-seal")).toHaveAttribute("alt", "Seal of the City Government of Puerto Princesa");
  await expect(page.locator("#emergency-bar")).toBeVisible();
  await expect(page.locator("#emergency-bar a")).toHaveAttribute("href", "tel:0000000000");
  await expect(page.locator("#footer-contact a")).toHaveCount(3);
});

test("the map screen orders its advisory, rainfall, filters, map and KPIs", async ({ page }) => {
  await page.goto("/#admin");
  await openAdmin(page);
  await page.locator("#at").fill("Map order test advisory");
  await page.locator("#ab").fill("This test notice confirms the map screen order.");
  await page.locator("#ae").fill(new Date(Date.now() + 48 * 3_600_000).toISOString().slice(0, 16));
  await page.getByRole("button", { name: "Publish advisory" }).click();
  await page.locator("nav.site-nav a[href='#map']").click();
  await expect(page.locator("#home-advisory")).toBeVisible();
  const order = await page.locator("#v-map").evaluate(section => {
    const visible = [...section.children].filter(child => !child.hidden);
    return ["#home-advisory", "#home-rainfall", ".map-filters", ".map-shell", "#map-kpis"]
      .map(selector => visible.indexOf(section.querySelector(selector)));
  });
  expect(order.every((position, index) => index === 0 || order[index - 1] < position)).toBeTruthy();
  const skip = page.getByRole("link", { name: "Skip map, jump to report list" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#map-list-heading")).toBeFocused();
});

test("statistics charts expose values, names, axes and data-based takeaways", async ({ page }) => {
  await page.goto("/#stats");
  await expect(page.locator("#stats-grid")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".chart-axis")).toHaveCount(3);
  for (const selector of ["#sb", "#sm", "#sd"]) {
    const chart = page.locator(selector);
    await expect(chart.locator(".br").first()).toHaveAttribute("aria-label", /\d+ reports?/);
    await expect(chart.locator(".br b").first()).toHaveText(/\d+/);
  }
  for (const selector of ["#sb-takeaway", "#sm-takeaway", "#sd-takeaway"]) {
    await expect(page.locator(selector)).not.toBeEmpty();
  }
  await expect(page.locator("#sd .br[data-depth] .chart-fill")).toHaveCount(4);
});

test("statistics print action uses the browser print dialog and print layout keeps date and update line", async ({ page }) => {
  await page.goto("/#stats");
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => window.__printCalls++; });
  await page.getByRole("button", { name: "Print this page" }).click();
  expect(await page.evaluate(() => window.__printCalls)).toBe(1);
  await expect(page.locator("#print-date")).toContainText("Printed");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("nav.site-nav")).toHaveCSS("display", "none");
  await expect(page.locator("#mobile-report-bar")).toHaveCSS("display", "none");
  await expect(page.locator("#print-stats")).toHaveCSS("display", "none");
  await expect(page.locator("#print-date")).toHaveCSS("display", "block");
  await expect(page.locator("#last-updated")).toBeVisible();
  await expect(page.locator("#stats-grid > section").first()).toHaveCSS("break-inside", "avoid");
});

test("toast messages are dismissible, return focus, and expire after five seconds", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.clock.install();
  const focusTarget = page.locator("#per");
  await focusTarget.focus();
  await page.evaluate(async () => {
    const { toast } = await import("/js/dom.js");
    toast("Filter applied.");
  });
  await expect(page.locator("#toast-message")).toHaveText("Filter applied.");
  const dismiss = page.locator("#toast-dismiss");
  expect((await dismiss.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await dismiss.focus();
  await expect(dismiss).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await expect(focusTarget).toBeFocused();
  await page.evaluate(async () => {
    const { toast } = await import("/js/dom.js");
    toast("Copied.");
  });
  await expect(page.locator("#toast")).toHaveClass(/visible/);
  await page.clock.fastForward(5000);
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
});

test("motion stays short and reduced-motion or hidden-tab states stop shimmer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#stats");
  const normal = await page.evaluate(() => ({
    tab: getComputedStyle(document.querySelector("#v-stats")).animationDuration,
    button: getComputedStyle(document.querySelector("#print-stats")).transitionDuration.split(",")[0]
  }));
  expect(normal.tab).toBe("0.15s");
  expect(normal.button).toBe("0.12s");
  const skeleton = page.locator("#sv");
  await skeleton.evaluate(element => element.classList.add("skeleton"));
  const paused = await skeleton.evaluate(element => {
    document.documentElement.classList.add("motion-paused");
    return getComputedStyle(element).animationPlayState;
  });
  expect(paused).toBe("paused");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const reduced = await page.evaluate(() => ({
    tab: getComputedStyle(document.querySelector("#v-stats")).animationName,
    shimmer: getComputedStyle(document.querySelector("#sv")).animationName
  }));
  expect(reduced).toEqual({ tab: "none", shimmer: "none" });
});

test("zero results show the requested clear-filters action", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ppfm", "[]");
    localStorage.setItem("ppfm-seeded", "1");
  });
  await page.goto("/");
  await page.locator("#per").selectOption("all");
  await page.locator("#map-list-heading").click();
  await expect(page.locator("#map-list-empty")).toHaveText("No verified flood reports match these filters.");
  await expect(page.locator("#clear-map-filters")).toBeVisible();
  await page.locator("#clear-map-filters").click();
  await expect(page.locator("#toast-message")).toHaveText("Map filters cleared.");
  await expect(page.locator("#per")).toHaveValue("all");
});

test("demo map layout shift stays below 0.1", async ({ page }) => {
  await page.addInitScript(() => {
    window.__layoutShift = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__layoutShift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const cls = await page.evaluate(() => window.__layoutShift);
  console.log("Demo map CLS: " + cls.toFixed(4));
  expect(cls).toBeLessThan(0.1);
});

test("the three-step report flow is operable with the keyboard", async ({ page }) => {
  await page.goto("/#report");
  const gps = page.locator("#gps");
  const nextLocation = page.locator("#next-location");
  await tabTo(page, gps);
  await page.keyboard.press("Enter");
  await expect(page.locator("#fb")).toHaveValue(barangay);

  await tabTo(page, nextLocation);
  await page.keyboard.press("Enter");
  await expect(page.locator("#report-details-title")).toBeFocused();

  const depth = page.locator("#fd input[value='ankle']");
  await tabTo(page, depth);
  await page.keyboard.press("Space");
  const note = page.locator("#fn");
  await tabTo(page, note);
  await page.keyboard.insertText("Keyboard-only report");
  const firstReview = page.locator("#next-review");
  await tabTo(page, firstReview);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#report-location-title")).toBeFocused();
  await expect(page.locator("#fb")).toHaveValue(barangay);
  await expect(depth).toBeChecked();
  await expect(note).toHaveValue("Keyboard-only report");
  await tabTo(page, nextLocation);
  await page.keyboard.press("Enter");
  await expect(page.locator("#report-details-title")).toBeFocused();
  const review = page.locator("#next-review");
  await tabTo(page, review);
  await page.keyboard.press("Enter");
  await expect(page.locator("#report-review-title")).toBeFocused();
  await expect(page.locator("#summary-note")).toHaveText("Keyboard-only report");

  const send = page.locator("#send-report");
  await tabTo(page, send);
  await page.keyboard.press("Enter");
  await expect(page.locator("#report-confirmation")).toBeVisible();
  await expect(page.locator("#report-reference")).toContainText(/[A-F0-9]{8}/);
  await page.locator("#copy-report-reference").click();
  await expect(page.locator("#toast")).toContainText("Reference ID copied.");
  await page.locator("#report-another").click();
  await expect(page.locator("#report-step-1")).toBeVisible();
  await expect(page.locator("#report-confirmation")).toBeHidden();
});

test("out-of-area coordinates are explained beside the location map", async ({ page }) => {
  await page.goto("/#report");
  await page.locator("#manual-coordinates summary").click();
  await page.locator("#lat").fill("11");
  await page.locator("#lng").fill("120");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await expect(page.locator("#pin-status")).toContainText("Choose a location inside the Puerto Princesa reporting area.");
  await expect(page.locator("#pin")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#lat")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#lng")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
});

test("report errors are associated with location and depth controls", async ({ page }) => {
  await page.goto("/");
  await openReportForm(page);
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#depth-error")).toContainText("Choose a water depth");
  await expect(page.locator("#fd")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#fd")).toHaveAttribute("aria-describedby", "depth-help depth-error");
  await page.locator("#fd input[value='ankle']").check();
  await expect(page.locator("#depth-error")).toBeHidden();
  await expect(page.locator("#fd")).not.toHaveAttribute("aria-invalid", "true");
});
