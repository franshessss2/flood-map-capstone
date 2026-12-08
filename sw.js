import { CFG } from "./js/config.js";

const scope = new URL(self.registration.scope);
const version = "v7";
const prefix = `ppfm:${scope.pathname}:`;
const shellCache = `${prefix}shell-${version}`;
const dataCache = `${prefix}data-${version}`;
const index = new URL("./index.html", scope).href;
const boundaries = new URL("./data/puerto-princesa-barangays.geojson", scope).href;
const shell = new Set([
  "./index.html", "./404.html", "./manifest.webmanifest", "./css/tokens.css", "./css/styles.css",
  "./css/fonts/PublicSans-Variable.woff2",
  "./js/app.js", "./js/api.js", "./js/config.js", "./js/dom.js", "./js/domain.js", "./js/i18n.js",
  "./js/map.js", "./js/report.js", "./js/admin.js", "./js/stats.js",
  "./js/advisories.js", "./js/geo.js", "./js/queue.js", "./js/identity.js", "./js/home.js",
  "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css",
  "./vendor/leaflet/images/marker-icon.png", "./vendor/leaflet/images/marker-icon-2x.png",
  "./vendor/leaflet/images/marker-shadow.png", "./vendor/leaflet/images/layers.png",
  "./vendor/leaflet/images/layers-2x.png", "./vendor/supabase/supabase.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png"
].map(path => new URL(path, scope).href).concat(boundaries));

const dataTTL = new Map([
  ["/rest/v1/advisories", 15 * 60 * 1000],
  ["/rest/v1/reports", 60 * 60 * 1000],
  ["/rest/v1/rpc/prone_cells", 60 * 60 * 1000],
  ["/rest/v1/rpc/public_stats", 60 * 60 * 1000],
  ["/rest/v1/rpc/report_metrics", 60 * 60 * 1000]
]);
const service = CFG.SUPABASE_URL ? new URL(CFG.SUPABASE_URL) : null;
const maxSnapshots = 32;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(shellCache).then(cache =>
    cache.addAll([...shell].map(url => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== shellCache && key !== dataCache)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

async function shellResponse(url) {
  const cached = await caches.match(url, { cacheName: shellCache }).catch(() => undefined);
  return cached ?? fetch(url);
}

async function boundaryResponse(request) {
  const cache = await caches.open(shellCache).catch(() => undefined);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(5000) });
    if (response.ok && !response.redirected) {
      await cache?.put(boundaries, response.clone()).catch(() => {});
      return response;
    }
    return await cache?.match(boundaries).catch(() => undefined) ?? response;
  } catch (error) {
    const fallback = await cache?.match(boundaries).catch(() => undefined);
    if (!fallback) throw error;
    return fallback;
  }
}

function publicRead(request, url) {
  if (!service || url.origin !== service.origin || !dataTTL.has(url.pathname)) return false;
  if (request.headers.has("Authorization") || request.headers.get("apikey") !== CFG.SUPABASE_KEY ||
      request.headers.has("Range") || request.credentials === "include") return false;
  return url.pathname !== "/rest/v1/reports" || url.searchParams.get("status") === "eq.verified";
}

async function rememberSnapshot(cache, request, response) {
  const snapshot = response.clone();
  const headers = new Headers(snapshot.headers);
  headers.set("x-ppfm-cached-at", String(Date.now()));
  headers.set("x-ppfm-original-status", String(snapshot.status));
  // Cache Storage rejects HTTP 206. The request URL includes the PostgREST page's limit and offset.
  await cache.put(request, new Response(snapshot.body, { headers }));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maxSnapshots))
    .map(key => cache.delete(key)));
}

async function publicResponse(request, ttl) {
  const cache = await caches.open(dataCache).catch(() => undefined);
  try {
    const response = await fetch(request, { credentials: "omit", cache: "no-store",
      signal: AbortSignal.timeout(6000) });
    if (cache && [200, 206].includes(response.status) && !response.redirected &&
        response.headers.get("content-type")?.includes("json")) {
      await rememberSnapshot(cache, request, response).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await cache?.match(request).catch(() => undefined);
    if (cached && Date.now() - Number(cached.headers.get("x-ppfm-cached-at")) <= ttl) {
      return new Response(cached.body, {
        headers: cached.headers,
        status: Number(cached.headers.get("x-ppfm-original-status"))
      });
    }
    if (cached) await cache.delete(request).catch(() => {});
    throw error;
  }
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === scope.origin &&
      (url.pathname === scope.pathname || url.pathname === new URL(index).pathname)) {
    event.respondWith(shellResponse(index));
  } else if (url.href === boundaries) {
    event.respondWith(boundaryResponse(request));
  } else if (shell.has(url.href) && url.origin === scope.origin) {
    event.respondWith(shellResponse(url.href));
  } else if (publicRead(request, url)) {
    event.respondWith(publicResponse(request, dataTTL.get(url.pathname)));
  }
});
