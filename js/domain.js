import { CFG, D } from "./config.js";
import { hasOwn } from "./dom.js";

const DAY = 86_400_000;
const MANILA_OFFSET = 8 * 3_600_000;
const normalize = value => typeof value === "string" ? value.trim() : "";

export function cutoff(period, now = Date.now()) {
  if (period === "day") return Math.floor((now + MANILA_OFFSET) / DAY) * DAY - MANILA_OFFSET;
  if (period === "week") return now - 7 * DAY;
  if (period === "month") return now - 30 * DAY;
  return 0;
}

export function dateBoundary(value, nextDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + "T00:00:00+08:00");
  if (!Number.isFinite(time) || new Date(time + MANILA_OFFSET).toISOString().slice(0, 10) !== value) return null;
  return new Date(time + (nextDay ? DAY : 0)).toISOString();
}

export const esc = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]
);

export function validLocation(lat, lng, bounds = CFG.BOUNDS) {
  const [[south, west], [north, east]] = bounds;
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= south && lat <= north && lng >= west && lng <= east;
}

export function validateReport(input) {
  const barangay = normalize(input.barangay);
  const note = normalize(input.note);
  if (!validLocation(input.lat, input.lng)) throw new Error("Pin a location inside the Puerto Princesa reporting area. Check the latitude and longitude.");
  if (barangay.length < 2 || barangay.length > 60) throw new Error("Enter a barangay name between 2 and 60 characters.");
  if (!hasOwn(D, input.depth)) throw new Error("Select a water depth.");
  if (note.length > 500) throw new Error("Keep notes within 500 characters.");
  return { barangay, lat: +input.lat.toFixed(6), lng: +input.lng.toFixed(6), depth: input.depth, note: note || null };
}

export function floodProneCells(rows, {
  cellSize = CFG.CELL, minReports = CFG.PRONE_MIN, days = CFG.PRONE_DAYS, now = Date.now()
} = {}) {
  const cells = new Map();
  for (const row of rows) {
    const created = Date.parse(row.created_at);
    if (row.status !== "verified" || !Number.isFinite(created) || created < now - days * DAY || created > now) continue;
    const key = [Math.round(row.lat / cellSize), Math.round(row.lng / cellSize)].join(",");
    const cell = cells.get(key) ?? { lat: 0, lng: 0, count: 0 };
    cell.lat += row.lat;
    cell.lng += row.lng;
    cell.count++;
    cells.set(key, cell);
  }
  return Array.from(cells.values())
    .filter(cell => cell.count >= minReports)
    .map(({ lat, lng, count }) => ({ lat: lat / count, lng: lng / count, count }));
}

export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.split('"').join('""') + '"';
}

export function groupCount(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    const label = key(row);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries());
}
