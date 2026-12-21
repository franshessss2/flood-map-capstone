import { PUBLIC_RESUME_KEY, REPORT_DRAFT_KEY } from "./session-state.js";

// One-way cleanup for the retired browser-local practice workflow. The shared Supabase
// service is the report, review, and advisory authority; only the two narrowly scoped
// session-only resident recovery keys below are supported client state.
const LEGACY_KEYS = [
  "ppfm",
  "ppfm-seeded",
  "ppfm-advisories",
  "ppfm-language",
  "ppfm_ui_theme_v1",
  "ppfm_practice_draft_v1",
  "ppfm_practice_queue_v1",
  "ppfm_practice_reviews_v1"
];
const LEGACY_DATABASES = ["ppfm-report-queue:/"];

function clearStorage(storage) {
  try {
    for (let index = storage.length - 1; index >= 0; index--) {
      const key = storage.key(index);
      if (key?.startsWith("ppfm") && ![REPORT_DRAFT_KEY, PUBLIC_RESUME_KEY].includes(key)) storage.removeItem(key);
    }
  } catch { /* Storage can be unavailable or blocked. */ }
}

function deleteDatabase(name) {
  try { indexedDB.deleteDatabase(name); } catch { /* Best-effort retired-data cleanup. */ }
}

export async function clearRetiredClientData() {
  try { clearStorage(localStorage); } catch { /* Storage can be unavailable or blocked. */ }
  try { clearStorage(sessionStorage); } catch { /* Storage can be unavailable or blocked. */ }
  for (const key of LEGACY_KEYS) {
    try { localStorage.removeItem(key); sessionStorage.removeItem(key); } catch { /* Best effort. */ }
  }
  for (const name of LEGACY_DATABASES) deleteDatabase(name);
  try {
    if (typeof indexedDB.databases === "function") {
      const databases = await indexedDB.databases();
      for (const database of databases) {
        if (database.name?.startsWith("ppfm")) deleteDatabase(database.name);
      }
    }
  } catch { /* Database enumeration is optional. */ }
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("ppfm:")).map(key => caches.delete(key)));
  } catch { /* Cache Storage is optional. */ }
  try {
    const registrations = await navigator.serviceWorker?.getRegistrations?.() ?? [];
    await Promise.all(registrations.map(registration => registration.unregister()));
  } catch { /* A stale worker will self-retire when its updated script is fetched. */ }
}
