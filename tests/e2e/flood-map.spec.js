import { expect, test } from "@playwright/test";
import { mockSharedPublicApi } from "./live-api.js";

const geolocation = { latitude: 9.77807129, longitude: 118.76037558 };

function jpegHeader(width, height) {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08,
    height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
    0xff, 0xd9
  ]);
}

function tinyPng() {
  return Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9J8l8AAAAASUVORK5CYII=", "base64");
}

test.use({ geolocation, permissions: ["geolocation"] });

test.beforeEach(async ({ page }) => {
  await mockSharedPublicApi(page);
  // Keep browser checks independent of public tile and weather-provider quotas.
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
  }));
  await page.route("https://api.open-meteo.com/**", route => route.abort());
  // This suite never submits a real Turnstile token. Keep the unavailable-widget
  // branch deterministic rather than contacting the production challenge service.
  await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.abort());
});

test("the public map starts from the shared service, not fictional browser records", async ({ page }) => {
  await page.goto("/index.html#map");
  await expect(page.locator("#service-notice")).toContainText("live CDRRMO service");
  await expect(page.locator("#practice-notice")).toHaveCount(0);
  await expect(page.locator("#k1")).toHaveText("0");
  await expect(page.locator("#map-list-empty")).toHaveText("No verified flood reports in this map area yet.");
  await expect(page.locator("#clear-map-filters")).toBeHidden();
  await expect(page.locator("#portal-status")).toContainText("Community flood reporting system");
  await expect(page.locator("#map .flood-pin")).toHaveCount(0);
});

test("an already-open map tab leaves when the published mode changes to maintenance", async ({ page }) => {
  let mode = "deployed";
  await page.route("**/runtime-mode.json*", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ mode })
  }));

  await page.goto("/index.html#map");
  await expect(page.locator("#v-map")).toBeVisible();

  mode = "maintenance";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page).toHaveURL(/\/maintenance\.html\?return=map$/);
  await expect(page.locator("#maintenance-title")).toHaveText("PPFM is under maintenance.");
});

test("an already-open maintenance page returns to its approved deployed route", async ({ page }) => {
  let mode = "maintenance";
  await page.route("**/runtime-mode.json*", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ mode })
  }));

  await page.goto("/maintenance.html?return=intro");
  await expect(page.locator("#maintenance-title")).toBeVisible();

  mode = "deployed";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page).toHaveURL(/\/intro\.html$/);
  await expect(page.getByRole("heading", { name: "Share flood observations safely." })).toBeVisible();
});

test("the legacy intro map hash opens the live public map instead of an illustration", async ({ page }) => {
  await page.goto("/intro.html#map");

  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator("#v-map")).toBeVisible();
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#service-notice")).toContainText("live CDRRMO service");
});

test("wide map filters stay available if their native disclosure receives a keyboard toggle", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/index.html#map");

  const panel = page.locator("#map-filter-panel");
  const summary = panel.locator("summary");
  await expect(panel).toHaveAttribute("open", "");
  expect(await summary.evaluate(element => element.tabIndex)).toBe(-1);
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toHaveAttribute("open", "");
  await expect(page.locator("#per")).toBeVisible();
});

test("map workspace utilities keep 44 pixel targets above the compact breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/index.html#map");

  const targets = page.locator(".map-tools button, .map-filters select, .map-action");
  const heights = await targets.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
  expect(heights).toHaveLength(7);
  expect(heights.every(height => height >= 44)).toBe(true);
});

test("desktop filter controls fill the side card instead of inheriting the floating-bar width cap", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/index.html#map");

  const panel = await page.locator("#map-filter-panel").boundingBox();
  const filters = await page.locator("#map-filter-panel .map-filters").boundingBox();
  expect(panel).not.toBeNull();
  expect(filters).not.toBeNull();
  expect(Math.abs(filters.x - panel.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(filters.x + filters.width - (panel.x + panel.width))).toBeLessThanOrEqual(2);
});

test("a late map-location result cannot recenter a map the resident already moved", async ({ page }) => {
  await page.goto("/index.html#map");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          window.resolveDeferredMapLocation = success;
        }
      }
    });
  });

  const location = page.locator("#map-locate");
  await location.click();
  await expect(location).toBeDisabled();
  await page.locator("#map").scrollIntoViewIfNeeded();
  const box = await page.locator("#map").boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 35, { steps: 3 });
  await page.mouse.up();
  await expect(location).toBeEnabled();

  await page.evaluate(() => window.resolveDeferredMapLocation({
    coords: { latitude: 9.9, longitude: 118.9, accuracy: 15 }
  }));
  await expect(page.locator("#toast")).not.toContainText("Map centered on your device location.");
});

test("a pending map-location request is cancelled when the resident leaves and returns", async ({ page }) => {
  await page.goto("/index.html#map");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          window.resolvePriorMapLocation = success;
        }
      }
    });
  });

  const location = page.locator("#map-locate");
  await location.click();
  await expect(location).toBeDisabled();
  await page.locator(".site-nav a.p[href='#report']").click();
  await expect(page.locator("#v-report")).toBeVisible();
  await page.evaluate(() => { location.hash = "#map"; });
  await expect(page.locator("#v-map")).toBeVisible();
  await expect(location).toBeEnabled();

  await page.evaluate(() => window.resolvePriorMapLocation({
    coords: { latitude: 9.9, longitude: 118.9, accuracy: 15 }
  }));
  await expect(page.locator("#toast")).not.toContainText("Map centered on your device location.");
});

test("phone map keeps icon controls labelled and discloses filters only when needed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/index.html#map");

  const filterPanel = page.locator("#map-filter-panel");
  const filterSummary = filterPanel.locator("summary");
  await expect(filterPanel).not.toHaveAttribute("open", "");
  await expect(filterSummary).toHaveAccessibleName("Filters");
  const filterSummaryBox = await filterSummary.boundingBox();
  const filterIconBox = await filterSummary.locator("svg").boundingBox();
  expect(filterSummaryBox.height).toBeGreaterThanOrEqual(44);
  expect(filterSummaryBox.height).toBeLessThanOrEqual(60);
  expect(filterIconBox.width).toBeGreaterThanOrEqual(16);
  expect(filterIconBox.width).toBeLessThanOrEqual(24);
  await expect(page.locator("#map-locate")).toHaveAccessibleName("My location");
  await expect(page.locator("#map-boundaries")).toHaveAccessibleName("Barangay boundaries");
  await expect(page.locator("#legend-toggle")).toHaveAccessibleName("Map legend");
  await expect(page.getByRole("link", { name: "Report a flood" })).toBeVisible();
  await expect(page.locator("#map-filter-count")).toBeHidden();
  await expect(filterPanel).not.toHaveClass(/has-active-filters/);
  expect(await page.locator(".map-tools button span").evaluateAll(spans =>
    spans.every(span => getComputedStyle(span).display === "none"))).toBe(true);
  await expect(page.locator(".map-action span")).toBeHidden();

  const locationBox = await page.locator("#map-locate").boundingBox();
  expect(locationBox.width).toBeGreaterThanOrEqual(44);
  expect(locationBox.width).toBeLessThanOrEqual(56);
  expect(locationBox.height).toBeGreaterThanOrEqual(44);

  const [mapBox, reportBox] = await Promise.all([
    page.locator("#map").boundingBox(),
    page.getByRole("link", { name: "Report a flood" }).boundingBox()
  ]);
  expect(reportBox.width).toBeLessThan(mapBox.width / 2);
  expect(reportBox.height).toBeLessThanOrEqual(56);
  expect(reportBox.x).toBeGreaterThanOrEqual(mapBox.x);
  expect(reportBox.x + reportBox.width).toBeGreaterThanOrEqual(mapBox.x + mapBox.width - 70);
  expect(reportBox.y).toBeLessThanOrEqual(mapBox.y + 80);
  expect(reportBox.y + reportBox.height).toBeLessThanOrEqual(mapBox.y + mapBox.height);

  await filterSummary.click();
  await expect(filterPanel).toHaveAttribute("open", "");
  await expect(page.locator("#per")).toBeVisible();
  await page.locator("#per").selectOption("week");
  await page.locator("#dep").selectOption("waist");
  await expect(page.locator("#map-filter-count")).toHaveText("2");
  await expect(filterPanel).toHaveClass(/has-active-filters/);
  await page.locator("#dep").selectOption("");
  await expect(page.locator("#map-filter-count")).toHaveText("1");
  // "All time" is a deliberate change from the shipped 30-day default, so it stays counted.
  await page.locator("#per").selectOption("all");
  await expect(page.locator("#map-filter-count")).toHaveText("1");
  await page.locator("#per").selectOption("month");
  await expect(page.locator("#map-filter-count")).toBeHidden();
  await expect(filterPanel).not.toHaveClass(/has-active-filters/);
});

test("phone header keeps the three PPFM actions together through the full compact breakpoint", async ({ page }) => {
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/index.html#map");
    await page.evaluate(() => document.fonts.ready);

    const actions = [
      page.getByRole("link", { name: "How it works", exact: true }),
      page.getByRole("button", { name: "Filipino", exact: true }),
      page.getByRole("link", { name: "Report flood", exact: true })
    ];
    const [navBox, ...boxes] = await Promise.all([
      page.locator(".site-nav .nav-actions").boundingBox(),
      ...actions.map(action => action.boundingBox())
    ]);
    expect(boxes.every(box => box.height >= 40)).toBe(true);
    expect(boxes.every(box => box.x >= navBox.x && box.x + box.width <= navBox.x + navBox.width + 1)).toBe(true);
    expect(Math.max(...boxes.map(box => box.y)) - Math.min(...boxes.map(box => box.y))).toBeLessThanOrEqual(1);
    const civicStrip = await page.locator(".site-civic-strip").boundingBox();
    expect(civicStrip.height).toBeLessThanOrEqual(48);
  }
});

test("phone safety actions keep 44 pixel touch targets at every acceptance width", async ({ page }) => {
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/index.html#stats");

    const actions = page.locator("#safety-panel .safety-actions > a");
    await expect(actions).toHaveCount(2);
    const boxes = await actions.evaluateAll(elements => elements.map(element => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }));
    expect(boxes.every(box => box.width > 0 && box.height >= 43.95)).toBe(true);
  }
});

test("public and reviewer shells stay inside the viewport at every acceptance phone width", async ({ page }) => {
  const views = ["map", "report", "stats", "advisories", "admin"];
  const targetSelectors = [
    ".site-nav .public-links a",
    ".site-nav .nav-actions > *",
    ".map-action, button, summary, input, select, textarea"
  ];

  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 760 });
    for (const view of views) {
      await page.goto("/index.html#" + view);
      await expect(page.locator("#v-" + view)).toBeVisible();
      if (view === "map") await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
      if (view === "stats") await expect(page.locator("#stats-grid")).toHaveAttribute("aria-busy", "false");
      await page.evaluate(() => document.fonts.ready);

      const layout = await page.evaluate(selectors => {
        const visible = element => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return style.display !== "none" && style.visibility !== "hidden" && box.width > 0 && box.height > 0;
        };
        const edge = selector => {
          const element = document.querySelector(selector);
          if (!element || !visible(element)) return null;
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        };
        const targets = selectors.flatMap(selector => [...document.querySelectorAll(selector)])
          .filter(visible)
          .filter(element => !element.matches(".hp, .copy-buffer, .footer-note a"))
          .map(element => {
            const box = element.getBoundingClientRect();
            return { selector: element.id || element.className || element.tagName, width: box.width, height: box.height };
          });
        return {
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          viewport: window.innerWidth,
          edges: [".site-header", "#main", ".site-footer"].map(edge),
          targets
        };
      }, targetSelectors);

      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport + 1);
      expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport + 1);
      expect(layout.edges.filter(Boolean).every(box => box.left >= -1 && box.right <= layout.viewport + 1)).toBe(true);
      // Chromium can report an exact 44 CSS-pixel minimum a few thousandths short
      // after device-scale rounding; keep the assertion strict without rejecting that
      // representation of the declared 44-pixel target.
      const undersized = layout.targets.filter(target => target.width < 44 || target.height < 43.95);
      expect(undersized, "Undersized compact targets: " + JSON.stringify(undersized)).toEqual([]);
    }
  }
});

test("resizing into the compact map layout collapses filters and legend through the full phone breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 844 });
  await page.goto("/index.html#map");

  const filterPanel = page.locator("#map-filter-panel");
  await expect(filterPanel).toHaveAttribute("open", "");
  await expect(page.locator("#lg")).toBeVisible();

  await page.setViewportSize({ width: 600, height: 844 });
  await expect(filterPanel).not.toHaveAttribute("open", "");
  await expect(page.locator("#lg")).toBeHidden();
  expect(await page.locator(".map-tools button span").evaluateAll(spans =>
    spans.every(span => getComputedStyle(span).display === "none"))).toBe(true);

  const locationBox = await page.locator("#map-locate").boundingBox();
  expect(locationBox.width).toBeGreaterThanOrEqual(44);
  expect(locationBox.width).toBeLessThanOrEqual(56);
  expect(locationBox.height).toBeGreaterThanOrEqual(44);

  await filterPanel.locator("summary").click();
  await expect(filterPanel).toHaveAttribute("open", "");
  await expect(page.locator("#per")).toBeVisible();
});

test("the monthly chart names the month instead of printing a raw date", async ({ page }) => {
  // The aggregate groups by day, so the chart used to show "2026-12" as its label.
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/rest/v1/rpc/public_stats", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      by_barangay: [["San Pedro", 3]],
      by_depth: [["waist", 2]],
      by_day: [["2026-11-03", 2], ["2026-12-01", 5]]
    })
  }));

  await page.goto("/index.html#stats");
  const chart = page.locator("#sm");
  await expect(chart).toContainText("Dec 2026");
  await expect(chart).not.toContainText("2026-12");
  await expect(page.locator("#sm-takeaway")).toHaveText("Month with the most verified reports: Dec 2026 (5 reports).");

  await page.locator("#language-toggle").click();
  await expect(chart).toContainText("Dis 2026");
  await expect(chart).not.toContainText("Dec 2026");
  await expect(page.locator("#sm-takeaway")).toHaveText("Buwan na may pinakamaraming beripikadong ulat: Dis 2026 (5 ulat).");
});

test("an offline session says so instead of failing silently", async ({ page }) => {
  await page.goto("/index.html#map");
  const notice = page.locator("#offline-notice");
  await expect(notice).toBeHidden();

  await page.context().setOffline(true);
  await expect(notice).toBeVisible();
  await expect(notice).toHaveText(/cannot be submitted until you reconnect/);

  await page.context().setOffline(false);
  await expect(notice).toBeHidden();
});

test("a legend the resident closed stays closed when the viewport grows", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");

  const legend = page.locator("#lg");
  const toggle = page.locator("#legend-toggle");
  await expect(legend).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  // Close it, cross into the phone layout, and grow back out.
  await toggle.click();
  await expect(legend).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await page.setViewportSize({ width: 600, height: 900 });
  await expect(legend).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForFunction(() => matchMedia("(max-width: 760px)").matches === false);
  await expect(legend).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  // An untouched legend still comes back with the wider layout.
  await page.reload();
  await expect(legend).toBeVisible();
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(legend).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForFunction(() => matchMedia("(max-width: 760px)").matches === false);
  await expect(legend).toBeVisible();
});

test("the filter toggle closes and stays closed on the tablet layout", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 844 });
  await page.goto("/index.html#map");

  const panel = page.locator("#map-filter-panel");
  const summary = panel.locator("summary");
  const toggleIcon = panel.locator(".map-filter-toggle-icon");

  // Between the phone and two-column layouts the toggle is visible and clickable, so a
  // close press has to stick instead of being reversed by the viewport sync.
  await expect(panel).toHaveAttribute("open", "");
  await expect(toggleIcon).toBeVisible();
  await summary.click();
  await expect(panel).not.toHaveAttribute("open", "");
  await page.waitForTimeout(250);
  await expect(panel).not.toHaveAttribute("open", "");
  await expect(page.locator("#per")).toBeHidden();
  await summary.click();
  await expect(panel).toHaveAttribute("open", "");
  await expect(page.locator("#per")).toBeVisible();

  // The two-column layout keeps the filters pinned open and drops the toggle affordance.
  await summary.click();
  await expect(panel).not.toHaveAttribute("open", "");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(panel).toHaveAttribute("open", "");
  await expect(toggleIcon).toBeHidden();
  expect(await summary.evaluate(element => getComputedStyle(element).pointerEvents)).toBe("none");
});

test("status and error copy follows the selected language", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  await page.locator("#language-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fil");

  await page.locator("#dep").selectOption("waist");
  await expect(page.locator("#toast-message")).toHaveText("Inilapat ang mga filter ng mapa.");
  await page.locator("#clear-map-filters").evaluate(button => button.click());
  await expect(page.locator("#toast-message")).toHaveText("Inalis ang mga filter ng mapa.");

  // The compact phone nav label and the accessibility explanation are static markup, and
  // both were previously left in English by entries the page could never match.
  await expect(page.locator(".site-nav a[href='#stats'] .nav-link-short")).toHaveText("Istatistika");
  await expect(page.locator(".site-nav a[href='#advisories'] .nav-link-short")).toHaveText("Abiso");
  await page.locator(".site-nav a[href='#accessibility'], footer a[href='#accessibility']").first().click();
  await expect(page.locator("#v-accessibility")).toContainText("Biswal ang interactive na mapa.");
  await expect(page.locator("#v-accessibility").getByRole("link", {
    name: "Buksan ang listahan ng ulat sa pahina ng Mapa"
  })).toBeVisible();

  // A validation failure raised from script, not markup, still arrives translated.
  await page.locator(".site-nav a[href='#report']").first().click();
  await expect(page.locator("#v-report")).toBeVisible();
  await page.locator("#next-location").click();
  await expect(page.locator("#pin-status")).toHaveText("Pumili ng lokasyon sa mapa o ilagay ang latitud at longhitud.");
});

test("a fresh map visit starts at the view heading instead of the map canvas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");

  const box = async selector => {
    const value = await page.locator(selector).boundingBox();
    expect(value).toBeTruthy();
    return value;
  };

  const heading = await box("#map-title");
  const lead = await box("#v-map > .view-header .section-lead");
  const card = await box("#home-rainfall");
  const tools = await box(".map-tools");
  const canvas = await box("#map");

  // The heading, the rainfall estimate, and the tool band all start on screen.
  expect(heading.y).toBeGreaterThanOrEqual(-1);
  expect(heading.y).toBeLessThan(200);
  expect(tools.y - (lead.y + lead.height)).toBeGreaterThanOrEqual(50);
  expect(card.y).toBeGreaterThan(heading.y);
  expect(card.y + card.height).toBeLessThanOrEqual(900);
  expect(tools.y + tools.height).toBeLessThanOrEqual(900);
  // The map canvas still sits below the context that explains it.
  expect(canvas.y).toBeGreaterThan(card.y + card.height - 1);
});

test("the rainfall estimate sits at the right end of the map tool band", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");

  const card = page.locator("#home-rainfall");
  const toolbar = page.locator(".map-toolbar");
  const tools = page.locator(".map-tools");
  await expect(card).toContainText("Rainfall in the past 24 hours");

  const box = async locator => {
    const value = await locator.boundingBox();
    expect(value).toBeTruthy();
    return value;
  };

  const cardBox = await box(card);
  const toolbarBox = await box(toolbar);
  const toolsBox = await box(tools);

  const workspaceBox = await box(page.locator(".map-workspace"));
  const canvasBox = await box(page.locator(".map-canvas-column"));
  const sideBox = await box(page.locator(".map-side-column"));

  // The whole tool band owns the top row. Buttons hold the left end and the
  // rainfall card holds the right end, above the map and side information.
  expect(Math.abs(toolbarBox.x - workspaceBox.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(toolbarBox.width - workspaceBox.width)).toBeLessThanOrEqual(1);
  expect(toolsBox.x + toolsBox.width).toBeLessThanOrEqual(cardBox.x + 1);
  expect(Math.abs(cardBox.x + cardBox.width - (toolbarBox.x + toolbarBox.width))).toBeLessThanOrEqual(1);
  expect(canvasBox.y).toBeGreaterThanOrEqual(toolbarBox.y + toolbarBox.height - 1);
  expect(sideBox.y).toBeGreaterThanOrEqual(toolbarBox.y + toolbarBox.height - 1);

  // Phones stack the card under the buttons rather than squeezing it beside them.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => matchMedia("(max-width: 760px)").matches);
  const phoneCard = await box(card);
  const phoneTools = await box(tools);
  const phoneToolbar = await box(toolbar);
  expect(phoneCard.y).toBeGreaterThanOrEqual(phoneTools.y + phoneTools.height - 1);
  expect(Math.abs(phoneCard.width - phoneToolbar.width)).toBeLessThanOrEqual(1);
});

test("the empty report list only blames filters when a filter was chosen", async ({ page }) => {
  const headers = { "content-type": "application/json", "content-range": "0-0/0" };
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/reports\?/, route => route.fulfill({ status: 200, headers, body: "[]" }));
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/rpc\/prone_cells\?/, route => route.fulfill({ status: 200, headers, body: "[]" }));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  await page.locator("#map-reports summary").click();

  const empty = page.locator("#map-list-empty");
  const clear = page.locator("#clear-map-filters");
  await expect(empty).toHaveText("No verified flood reports in this map area yet.");
  await expect(clear).toBeHidden();

  await page.locator("#dep").selectOption("waist");
  await expect(empty).toHaveText("No verified flood reports match these filters.");
  await expect(clear).toBeVisible();

  await clear.click();
  await expect(empty).toHaveText("No verified flood reports in this map area yet.");
  await expect(clear).toBeHidden();
  await expect(page.locator("#dep")).toHaveValue("");
});

test("a fresh map hides the filter count and clearing filters returns to the shipped default", async ({ page }) => {
  const headers = { "content-type": "application/json", "content-range": "0-0/0" };
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/reports\?/, route => route.fulfill({ status: 200, headers, body: "[]" }));
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/rpc\/prone_cells\?/, route => route.fulfill({ status: 200, headers, body: "[]" }));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");

  const badge = page.locator("#map-filter-count");
  const panel = page.locator("#map-filter-panel");
  await expect(page.locator("#per")).toHaveValue("month");
  await expect(badge).toBeHidden();
  await expect(panel).not.toHaveClass(/has-active-filters/);

  await page.locator("#dep").selectOption("waist");
  await expect(badge).toHaveText("1");
  await expect(panel).toHaveClass(/has-active-filters/);

  // The clear control lives inside the collapsed report list.
  await page.locator("#map-reports summary").click();
  await page.locator("#clear-map-filters").click();
  await expect(page.locator("#per")).toHaveValue("month");
  await expect(page.locator("#dep")).toHaveValue("");
  await expect(badge).toBeHidden();
  await expect(panel).not.toHaveClass(/has-active-filters/);
});

test("compact map results stay in document flow instead of covering the map as a fixed sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/index.html#map");
  await page.locator("#map").scrollIntoViewIfNeeded();

  await expect.poll(() => page.locator("body").evaluate(body => body.classList.contains("map-sheet-active"))).toBe(true);
  await expect.poll(() => page.locator("#map-report-sheet").evaluate(sheet => getComputedStyle(sheet).position)).toBe("static");
  await expect(page.locator(".sheet-handle")).toBeHidden();
  await expect(page.locator(".map-sheet-controls")).toBeHidden();
  await expect(page.locator("#map-reports")).toHaveCSS("overflow", "hidden");
});

test("selecting a listed report keeps its popup open while the map recenters", async ({ page }) => {
  const report = {
    id: "00000000-0000-4000-8000-000000000002",
    barangay: "San Manuel",
    lat: 9.77807129,
    lng: 118.76037558,
    depth: "waist",
    note: "Water is near the road.",
    photo_path: null,
    status: "verified",
    created_at: new Date().toISOString(),
    reviewed_at: new Date().toISOString()
  };
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/reports\?/, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "content-range": "0-0/1" },
    body: JSON.stringify([report])
  }));

  await page.goto("/index.html#map");
  await expect(page.locator("#map-list button")).toHaveCount(1);
  await page.locator("#map-reports summary").click();
  await page.locator("#map-list button").click();
  await expect(page.locator("#map .leaflet-popup")).toBeVisible();
  await page.waitForTimeout(350);
  await expect(page.locator("#map .leaflet-popup")).toContainText("Brgy. San Manuel");
});

test("reduced-motion sessions skip marker entrance and pan animation", async ({ page }) => {
  const report = {
    id: "00000000-0000-4000-8000-000000000003",
    barangay: "San Manuel",
    lat: 9.77807129,
    lng: 118.76037558,
    depth: "ankle",
    note: null,
    photo_path: null,
    status: "verified",
    created_at: new Date().toISOString(),
    reviewed_at: new Date().toISOString()
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/reports\?/, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "content-range": "0-0/1" },
    body: JSON.stringify([report])
  }));

  await page.goto("/index.html#map");
  await expect(page.locator("#map-list button")).toHaveCount(1);

  // Entrance classes are never attached, and the marker keeps no running animation.
  await expect(page.locator("#map .leaflet-marker-icon.is-entering")).toHaveCount(0);
  const animationName = await page.locator("#map .leaflet-marker-icon.flood-pin").first()
    .evaluate(element => getComputedStyle(element, "::before").animationName);
  expect(animationName).toBe("none");

  // Selecting from the list opens the popup immediately instead of waiting for a pan.
  await page.locator("#map-reports summary").click();
  await page.locator("#map-list button").click();
  await expect(page.locator("#map .leaflet-popup")).toContainText("Brgy. San Manuel");
});

test("panning keeps the visible map summary stable while only viewport reports refresh", async ({ page }) => {
  let reportRequests = 0;
  let proneRequests = 0;
  let holdViewportRequest = false;
  let releaseViewportRequest;
  const headers = { "content-type": "application/json", "content-range": "0-0/0" };

  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/reports\?/, async route => {
    reportRequests++;
    if (holdViewportRequest) await new Promise(resolve => { releaseViewportRequest = resolve; });
    await route.fulfill({ status: 200, headers, body: "[]" });
  });
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/rpc\/prone_cells\?/, async route => {
    proneRequests++;
    await route.fulfill({ status: 200, headers, body: "[]" });
  });

  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#k1")).toHaveText("0");
  await page.waitForTimeout(250);
  const initialReportRequests = reportRequests;
  const initialProneRequests = proneRequests;
  holdViewportRequest = true;

  // The map view opens on its heading, so bring the canvas fully into view before dragging:
  // a drag that starts near the bottom edge of the screen never reaches the map.
  await page.locator("#map").scrollIntoViewIfNeeded();
  const box = await page.locator("#map").boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 35, { steps: 3 });
  await page.mouse.up();

  await expect.poll(() => reportRequests).toBeGreaterThan(initialReportRequests);
  await expect(page.locator("#map-list .skeleton")).toHaveCount(0);
  await expect(page.locator("#k1")).toHaveText("0");
  expect(proneRequests).toBe(initialProneRequests);

  releaseViewportRequest();
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  expect(proneRequests).toBe(initialProneRequests);
});

test("a replacement toast returns focus to its original control when dismissed", async ({ page }) => {
  await page.goto("/index.html#map");
  await expect(page.locator("#map-kpis")).toHaveAttribute("aria-busy", "false");
  await page.locator("#per").focus();
  await page.locator("#per").evaluate(select => select.dispatchEvent(new Event("change")));
  await expect(page.locator("#toast")).toContainText("Map filters applied.");
  await page.locator("#toast-dismiss").focus();
  await page.locator("#clear-map-filters").evaluate(button => button.click());
  await expect(page.locator("#toast")).toContainText("Map filters cleared.");

  await page.locator("#toast-dismiss").click();
  await expect(page.locator("#per")).toBeFocused();
});

test("the home advisory retires promptly when its published expiry passes", async ({ page }) => {
  const now = Date.now();
  const advisory = {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Short-lived advisory",
    body: "This notice should disappear at its configured expiry.",
    severity: "watch",
    expires_at: new Date(now + 2_000).toISOString(),
    created_at: new Date(now - 1_000).toISOString(),
    updated_at: new Date(now - 1_000).toISOString()
  };
  await page.route(/https:\/\/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/advisories\?/, route => route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "content-range": "0-0/1" },
    body: JSON.stringify([advisory])
  }));

  await page.goto("/index.html#map");
  await expect(page.locator("#home-advisory")).toBeVisible();
  await expect(page.locator("#home-advisory-title")).toHaveText("Short-lived advisory");
  await expect(page.locator("#home-advisory")).toBeHidden({ timeout: 5_000 });
});

test("a late device-location result cannot replace a newer report pin", async ({ page }) => {
  await page.goto("/#report");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          window.resolveDeferredReportLocation = success;
        }
      }
    });
  });

  await page.getByRole("button", { name: "Use my location" }).click();
  await page.locator("#manual-coordinates summary").click();
  await page.locator("#lat").fill("9.778071");
  await page.locator("#lng").fill("118.760375");
  await page.locator("#lng").dispatchEvent("change");
  await expect(page.locator("#pin-status")).not.toHaveText("");

  await page.evaluate(() => window.resolveDeferredReportLocation({
    coords: { latitude: 9.9, longitude: 118.9 }
  }));
  await expect(page.locator("#lat")).toHaveValue("9.778071");
  await expect(page.locator("#lng")).toHaveValue("118.760375");
});

test("a device-location result is ignored after the resident leaves the report form", async ({ page }) => {
  await page.goto("/#report");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          window.resolveDeferredReportLocation = success;
        }
      }
    });
  });

  await page.getByRole("button", { name: "Use my location" }).click();
  await page.evaluate(() => { location.hash = "#map"; });
  await expect(page.locator("#v-map")).toBeVisible();
  await page.locator(".site-nav a.p[href='#report']").click();
  await expect(page.locator("#v-report")).toBeVisible();
  await page.evaluate(() => window.resolveDeferredReportLocation({
    coords: { latitude: 9.77807129, longitude: 118.76037558 }
  }));

  await expect(page.locator("#lat")).toHaveValue("");
  await expect(page.locator("#lng")).toHaveValue("");
});

test("a manual barangay choice survives a later pin without a boundary match", async ({ page }) => {
  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");

  // Treat this unchanged visible value as a resident-confirmed choice before moving
  // the pin to a valid reporting coordinate outside the supplied boundary geometry.
  await page.locator("#fb").dispatchEvent("input");
  await page.locator("#manual-coordinates summary").click();
  await page.locator("#lat").fill("9.481");
  await page.locator("#lng").fill("118.401");
  await page.locator("#lng").dispatchEvent("change");

  await expect(page.locator("#pin-status")).toContainText("Pin set. Choose the barangay manually");
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
});

test("map tools retain local boundary matching with a session-only unfinished draft", async ({ page }) => {
  await page.goto("/#report");
  await expect(page.locator("#pin")).toHaveClass(/leaflet-container/);
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await expect(page.locator("#challenge-msg")).toContainText("published site");
  await expect(page.locator("#challenge-origin-link")).toBeVisible();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator("#toast")).toContainText("Complete the security check before submitting.");
  await expect(page.locator("#queue-panel")).toHaveCount(0);
  const local = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("ppfm")));
  expect(local).toEqual([]);
  const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem("ppfm_report_draft_v1")));
  expect(draft).toMatchObject({ route: "report", step: 3, barangay: "San Manuel", depth: "waist" });
  expect(draft).not.toHaveProperty("photo");
});

test("phone depth choices keep connected body references inside large tap targets", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();

  const choices = page.locator(".depth-choice");
  await expect(choices).toHaveCount(4);
  const connectedBodyPath = "M24 5a4 4 0 1 0 0 .01M24 9v20m-8-9 8-6 8 6m-8 9-6 8m6-8 6 8";
  expect(await choices.locator(".depth-person").evaluateAll((paths, expected) =>
    paths.every(path => path.getAttribute("d") === expected), connectedBodyPath
  )).toBe(true);
  const layout = await choices.evaluateAll(items => items.map(item => {
    const card = item.getBoundingClientRect();
    const label = item.querySelector("span").getBoundingClientRect();
    const graphic = item.querySelector("svg").getBoundingClientRect();
    const radio = item.querySelector("input").getBoundingClientRect();
    return {
      overflows: item.scrollWidth > item.clientWidth || label.right > card.right + 1,
      height: card.height,
      graphicWidth: graphic.width,
      radioWidth: radio.width
    };
  }));
  expect(layout.every(choice => !choice.overflows)).toBe(true);
  expect(layout.every(choice => choice.height >= 60)).toBe(true);
  expect(layout.every(choice => choice.graphicWidth >= 32 && choice.graphicWidth <= 36)).toBe(true);
  expect(layout.every(choice => choice.radioWidth >= 16 && choice.radioWidth <= 20)).toBe(true);

  await choices.nth(3).click();
  await expect(page.locator("#fd input[value='chest']")).toBeChecked();
});

test("barangay validation stays constrained while the boundary file is still loading", async ({ page }) => {
  await page.route("**/data/puerto-princesa-barangays.geojson", async route => {
    await new Promise(resolve => setTimeout(resolve, 1_000));
    await route.continue();
  });

  await page.goto("/#report");
  await page.waitForTimeout(100);
  await expect(page.locator("#bl option")).toHaveCount(66);
  await page.locator("#manual-coordinates summary").click();
  await page.locator("#lat").fill("9.778071");
  await page.locator("#lng").fill("118.760375");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await expect(page.locator("#report-step-2")).toBeVisible();
  await page.locator("#fb").fill("Invented Barangay");
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#barangay-error")).toBeVisible();
});

test("report photos are checked before an oversized source image can become a preview", async ({ page }) => {
  await page.goto("/#report");
  await page.locator("#fp").setInputFiles({
    name: "oversized.jpg",
    mimeType: "image/jpeg",
    buffer: jpegHeader(4001, 4000)
  });

  await expect(page.locator("#toast")).toContainText("Choose a photo no larger than 16 megapixels.");
  await expect.poll(() => page.locator("#fp").evaluate(input => input.files.length)).toBe(0);
  await expect(page.locator("#summary-photo")).toBeHidden();
});

test("a rejected photo is removed from an already-open report summary", async ({ page }) => {
  await page.addInitScript(() => {
    const arrayBuffer = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function() {
      const result = arrayBuffer.call(this);
      if (this.name !== "late-oversized.jpg") return result;
      return new Promise(resolve => setTimeout(() => { void result.then(resolve); }, 750));
    };
  });
  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.locator("#fp").setInputFiles({
    name: "late-oversized.jpg",
    mimeType: "image/jpeg",
    buffer: jpegHeader(4001, 4000)
  });
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await expect(page.locator("#toast")).toContainText("Choose a photo no larger than 16 megapixels.");
  await expect(page.locator("#summary-photo-text")).toHaveText("No photo attached");
  await expect(page.locator("#summary-photo")).toBeHidden();
});

test("the advisories view says when it could not load instead of looking empty", async ({ page }) => {
  // Fail the first read only, so the retry has somewhere to succeed.
  let reads = 0;
  await page.route(/lhpshpcdoxcaxpmanosr\.supabase\.co\/rest\/v1\/advisories/, route => {
    reads++;
    if (reads === 1) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ code: "unavailable" })
      });
    }
    return route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", "content-range": "0-0/0" },
      body: "[]"
    });
  });

  await page.goto("/index.html#advisories");

  // An empty list and a failed request must not look the same on a safety view.
  await expect(page.locator("#advisories-error")).toBeVisible();
  await expect(page.locator("#notices")).not.toContainText("No active advisories.");

  await page.locator("#retry-advisories").click();
  await expect(page.locator("#advisories-error")).toBeHidden();
  await expect(page.locator("#notices")).toContainText("No active advisories.");
});

test("the security check is attempted again once the connection returns", async ({ page }) => {
  // The suite aborts the third-party script, so the challenge is unavailable either way.
  // What matters here is when the page asks for it: never while offline, and again as
  // soon as the resident is back and tries to send.
  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.locator("#next-location").click();
  await page.locator("#fd input[value='waist']").check();

  await page.context().setOffline(true);
  await page.locator("#next-review").click();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.locator("#challenge-msg")).toHaveText("Connect to complete the security check.");

  await page.context().setOffline(false);
  await expect(page.locator("#offline-notice")).toBeHidden();
  await page.locator("#send-report").click();
  await expect(page.locator("#toast")).toContainText("Complete the security check before submitting.");
  await expect(page.locator("#challenge-msg")).toHaveText("Secure reporting is available on the published site. This preview address cannot complete the security check.");
  await expect(page.locator("#challenge-origin-link")).toBeVisible();
});

test("statistics show only the verified public count, not an approval rate", async ({ page }) => {
  await page.goto("/#stats");
  await expect(page.locator("#stats-grid")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#sv")).toHaveText("0");
  await expect(page.locator("#v-stats .kp").getByText("Verified reports (all time)", { exact: true })).toBeVisible();
});

test("shared review requires an account instead of a browser-local practice password", async ({ page }) => {
  await page.goto("/#admin");
  await expect(page.locator("#lf")).toBeVisible();
  await expect(page.locator("#le")).toBeVisible();
  await expect(page.locator("#lpw")).toBeVisible();
  await expect(page.locator("#lpw")).not.toHaveValue("cdrrmo-demo");
  await expect(page.locator("#ad")).toBeHidden();
});

test("an Auth session loss clears private reviewer rows, details, and media", async ({ page }) => {
  await page.addInitScript(() => {
    let authStateCallback;
    const report = {
      id: "00000000-0000-4000-8000-000000000004",
      barangay: "San Manuel",
      lat: 9.77807129,
      lng: 118.76037558,
      depth: "waist",
      note: "Private reviewer note",
      photo_path: "00000000-0000-4000-8000-000000000004/11111111-1111-4111-8111-111111111111.jpg",
      created_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by: null,
      reject_reason: null,
      location_visibility: "withheld",
      photo_visibility: "withheld",
      note_visibility: "withheld",
      public_note: null,
      status: "pending"
    };
    const advisoryQuery = {
      select() { return advisoryQuery; },
      order() { return advisoryQuery; },
      range: async () => ({ data: [], count: 0, error: null })
    };
    const channel = {
      on() { return channel; },
      subscribe(callback) { callback("SUBSCRIBED"); return channel; }
    };
    const client = {
      auth: {
        onAuthStateChange(callback) {
          authStateCallback = callback;
          return { data: { subscription: { unsubscribe() {} } } };
        },
        signInWithPassword: async () => ({ data: { user: {} }, error: null }),
        getSession: async () => ({ data: { session: { access_token: "reviewer-test-token" } }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2" }, error: null }),
          listFactors: async () => ({ data: { totp: [] }, error: null })
        },
        signOut: async () => ({ error: null })
      },
      rpc: async name => {
        if (name === "is_admin") return { data: true, error: null };
        if (name === "admin_report_page") return { data: { rows: [report], count: 1 }, error: null };
        if (name === "admin_report_counts") return { data: { pending: 1, verified: 0, rejected: 0 }, error: null };
        return { data: null, error: null };
      },
      from() { return advisoryQuery; },
      channel() { return channel; },
      removeChannel: async () => {}
    };
    globalThis.supabase = { createClient: () => client };
    globalThis.__expireReviewer = () => authStateCallback?.("SIGNED_OUT", null);
  });
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/admin-photo**", async route => {
    expect(route.request().headers().authorization).toBe("Bearer reviewer-test-token");
    return route.fulfill({ contentType: "image/jpeg", body: jpegHeader(2, 2) });
  });

  await page.goto("/#admin");
  await page.locator("#lem").fill("reviewer@example.com");
  await page.locator("#lpw").fill("safe-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "San Manuel", exact: true }).click();
  await expect(page.locator("#dt")).toContainText("Private reviewer note");
  await expect(page.locator("#dt img")).toBeVisible();

  await page.evaluate(() => globalThis.__expireReviewer());
  await expect(page.locator("#lf")).toBeVisible();
  await expect(page.locator("#ad")).toBeHidden();
  await expect(page.locator("#tb")).not.toContainText("San Manuel");
  await expect(page.locator("#dt")).not.toContainText("Private reviewer note");
  await expect(page.locator("#dt")).toContainText("Select a report to review its location, photo, and notes.");
});

test("a completed review moves focus to the refreshed report details", async ({ page }) => {
  await page.addInitScript(() => {
    let status = "pending";
    const report = {
      id: "00000000-0000-4000-8000-000000000003",
      barangay: "San Manuel",
      lat: 9.77807129,
      lng: 118.76037558,
      depth: "waist",
      note: "Water is near the road.",
      photo_path: null,
      created_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by: null,
      reject_reason: null,
      location_visibility: "withheld",
      photo_visibility: "withheld",
      note_visibility: "withheld",
      public_note: null
    };
    const advisoryQuery = {
      select() { return advisoryQuery; },
      order() { return advisoryQuery; },
      range: async () => ({ data: [], count: 0, error: null })
    };
    const channel = {
      on() { return channel; },
      subscribe(callback) { callback("SUBSCRIBED"); return channel; }
    };
    const client = {
      auth: {
        signInWithPassword: async () => ({ data: { user: {} }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2" }, error: null }),
          listFactors: async () => ({ data: { totp: [] }, error: null })
        },
        signOut: async () => ({ error: null })
      },
      rpc: async (name, values = {}) => {
        if (name === "is_admin") return { data: true, error: null };
        if (name === "admin_report_page") return { data: { rows: [{ ...report, status }], count: 1 }, error: null };
        if (name === "admin_report_counts") return { data: { pending: status === "pending" ? 1 : 0, verified: status === "verified" ? 1 : 0, rejected: 0 }, error: null };
        if (name === "review_reports") {
          status = values.new_status;
          return { data: 1, error: null };
        }
        return { data: null, error: null };
      },
      from() { return advisoryQuery; },
      channel() { return channel; },
      removeChannel: async () => {}
    };
    globalThis.supabase = { createClient: () => client };
  });

  await page.goto("/#admin");
  await page.locator("#lem").fill("reviewer@example.com");
  await page.locator("#lpw").fill("safe-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "San Manuel", exact: true }).click();
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await page.evaluate(() => { location.hash = "#map"; });
  await expect(page.locator("#v-map")).toBeVisible();
  await expect(page.locator("#verify-dialog")).toBeHidden();
  await page.evaluate(() => { location.hash = "#admin"; });
  await expect(page.locator("#lf")).toBeVisible();
  await page.locator("#lem").fill("reviewer@example.com");
  await page.locator("#lpw").fill("safe-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("#v-admin")).toBeVisible();
  await page.getByRole("button", { name: "San Manuel", exact: true }).click();
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await page.locator("#verify-location").selectOption("withheld");
  await page.locator("#verify-note").selectOption("withheld");
  await page.getByRole("button", { name: "Verify with these settings" }).click();

  const detailsHeading = page.locator("#dt h3");
  await expect(detailsHeading).toHaveText("Brgy. San Manuel");
  await expect(detailsHeading).toBeFocused();
});

test("logging out cancels a private CSV that is still waiting on the reviewer session", async ({ page }) => {
  await page.addInitScript(() => {
    const report = {
      id: "00000000-0000-4000-8000-000000000013",
      barangay: "San Manuel",
      lat: 9.77807129,
      lng: 118.76037558,
      depth: "waist",
      note: "Private reviewer note",
      photo_path: null,
      created_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by: null,
      reject_reason: null,
      location_visibility: "withheld",
      photo_visibility: "withheld",
      note_visibility: "withheld",
      public_note: null,
      status: "pending"
    };
    let pageCalls = 0;
    const advisoryQuery = {
      select() { return advisoryQuery; },
      order() { return advisoryQuery; },
      range: async () => ({ data: [], count: 0, error: null })
    };
    const channel = {
      on() { return channel; },
      subscribe(callback) { callback("SUBSCRIBED"); return channel; }
    };
    const client = {
      auth: {
        signInWithPassword: async () => ({ data: { user: {} }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2" }, error: null }),
          listFactors: async () => ({ data: { totp: [] }, error: null })
        },
        signOut: async () => ({ error: null })
      },
      rpc: async (name) => {
        if (name === "is_admin") return { data: true, error: null };
        if (name === "admin_report_counts") return { data: { pending: 1, verified: 0, rejected: 0 }, error: null };
        if (name === "admin_report_page") {
          pageCalls++;
          if (pageCalls === 1) return { data: { rows: [report], count: 1 }, error: null };
          globalThis.__exportPending = true;
          return new Promise(resolve => {
            globalThis.__releaseExport = () => resolve({ data: { rows: [report], count: 1 }, error: null });
          });
        }
        return { data: null, error: null };
      },
      from() { return advisoryQuery; },
      channel() { return channel; },
      removeChannel: async () => {}
    };
    globalThis.supabase = { createClient: () => client };
  });

  await page.goto("/#admin");
  await page.locator("#lem").fill("reviewer@example.com");
  await page.locator("#lpw").fill("safe-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("#export-csv")).toBeEnabled();

  await page.locator("#export-csv").click();
  await expect.poll(() => page.evaluate(() => globalThis.__exportPending)).toBe(true);
  const unexpectedDownload = page.waitForEvent("download", { timeout: 1000 })
    .then(() => true)
    .catch(() => false);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.locator("#lf")).toBeVisible();
  await page.evaluate(() => globalThis.__releaseExport());
  expect(await unexpectedDownload).toBe(false);
});

test("deleting a reviewer advisory keeps the next action named and focused", async ({ page }) => {
  await page.addInitScript(() => {
    let advisories = [
      {
        id: "00000000-0000-4000-8000-000000000011",
        title: "First road advisory",
        body: "Use the alternate route.",
        severity: "watch",
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
        created_at: "2026-01-02T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z"
      },
      {
        id: "00000000-0000-4000-8000-000000000012",
        title: "Second road advisory",
        body: "Avoid the riverside crossing.",
        severity: "warning",
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z"
      }
    ];
    let advisoryId = null;
    const advisoryQuery = {
      select() { return advisoryQuery; },
      order() { return advisoryQuery; },
      range: async () => ({ data: advisories, count: advisories.length, error: null }),
      delete() { return advisoryQuery; },
      eq(_field, id) { advisoryId = id; return advisoryQuery; },
      single: async () => {
        const id = advisoryId;
        advisories = advisories.filter(advisory => advisory.id !== id);
        return { data: { id }, error: null };
      }
    };
    const channel = {
      on() { return channel; },
      subscribe(callback) { callback("SUBSCRIBED"); return channel; }
    };
    const client = {
      auth: {
        signInWithPassword: async () => ({ data: { user: {} }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2" }, error: null }),
          listFactors: async () => ({ data: { totp: [] }, error: null })
        },
        signOut: async () => ({ error: null })
      },
      rpc: async name => {
        if (name === "is_admin") return { data: true, error: null };
        if (name === "admin_report_page") return { data: { rows: [], count: 0 }, error: null };
        if (name === "admin_report_counts") return { data: { pending: 0, verified: 0, rejected: 0 }, error: null };
        return { data: null, error: null };
      },
      from() { return advisoryQuery; },
      channel() { return channel; },
      removeChannel: async () => {}
    };
    globalThis.supabase = { createClient: () => client };
  });
  page.on("dialog", dialog => dialog.accept());

  await page.goto("/#admin");
  await page.locator("#lem").fill("reviewer@example.com");
  await page.locator("#lpw").fill("safe-password");
  await page.getByRole("button", { name: "Log in" }).click();

  const firstDelete = page.getByRole("button", { name: "Delete advisory: First road advisory" });
  const secondEdit = page.getByRole("button", { name: "Edit advisory: Second road advisory" });
  await expect(firstDelete).toBeVisible();
  await expect(secondEdit).toBeVisible();
  await firstDelete.click();

  await expect(page.locator("#toast")).toContainText("Advisory deleted.");
  await expect(secondEdit).toBeFocused();
  await page.locator("#toast-dismiss").click();
  await expect(secondEdit).toBeFocused();

  await page.getByRole("button", { name: "Delete advisory: Second road advisory" }).click();
  await expect(page.locator("#admin-notices")).toContainText("No advisories yet.");
  await expect(page.locator("#at")).toBeFocused();
});

test("the service worker is retired and does not cache an offline report queue", async ({ page }) => {
  await page.goto("/index.html#map");
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  const databases = await page.evaluate(async () => {
    if (typeof indexedDB.databases !== "function") return [];
    return (await indexedDB.databases()).map(database => database.name).filter(Boolean);
  });
  expect(databases.filter(name => name.startsWith("ppfm"))).toEqual([]);
});

test("photo processing falls back when an older WebView does not support Image.decode", async ({ page }) => {
  const submissions = [];
  await page.addInitScript(() => {
    Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: undefined });
    globalThis.__PPFM_TURNSTILE_TEST__ = true;
    globalThis.turnstile = {
      ready() { throw new Error("Turnstile ready() must not be called"); }
    };
  });
  await page.route(/https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit/, route => route.fulfill({
    contentType: "application/javascript",
    body: `setTimeout(() => {
      globalThis.turnstile.render = function(_target, options) {
        queueMicrotask(() => options.callback("challenge-token"));
        return 1;
      };
      globalThis.turnstile.reset = function() {};
    }, 50);`
  }));
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/submit-report", async route => {
    const submission = JSON.parse(route.request().postData());
    submissions.push(submission);
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({
      id: submission.id, status: "pending", replayed: false
    }) });
  });

  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.locator("#fp").setInputFiles({ name: "fallback.png", mimeType: "image/png", buffer: tinyPng() });
  await page.getByRole("button", { name: "Review and send" }).click();
  const turnstileScript = page.locator('head script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]');
  await expect(turnstileScript).toHaveCount(1);
  expect(await turnstileScript.evaluate(script => ({
    async: script.async,
    defer: script.defer,
    hasAsync: script.hasAttribute("async"),
    hasDefer: script.hasAttribute("defer")
  }))).toEqual({ async: false, defer: false, hasAsync: false, hasDefer: false });
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");
  await page.getByRole("button", { name: "Submit report" }).click();

  await expect(page.locator("#report-confirmation")).toBeVisible();
  expect(submissions).toHaveLength(1);
  expect(submissions[0].photo).toMatch(/^data:image\/jpeg;base64,/);
});

test("legacy reference copying returns toast dismissal focus to its trigger", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("Clipboard unavailable")) }
    });
    document.execCommand = command => command === "copy";
    globalThis.__PPFM_TURNSTILE_TEST__ = true;
    globalThis.turnstile = {
      ready() { throw new Error("Turnstile ready() must not be called"); },
      render(_target, options) {
        queueMicrotask(() => options.callback("challenge-token"));
        return 1;
      },
      reset() {}
    };
  });
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/submit-report", route => route.fulfill({
    status: 201,
    contentType: "application/json",
    body: JSON.stringify({ status: "pending" })
  }));

  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator("#report-confirmation")).toBeVisible();

  const copy = page.getByRole("button", { name: "Copy reference ID" });
  await copy.focus();
  await copy.click();
  await expect(page.locator("#toast")).toContainText("Reference ID copied.");
  await page.locator("#toast-dismiss").click();
  await expect(copy).toBeFocused();
});

test("a retry after an ambiguous intake failure reuses the same report UUID", async ({ page }) => {
  const submissions = [];
  // Seed the callback before app scripts run. This avoids contacting the shared suite's
  // deliberately offline Turnstile route while exercising the same widget contract.
  await page.addInitScript(() => {
    let callback;
    let number = 0;
    globalThis.__PPFM_TURNSTILE_TEST__ = true;
    globalThis.turnstile = {
      ready() { throw new Error("Turnstile ready() must not be called"); },
      render(_target, options) {
        callback = options.callback;
        queueMicrotask(() => callback("challenge-" + ++number));
        return 1;
      },
      reset() { queueMicrotask(() => callback("challenge-" + ++number)); }
    };
  });
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/submit-report", async route => {
    submissions.push(JSON.parse(route.request().postData()));
    if (submissions.length === 1) return route.abort("failed");
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({
      id: submissions[0].id, status: "pending", replayed: true
    }) });
  });

  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");

  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.poll(() => submissions.length).toBe(1);
  await expect(page.locator("#send-report")).toBeEnabled();
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");

  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator("#report-confirmation")).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[1].id).toBe(submissions[0].id);
  expect(submissions[1]).toMatchObject({
    barangay: submissions[0].barangay,
    lat: submissions[0].lat,
    lng: submissions[0].lng,
    depth: submissions[0].depth,
    note: submissions[0].note,
    photo: submissions[0].photo
  });
});

test("a retry after a reload reuses the same report UUID restored with the draft", async ({ page }) => {
  const submissions = [];
  // Same Turnstile seed as the same-page retry test above: fresh token per render/reset.
  await page.addInitScript(() => {
    let callback;
    let number = 0;
    globalThis.__PPFM_TURNSTILE_TEST__ = true;
    globalThis.turnstile = {
      ready() { throw new Error("Turnstile ready() must not be called"); },
      render(_target, options) {
        callback = options.callback;
        queueMicrotask(() => callback("challenge-" + ++number));
        return 1;
      },
      reset() { queueMicrotask(() => callback("challenge-" + ++number)); }
    };
  });
  await page.route("https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1/submit-report", async route => {
    submissions.push(JSON.parse(route.request().postData()));
    if (submissions.length === 1) return route.abort("failed");
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({
      id: submissions[0].id, status: "pending", replayed: true
    }) });
  });

  await page.goto("/#report");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator("#fb")).toHaveValue("San Manuel");
  await page.getByRole("button", { name: "Next: Details" }).click();
  await page.locator("#fd input[value='waist']").check();
  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");

  // First attempt reaches the server but the response is lost (ambiguous failure).
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.poll(() => submissions.length).toBe(1);
  await expect(page.locator("#send-report")).toBeEnabled();
  expect(submissions[0].id).toBeTruthy();

  await page.reload();
  await expect(page.locator("#report-step-3")).toBeVisible();
  await expect(page.locator("#challenge-msg")).toContainText("Security check complete");
  // The restored draft must carry the original request ID into the retry:
  // redrawing the restored pin must not invalidate it.
  await expect.poll(async () => {
    const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem("ppfm_report_draft_v1")));
    return draft?.requestId;
  }).toBe(submissions[0].id);

  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator("#report-confirmation")).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[1].id).toBe(submissions[0].id);
  expect(submissions[1]).toMatchObject({
    barangay: submissions[0].barangay,
    lat: submissions[0].lat,
    lng: submissions[0].lng,
    depth: submissions[0].depth,
    note: submissions[0].note,
    photo: submissions[0].photo
  });
});
