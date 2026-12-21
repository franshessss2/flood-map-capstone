// Timed walkthrough for the orientation page. Without this module every slide is
// readable one after another, so the page still works when the script does not run.
const AUTOPLAY_MS = 6500;
const intro = document.getElementById("intro");
const slides = Array.from(intro?.querySelectorAll(".tour-slide") ?? []);
const steps = Array.from(intro?.querySelectorAll(".tour-progress-step") ?? []);
const position = document.getElementById("tour-position");
const pauseButton = document.getElementById("tour-pause");
const reduceMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const names = slides.map(slide => slide.querySelector("h1, h2")?.textContent?.trim() ?? "");

let current = 0;
let timer = null;
let paused = false;
let hovering = false;
let keyboardFocus = false;
let pointerStart = null;

function label(index) {
  const number = String(index + 1).padStart(2, "0");
  return number + " / " + String(slides.length).padStart(2, "0") + " · " + names[index];
}

function schedule() {
  globalThis.clearTimeout(timer);
  timer = null;
  // Any of these means the resident is reading: do not move the page under them.
  if (paused || hovering || keyboardFocus || reduceMotion?.matches || document.hidden) return;
  timer = globalThis.setTimeout(() => show(current + 1), AUTOPLAY_MS);
}

function show(index) {
  current = (index + slides.length) % slides.length;
  slides.forEach((slide, index_) => {
    const active = index_ === current;
    slide.classList.toggle("is-active", active);
    slide.hidden = !active;
  });
  steps.forEach((step, index_) => {
    if (index_ === current) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  });
  if (position) position.textContent = label(current);
  document.title = label(current) + " · Puerto Princesa Flood Map";
  schedule();
}

function setPaused(next) {
  paused = next;
  pauseButton?.setAttribute("aria-pressed", String(paused));
  if (pauseButton) pauseButton.textContent = paused ? "Play" : "Pause";
  schedule();
}

function init() {
  if (!intro || slides.length < 2) return;
  intro.classList.add("is-tour");

  document.getElementById("tour-next")?.addEventListener("click", () => show(current + 1));
  document.getElementById("tour-back")?.addEventListener("click", () => show(current - 1));
  pauseButton?.addEventListener("click", () => setPaused(!paused));
  steps.forEach(step => step.addEventListener("click", () => show(Number(step.dataset.go))));

  // Hover only holds the walkthrough still where a pointer can hover; on a touch screen
  // the emulated hover would never end.
  if (globalThis.matchMedia?.("(hover: hover)").matches) {
    intro.addEventListener("pointerenter", () => {
      hovering = true;
      schedule();
    });
    intro.addEventListener("pointerleave", () => {
      hovering = false;
      schedule();
    });
  }

  // Only keyboard focus holds it still; a click that leaves focus on a control should not
  // stop the walkthrough.
  intro.addEventListener("focusin", event => {
    keyboardFocus = Boolean(event.target.closest?.(":focus-visible"));
    schedule();
  });
  intro.addEventListener("focusout", event => {
    if (intro.contains(event.relatedTarget)) return;
    keyboardFocus = false;
    schedule();
  });

  intro.addEventListener("keydown", event => {
    if (event.target.closest("a, button")) return;
    if (["ArrowRight", "PageDown"].includes(event.key)) {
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
      show(slides.length - 1);
    }
  });

  intro.addEventListener("pointerdown", event => {
    if (event.target.closest("a, button")) return;
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  intro.addEventListener("pointerup", event => {
    if (!pointerStart || event.target.closest("a, button")) return;
    const horizontal = event.clientX - pointerStart.x;
    const vertical = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(horizontal) < 55 || Math.abs(horizontal) < Math.abs(vertical)) return;
    show(horizontal < 0 ? current + 1 : current - 1);
  });
  intro.addEventListener("pointercancel", () => { pointerStart = null; });

  document.addEventListener("visibilitychange", schedule);
  reduceMotion?.addEventListener?.("change", schedule);

  show(0);
}

init();
