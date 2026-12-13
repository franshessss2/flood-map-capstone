(() => {
  const intro = document.getElementById("intro");
  const pages = [...document.querySelectorAll(".page")];
  const names = ["Walkthrough overview", "Step 1 · Observe safely", "Step 2 · Human review", "Step 3 · Verified reports", "Step 4 · Open the map"];
  const chapter = document.getElementById("chapter");
  const bars = [...document.querySelectorAll("#progress i")];
  const skipLink = document.querySelector(".skip-link");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const AUTOPLAY_MS = 6500;
  let current = 0;
  let pointerStart = null;
  let timer = null;
  let leaving = false;
  let swiped = false;

  function updateWalkthroughUI() {
    chapter.textContent = `${String(current + 1).padStart(2, "0")} / 05 · ${names[current]}`;
    bars.forEach((bar, index) => {
      bar.classList.toggle("complete", index < current);
      bar.classList.toggle("current", index === current);
    });
    document.title = `${String(current + 1).padStart(2, "0")} — ${names[current]} · Puerto Princesa Flood Map`;
  }

  function scheduleAdvance() {
    window.clearTimeout(timer);
    if (document.hidden || leaving) return;
    timer = window.setTimeout(() => show(current + 1), AUTOPLAY_MS);
  }

  function show(index) {
    const nextIndex = (index + pages.length) % pages.length;
    const outgoing = pages[current];
    if (nextIndex !== current) {
      current = nextIndex;
      pages.forEach((page, pageIndex) => {
        const isCurrent = pageIndex === current;
        if (page !== outgoing) page.classList.remove("leaving");
        page.classList.toggle("active", isCurrent);
        page.setAttribute("aria-hidden", String(!isCurrent));
      });
      outgoing.classList.add("leaving");
      window.setTimeout(() => outgoing.classList.remove("leaving"), reduceMotion.matches ? 0 : 660);
    }
    updateWalkthroughUI();
    scheduleAdvance();
  }

  function enterMap(event) {
    event?.preventDefault();
    if (leaving) return;
    leaving = true;
    window.clearTimeout(timer);
    intro.classList.add("leaving");
    window.setTimeout(() => window.location.assign("./index.html#map"), reduceMotion.matches ? 0 : 280);
  }

  skipLink.addEventListener("click", enterMap);

  intro.addEventListener("click", event => {
    if (swiped) {
      swiped = false;
      return;
    }
    if (!event.target.closest("a, button")) enterMap(event);
  });

  intro.addEventListener("pointerdown", event => {
    if (event.target.closest("a, button")) return;
    intro.focus({ preventScroll: true });
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  intro.addEventListener("pointerup", event => {
    if (!pointerStart || event.target.closest("a, button")) return;
    const horizontal = event.clientX - pointerStart.x;
    const vertical = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(horizontal) < 55 || Math.abs(horizontal) < Math.abs(vertical)) return;
    swiped = true;
    if (horizontal < 0) show(current + 1); else show(current - 1);
    window.setTimeout(() => { swiped = false; }, 0);
  });
  intro.addEventListener("pointercancel", () => { pointerStart = null; });

  intro.addEventListener("keydown", event => {
    if (event.target.closest("a, button")) return;
    if (["Enter", " "].includes(event.key)) {
      enterMap(event);
    } else if (["ArrowRight", "PageDown"].includes(event.key)) {
      event.preventDefault();
      show(current + 1);
    } else if (["ArrowLeft", "PageUp"].includes(event.key)) {
      event.preventDefault();
      show(current - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      show(0);
    } else if (event.key === "End") {
      event.preventDefault();
      show(pages.length - 1);
    }
  });

  document.addEventListener("visibilitychange", () => {
    intro.classList.toggle("is-hidden", document.hidden);
    scheduleAdvance();
  });
  show(0);
})();
