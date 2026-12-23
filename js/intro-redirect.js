// Keep old/shared walkthrough map links pointed at the live public workspace. When a
// public session was returned here after inactivity, the next click anywhere on this
// page resumes that public route; there is intentionally no extra resume button.
const PUBLIC_ROUTES = new Set(["map", "report", "stats", "advisories", "privacy", "accessibility"]);
const RESUME_KEY = "ppfm_public_resume_v1";

function readResume() {
  try {
    const saved = globalThis.sessionStorage?.getItem(RESUME_KEY);
    if (!saved) return null;
    const value = JSON.parse(saved);
    if (value?.version !== 1 || !PUBLIC_ROUTES.has(value.route)) return null;
    const reportStep = Number(value.reportStep);
    return {
      route: value.route,
      reportStep: value.route === "report" && Number.isInteger(reportStep) && reportStep >= 1 && reportStep <= 3
        ? reportStep : 1
    };
  } catch {
    return null;
  }
}

function setupResume() {
  const resume = readResume();
  if (!resume) return;
  const target = resume.route === "map" ? "./map" : "./index.html#" + resume.route;
  const resumeFromClick = event => {
    // Once a valid public handoff exists, every click on this page means “resume” —
    // including a click on a walkthrough control or an ordinary navigation link.
    event.preventDefault();
    event.stopImmediatePropagation();
    document.removeEventListener("click", resumeFromClick, true);
    location.replace(target);
  };
  document.addEventListener("click", resumeFromClick, true);
}

if (location.hash === "#map") location.replace("./map");
// This runs from the head without waiting for the walkthrough module, so a fast first tap
// still resumes the saved public state.
else if (globalThis.document) setupResume();
