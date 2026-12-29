// Public browser configuration for the shared PPFM production service.
// This publishable key is intentionally safe to ship in a browser. Row-level security,
// the Edge Function, and the admin allowlist enforce access; no server key is present here.
export const CFG = {
  SUPABASE_URL: "https://lhpshpcdoxcaxpmanosr.supabase.co",
  SUPABASE_KEY: "sb_publishable_m4s4xgj3KgIVYKEJRTL8qw_J1icwGGb",
  // Supabase Auth has this exact HTTPS origin in its allowlist. Recovery email links
  // return here before an authorized reviewer chooses a replacement password.
  PASSWORD_RESET_REDIRECT_URL: "https://flood-map-capstone.pages.dev",
  REPORT_MODE: "edge",
  // Public Turnstile site key for the exact approved Pages origin. The paired secret
  // exists only in Supabase Edge Function secrets, never in the browser bundle.
  TURNSTILE_SITE_KEY: "0x4AAAAAAGsE13vIjj7yhs7F",
  CENTER: [9.7392, 118.7353],
  BOUNDS: [[9.48, 118.40], [10.32, 119.17]],
  TILES_URL: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
  TILES_ATTRIBUTION: "© OpenStreetMap contributors © CARTO",
  TILES_ATTRIBUTION_URL: "https://carto.com/attributions",
  RAIN_URL: "https://api.open-meteo.com/v1/forecast",
  PRONE_MIN: 3,
  PRONE_DAYS: 90,
  PRONE_RADIUS: 450,
  CELL: 0.005,
  CLUSTER_UNTIL_ZOOM: 15,
  MAX_PHOTO_BYTES: 500_000,
  OFFICIAL_PORTAL: false,
  EMERGENCY_HOTLINE: "",
  CDRRMO_CONTACT: { phone: "", email: "", website: "" },
  SEAL_URL: "",
  ORG_NAME: "",
  APP_UPDATED: "2026-12-08"
};

export const D = {
  ankle: ["Ankle", "#aa671a"],
  knee: ["Knee", "#e7a125"],
  waist: ["Waist", "#d25626"],
  chest: ["Chest or higher", "#b22335"]
};
// Keep this aligned with the Supabase Auth password policy. Client-side checks improve
// recovery feedback, but the hosted policy is the enforcement boundary.
export const REVIEWER_PASSWORD_MIN_LENGTH = 12;

export const INACTIVITY_TIMINGS = Object.freeze({
  production: Object.freeze({ idleMs: 10 * 60 * 1000, warningMs: 30 * 1000 }),
  demo: Object.freeze({ idleMs: 20 * 1000, warningMs: 5 * 1000 })
});

export function inactivityTiming(hostname = globalThis.location?.hostname ?? "") {
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
  return local ? INACTIVITY_TIMINGS.demo : INACTIVITY_TIMINGS.production;
}

export const live = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_KEY);
export const usesChallenge = live && CFG.REPORT_MODE === "edge";
export const acceptsPhotos = usesChallenge;
