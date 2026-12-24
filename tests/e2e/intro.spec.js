import { expect, test } from "@playwright/test";

test("the maintenance-first entry and direct orientation route remain safe and usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page).toHaveURL(/\/maintenance\.html\?return=map$/);
  await expect(page.getByRole("heading", { name: "PPFM is under maintenance." })).toBeVisible();

  await page.goto("/intro.html");
  await expect(page).toHaveURL(/\/intro\.html$/);
  const main = page.locator("#intro");
  await expect(main).toBeVisible();
  await expect(page.getByRole("heading", { name: "Share flood observations safely." })).toBeVisible();
  await expect(main.getByRole("link", { name: "Open flood map" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Report a flood" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy notice" })).toBeVisible();
  await expect(page.getByText("CAPSTONE PROTOTYPE", { exact: true })).toHaveCount(0);
  await expect(page.getByText("ILLUSTRATIVE MAP", { exact: false })).toHaveCount(0);

  // One step at a time, with the rest of the copy still in the document behind it.
  await expect(page.locator("#slide-1")).toBeVisible();
  await expect(page.locator("#slide-2")).toBeHidden();
  await expect(page.locator("#slide-2 h2")).toHaveCount(1);
  await expect(page.locator("#slide-2 h2")).toBeHidden();
  await expect(page.locator("#tour-position")).toHaveText("01 / 05 · Share what you see");
  await expect(page.locator(".tour-progress-step")).toHaveCount(5);
  await expect(page.locator(".tour-progress-step").first()).toHaveAttribute("aria-current", "step");
  await expect(page.getByText("Immediate danger?")).toBeVisible();
  await expect(page.locator(".tour-art svg")).toHaveCount(5);
  await expect(page.locator("#slide-2")).toHaveAttribute("aria-hidden", "true");

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("the walkthrough header keeps its links thumb-sized on compact phones", async ({ page }) => {
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/intro.html");

    const targets = page.locator(".intro-header .brand, .intro-header .header-link");
    await expect(targets).toHaveCount(2);
    const boxes = await targets.evaluateAll(elements => elements.map(element => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }));
    expect(boxes.every(box => box.width >= 44 && box.height >= 43.95)).toBe(true);
  }
});

test("the walkthrough footer keeps every link thumb-sized through the tablet width", async ({ page }) => {
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/intro.html");

    const targets = page.locator(".intro-footer-links a");
    const boxes = await targets.evaluateAll(elements => elements.map(element => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }));
    expect(boxes.length).toBeGreaterThan(0);
    expect(boxes.every(box => box.width >= 44 && box.height >= 43.95)).toBe(true);
  }
});

test("the walkthrough stays within the viewport and keeps progress controls tappable on phones", async ({ page }) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/intro.html");
    await expect(page.locator("#slide-1")).toBeVisible();

    const layout = await page.evaluate(() => {
      const visible = element => {
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden" && box.width > 0 && box.height > 0;
      };
      return {
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        viewport: window.innerWidth,
        edges: [".intro-header", ".intro-main", ".intro-footer"].map(selector => {
          const box = document.querySelector(selector).getBoundingClientRect();
          return { left: box.left, right: box.right };
        }),
        progress: [...document.querySelectorAll(".tour-progress-step")]
          .filter(visible)
          .map(element => {
            const box = element.getBoundingClientRect();
            return { width: box.width, height: box.height };
          })
      };
    });

    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport + 1);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport + 1);
    expect(layout.edges.every(box => box.left >= -1 && box.right <= layout.viewport + 1)).toBe(true);
    expect(layout.progress).toHaveLength(5);
    expect(layout.progress.every(box => box.width >= 20 && box.height >= 44)).toBe(true);
  }
});

test("the walkthrough advances on its own, fades between steps, and holds still on request", async ({ page }) => {
  await page.clock.install();
  await page.goto("/intro.html");
  await expect(page.locator("#slide-1")).toBeVisible();

  // The three playback buttons are gone on purpose.
  await expect(page.locator("#tour-back, #tour-pause, #tour-next")).toHaveCount(0);

  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-2")).toBeVisible();
  await expect(page.locator("#slide-1")).toBeHidden();
  await expect(page.locator("#tour-position")).toHaveText("02 / 05 · Before you report");
  await expect(page.locator(".tour-progress-step").nth(1)).toHaveAttribute("aria-current", "step");

  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-3")).toBeVisible();
  await expect(page).toHaveTitle(/03 \/ 05/);

  // The change is a transition, not a snap: the stage fades slides over half a second and
  // the copy rises into place.
  const motion = await page.evaluate(() => {
    const stage = document.querySelector("#intro");
    const slide = document.querySelector("#slide-3");
    const copy = document.querySelector("#slide-3 .tour-copy > *");
    return {
      ready: stage.classList.contains("is-ready"),
      slideTransition: getComputedStyle(slide).transitionDuration,
      copyAnimation: getComputedStyle(copy).animationDuration
    };
  });
  expect(motion.ready).toBe(true);
  expect(motion.slideTransition).toContain("0.52s");
  expect(motion.copyAnimation).toContain("0.52s");

  // With no pause button, the space bar is how a keyboard visitor holds it still.
  await page.locator("#intro").focus();
  await page.keyboard.press(" ");
  await expect(page.locator("#tour-position")).toHaveText("03 / 05 · What happens next · paused");
  await page.clock.fastForward(30_000);
  await expect(page.locator("#slide-3")).toBeVisible();

  await page.keyboard.press(" ");
  await page.clock.fastForward(6600);
  await expect(page.locator("#slide-4")).toBeVisible();

  // Arrow keys and the step segments still navigate, and the last step wraps without leaving.
  await page.locator("#intro").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#slide-5")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#slide-1")).toBeVisible();
  await page.locator(".tour-progress-step").nth(3).click();
  await expect(page.locator("#slide-4")).toBeVisible();
  await expect(page).toHaveURL(/\/intro\.html$/);
});

test("a resident who asks for less motion gets no autoplay and no graphics animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/intro.html");

  await page.clock.fastForward(60_000);
  await expect(page.locator("#slide-1")).toBeVisible();

  const motion = await page.evaluate(() => ({
    slideTransition: getComputedStyle(document.querySelector("#slide-2")).transitionDuration,
    artAnimation: getComputedStyle(document.querySelector(".art-ring")).animationName
  }));
  expect(motion.slideTransition).toBe("0s");
  expect(motion.artAnimation).toBe("none");

  await page.locator(".tour-progress-step").nth(1).click();
  await expect(page.locator("#slide-2")).toBeVisible();
});

test("the walkthrough keeps the copy wide and the graphic beside it, at any width", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intro.html");
  await expect(page.locator("#slide-1")).toBeVisible();

  const wide = await page.evaluate(() => {
    const copy = document.querySelector("#slide-1 .tour-copy").getBoundingClientRect();
    const art = document.querySelector("#slide-1 .tour-art").getBoundingClientRect();
    return {
      copyWidth: copy.width,
      artWidth: art.width,
      artLeft: art.left,
      copyRight: copy.right,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      headingClipped: (() => {
        const heading = document.querySelector("#slide-1-title");
        return heading.scrollWidth > heading.clientWidth + 1;
      })()
    };
  });
  // The graphic must not steal the wide column: the copy gets the room, the art sits right.
  expect(wide.copyWidth).toBeGreaterThan(wide.artWidth * 2);
  expect(wide.artLeft).toBeGreaterThanOrEqual(wide.copyRight - 1);
  expect(wide.overflow).toBe(0);
  expect(wide.headingClipped).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await page.evaluate(() => {
    const copy = document.querySelector("#slide-1 .tour-copy").getBoundingClientRect();
    const art = document.querySelector("#slide-1 .tour-art").getBoundingClientRect();
    return {
      copyWidth: copy.width,
      artTop: art.top,
      copyBottom: copy.bottom,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  // On a phone the graphic drops below the copy instead of shrinking it.
  expect(narrow.copyWidth).toBeGreaterThan(300);
  expect(narrow.artTop).toBeGreaterThanOrEqual(narrow.copyBottom - 1);
  expect(narrow.overflow).toBe(0);
});

test("the footer ends the page instead of floating above empty cream", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/intro.html");

  const tall = await page.evaluate(() => {
    const footer = document.querySelector(".intro-footer").getBoundingClientRect();
    return {
      footerBottom: Math.round(footer.bottom),
      viewport: window.innerHeight,
      pageHeight: document.documentElement.scrollHeight
    };
  });
  // With room to spare, the footer is the last thing on the page: no strip of cream under it.
  expect(Math.abs(tall.footerBottom - tall.viewport)).toBeLessThanOrEqual(1);
  expect(tall.pageHeight).toBeLessThanOrEqual(tall.viewport + 1);

  await page.setViewportSize({ width: 390, height: 720 });
  const small = await page.evaluate(() => {
    const footer = document.querySelector(".intro-footer").getBoundingClientRect();
    return { overflows: footer.bottom > window.innerHeight, pageHeight: document.documentElement.scrollHeight };
  });
  // When the walkthrough is taller than the screen the footer follows it down as usual.
  expect(small.overflows).toBe(true);
});

test("the orientation page links directly to the public map and report form", async ({ page }) => {
  await page.goto("/intro.html");

  await page.locator("#intro").getByRole("link", { name: "Open flood map" }).click();
  await page.waitForURL(/\/map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  // Opening the map records a valid public resume route in this tab. Clear that
  // intentional state before loading the intro so its head script sees a normal visit.
  await page.evaluate(() => sessionStorage.removeItem("ppfm_public_resume_v1"));
  await page.goto("/intro.html");
  await page.locator("#intro").getByRole("link", { name: "Report a flood" }).click();
  await page.waitForURL(/\/index\.html#report$/);
  await expect(page.locator("#v-report")).toBeVisible();
});

test("direct map, CDRRMO, and query routes bypass the orientation page and remain reloadable", async ({ page }) => {
  await page.goto("/map");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator("#v-map")).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  // The old hash route remains a supported direct link.
  await page.goto("/index.html#map");
  await expect(page).toHaveURL(/\/index\.html#map$/);
  await expect(page.locator("#v-map")).toBeVisible();

  await page.goto("/index.html#admin");
  await expect(page).toHaveURL(/\/index\.html#admin$/);
  await expect(page.locator("#v-admin")).toBeVisible();
  await expect(page.locator("#lf")).toBeVisible();

  await page.goto("/index.html?preview=1");
  await expect(page).toHaveURL(/\/index\.html\?preview=1$/);
  await expect(page.locator("#v-map")).toBeVisible();
});
