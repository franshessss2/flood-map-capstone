import { API } from "./api.js";
import { CFG, D } from "./config.js";
import { $, node, timeoutSignal } from "./dom.js";
import { getLocale } from "./i18n.js";
import { barangayNames } from "./map.js";

function bars(selector, values) {
  const max = values.reduce((greatest, [, value]) => Math.max(greatest, value), 1);
  const container = $(selector);
  if (!values.length) {
    container.replaceChildren(node("p", "No verified reports yet.", "muted"));
    return;
  }
  container.replaceChildren(...values.map(([label, count, depthClass]) => {
    const item = node("div", null, "br");
    if (depthClass) item.dataset.depth = depthClass.slice("depth-".length);
    item.setAttribute("role", "group");
    item.setAttribute("aria-label", label + ": " + count + (count === 1 ? " report" : " reports"));
    const track = node("span", null, "chart-track");
    track.setAttribute("aria-hidden", "true");
    const fill = node("span", null, "chart-fill");
    fill.style.width = (count / max * 100) + "%";
    track.append(fill);
    item.append(node("span", label), track, node("b", String(count)));
    return item;
  }));
}

function takeaway(selector, values, lead) {
  const positive = values.filter(([, count]) => count > 0).sort(byCount);
  const [label, count] = positive[0] ?? [];
  $(selector).textContent = Number.isFinite(count)
    ? lead + label + " (" + count + (count === 1 ? " report)." : " reports).")
    : "No verified reports yet.";
}

const byCount = (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]);

// The aggregate groups by calendar day; the monthly chart reads "2026-11", which is machine
// output rather than a month name. Format it once here so the axis and the takeaway agree,
// and follow the page language so a Filipino reader gets "Dis 2026".
function monthLabel(month) {
  const [year, index] = String(month).split("-").map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(index) || index < 1 || index > 12) return String(month);
  return new Intl.DateTimeFormat(getLocale() === "fil" ? "fil-PH" : "en-PH",
    { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, index - 1, 1)));
}

let monthRows = [];

function monthValues() { return monthRows.map(([month, count]) => [monthLabel(month), count]); }

function renderMonths() {
  bars("#sm", monthValues());
  takeaway("#sm-takeaway", monthValues(), "Month with the most verified reports: ");
}
let statsRequest = 0;

export async function drawStats() {
  const request = ++statsRequest;
  // A locale change can rerender the monthly chart while this request is loading. Clear
  // the previous successful rows first, so a later failure cannot bring stale statistics
  // back into the error view.
  monthRows = [];
  const chartContainers = ["#sb", "#sm", "#sd"];
  const takeaways = ["#sb-takeaway", "#sm-takeaway", "#sd-takeaway"];
  $("#stats-error").hidden = true;
  $("#stats-grid").setAttribute("aria-busy", "true");
  for (const selector of chartContainers) {
    const loading = node("p", "Loading chart", "skeleton");
    loading.setAttribute("role", "status");
    $(selector).replaceChildren(loading);
  }
  for (const selector of takeaways) {
    $(selector).classList.add("skeleton");
    $(selector).textContent = "Loading summary";
  }
  for (const id of ["sv", "st"]) {
    $("#" + id).classList.add("skeleton");
    $("#" + id).textContent = "Loading";
  }
  try {
    const [aggregate, metrics] = await Promise.all([API.publicStats(), API.metrics().catch(() => null)]);
    const names = new Map((await barangayNames(aggregate.by_barangay.map(([name]) => name))).map(name => [name.toLowerCase(), name]));
    if (request !== statsRequest) return;
    const barangayCounts = aggregate.by_barangay.map(([name, count]) => [names.get(name.toLowerCase()) ?? name, count]).sort(byCount);
    const months = new Map();
    for (const [day, count] of aggregate.by_day) {
      const month = day.slice(0, 7);
      months.set(month, (months.get(month) ?? 0) + count);
    }
    const monthCounts = [...months].sort(([a], [b]) => a.localeCompare(b));
    const depths = new Map(aggregate.by_depth);
    const depthCounts = Object.entries(D).map(([key, [label]]) => [label, depths.get(key) ?? 0, "depth-" + key]);
    bars("#sb", barangayCounts);
    monthRows = monthCounts;
    renderMonths();
    bars("#sd", depthCounts);
    takeaway("#sb-takeaway", barangayCounts, "Most reports in the past 30 days: ");
    takeaway("#sd-takeaway", depthCounts, "Most reported water depth: ");
    for (const selector of takeaways) $(selector).classList.remove("skeleton");
    // Metrics intentionally contain verified-report aggregates only. Do not derive a
    // public approval rate from pending or rejected report volume.
    $("#sv").textContent = Number.isFinite(metrics?.verified) ? String(metrics.verified) : "n/a";
    $("#st").textContent = Number.isFinite(metrics?.average_hours) ? metrics.average_hours.toFixed(1) + " hours" : "n/a";
  } catch (error) {
    if (request !== statsRequest) return;
    $("#stats-error p").textContent = error?.message
      ? "Statistics could not be loaded: " + error.message
      : "Statistics could not be loaded.";
    $("#stats-error").hidden = false;
    for (const selector of chartContainers) $(selector).replaceChildren();
    for (const selector of takeaways) {
      $(selector).classList.remove("skeleton");
      $(selector).textContent = "Summary unavailable.";
    }
    $("#sv").textContent = "Unavailable";
    $("#st").textContent = "Unavailable";
  } finally {
    if (request === statsRequest) {
      for (const id of ["sv", "st"]) $("#" + id).classList.remove("skeleton");
      $("#stats-grid").setAttribute("aria-busy", "false");
    }
  }
}

document.addEventListener("ppfm:localechange", () => {
  if (monthRows.length && !$("#v-stats").hidden) renderMonths();
});

let rainCache;
let rainRequest;

export async function rain(force = false) {
  if (force) rainCache = null;
  if (rainCache?.expires > Date.now()) return rainCache.value;
  if (rainRequest) return rainRequest;
  rainRequest = (async () => {
    if (!CFG.RAIN_URL) return "n/a";
    const url = new URL(CFG.RAIN_URL);
    url.search = new URLSearchParams({
      latitude: CFG.CENTER[0], longitude: CFG.CENTER[1], hourly: "precipitation",
      past_days: 1, forecast_days: 1, timezone: "Asia/Manila"
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(url, { signal: timeoutSignal(4500) });
        if (!response.ok) throw new Error("Weather request failed.");
        const { hourly } = await response.json();
        const current = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 13) + ":00";
        const index = hourly.time.indexOf(current);
        const times = hourly.time.slice(index - 23, index + 1);
        const recent = hourly.precipitation.slice(index - 23, index + 1);
        const validTimes = times.every((time, position) =>
          Date.parse(time + "+08:00") === Date.parse(current + "+08:00") - (23 - position) * 3_600_000);
        if (index < 23 || recent.length !== 24 || !validTimes || recent.some(value => !Number.isFinite(value) || value < 0)) {
          throw new Error("Weather data is incomplete.");
        }
        return recent.reduce((sum, value) => sum + value, 0).toFixed(1) + " mm";
      } catch {
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    return "n/a";
  })();
  try {
    const value = await rainRequest;
    rainCache = { value, expires: Date.now() + (value === "n/a" ? 30000 : 300000) };
    return value;
  } finally {
    rainRequest = null;
  }
}
