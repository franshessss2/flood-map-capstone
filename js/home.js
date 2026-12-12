import { API } from "./api.js";
import { $ } from "./dom.js";
import { rain } from "./stats.js";

let advisoryRequest = 0;
let homeAdvisoryExpiryTimer;
let rainRequest = 0;

function scheduleHomeAdvisoryExpiry(rows, now, request) {
  clearTimeout(homeAdvisoryExpiryTimer);
  const nextExpiry = Math.min(...rows.map(row => Date.parse(row.expires_at)).filter(value => value > now));
  if (!Number.isFinite(nextExpiry)) return;
  homeAdvisoryExpiryTimer = setTimeout(() => {
    if (request === advisoryRequest) void drawHomeAdvisory();
  }, Math.min(nextExpiry - now + 20, 2_147_483_647));
}

export async function drawHomeAdvisory() {
  const request = ++advisoryRequest;
  const panel = $("#home-advisory");
  clearTimeout(homeAdvisoryExpiryTimer);
  try {
    const rows = await API.advisories();
    if (request !== advisoryRequest) return;
    const now = Date.now();
    const current = rows.filter(row => Date.parse(row.expires_at) > now)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
    if (!current) {
      panel.hidden = true;
      return;
    }
    scheduleHomeAdvisoryExpiry(rows, now, request);
    $("#home-advisory-title").hidden = false;
    $("#home-advisory-body").hidden = false;
    $("#home-advisory-error").hidden = true;
    $("#home-advisory-title").textContent = current.title;
    $("#home-advisory-body").textContent = current.body;
    panel.classList.remove("severity-info", "severity-watch", "severity-warning");
    panel.classList.add("severity-" + (["info", "watch", "warning"].includes(current.severity) ? current.severity : "info"));
    panel.hidden = false;
  } catch {
    if (request !== advisoryRequest) return;
    $("#home-advisory-title").hidden = true;
    $("#home-advisory-body").hidden = true;
    $("#home-advisory-error").hidden = false;
    panel.hidden = false;
  }
}

export async function updateHomeRainfall(force = false) {
  const request = ++rainRequest;
  const value = $("#home-rainfall-value");
  $("#retry-rainfall").hidden = true;
  value.classList.add("skeleton");
  value.textContent = "Loading estimate";
  try {
    const estimate = await rain(force);
    if (request !== rainRequest) return;
    value.classList.remove("skeleton");
    value.textContent = estimate === "n/a" ? "Estimate unavailable" : estimate;
    $("#retry-rainfall").hidden = estimate !== "n/a";
  } catch {
    if (request !== rainRequest) return;
    value.classList.remove("skeleton");
    value.textContent = "Estimate unavailable";
    $("#retry-rainfall").hidden = false;
  }
}

export function initHome() {
  $("#retry-rainfall").onclick = () => void updateHomeRainfall(true);
}

export function showHome() {
  void drawHomeAdvisory();
  void updateHomeRainfall();
}
