(() => {
  const intro = document.getElementById("intro");
  const pages = [...document.querySelectorAll(".page")];
  const names = ["Walkthrough overview", "Step 1 · Observe safely", "Step 2 · Human review", "Step 3 · Shared map", "Step 4 · Open the map"];
  const chapter = document.getElementById("chapter");
  const bars = [...document.querySelectorAll("#progress i")];
  const previous = document.getElementById("walkthrough-previous");
  const next = document.getElementById("walkthrough-next");
  const openMap = document.getElementById("walkthrough-open-map");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let pointerStart = null;

  function updateWalkthroughUI() {
    chapter.textContent = `${String(current + 1).padStart(2, "0")} / 05 · ${names[current]}`;
    bars.forEach((bar, index) => {
      bar.classList.toggle("complete", index < current);
      bar.classList.toggle("current", index === current && current < pages.length - 1);
    });
    const isFinalPage = current === pages.length - 1;
    const moveFocusToMap = isFinalPage && document.activeElement === next;
    const moveFocusToPrevious = !isFinalPage && document.activeElement === openMap;
    previous.disabled = current === 0;
    next.hidden = isFinalPage;
    openMap.hidden = !isFinalPage;
    if (moveFocusToMap) openMap.focus();
    if (moveFocusToPrevious) previous.focus();
    document.title = `${String(current + 1).padStart(2, "0")} — ${names[current]} · Puerto Princesa Flood Map`;
  }

  function show(index) {
    const nextIndex = Math.max(0, Math.min(pages.length - 1, index));
    if (nextIndex === current && pages[current].classList.contains("active")) {
      updateWalkthroughUI();
      return;
    }
    const outgoing = pages[current];
    current = nextIndex;
    pages.forEach((page, pageIndex) => {
      const isCurrent = pageIndex === current;
      if (page !== outgoing) page.classList.remove("leaving");
      page.classList.toggle("active", isCurrent);
      page.setAttribute("aria-hidden", String(!isCurrent));
    });
    outgoing.classList.add("leaving");
    window.setTimeout(() => outgoing.classList.remove("leaving"), reduceMotion.matches ? 0 : 660);
    updateWalkthroughUI();
  }

  function advance() {
    if (current < pages.length - 1) show(current + 1);
  }

  previous.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", advance);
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
    if (horizontal < 0) advance(); else show(current - 1);
  });
  intro.addEventListener("keydown", event => {
    const navigationKey = ["PageDown", "PageUp", "Home", "End"].includes(event.key);
    if (event.target.closest("a, button") && !navigationKey) return;
    if (["PageDown", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      advance();
    } else if (event.key === "PageUp") {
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
  show(0);
})();
