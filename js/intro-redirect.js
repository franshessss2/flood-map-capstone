// Keep old/shared walkthrough map links pointed at the live public workspace, and expose
// a session-only handoff when a resident was returned here after inactivity.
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
  const panel = document.querySelector("#resume-panel");
  const action = document.querySelector("#resume-action");
  const message = document.querySelector("#resume-message");
  const resume = readResume();
  if (!panel || !action || !message || !resume) return;
  action.href = "./index.html#" + resume.route;
  if (resume.route === "report") {
    message.textContent = "Your unfinished report can reopen at step " + resume.reportStep + " of 3. Any photo must be selected again.";
  } else {
    message.textContent = "Your last public page was " + resume.route + ". Continue without reopening an admin page.";
  }
  panel.hidden = false;
}

if (location.hash === "#map") location.replace("./index.html#map");
if (globalThis.document) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupResume, { once: true });
  else setupResume();
}
