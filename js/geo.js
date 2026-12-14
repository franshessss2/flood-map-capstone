import { timeoutSignal } from "./dom.js";

// Philippine Statistics Authority PSGC, City of Puerto Princesa (1731500000).
export const BARANGAYS = Object.freeze([
  "Babuyan", "Bacungan", "Bagong Bayan", "Bagong Pag-Asa", "Bagong Sikat", "Bagong Silang",
  "Bahile", "Bancao-bancao", "Binduyan", "Buenavista", "Cabayugan", "Concepcion", "Inagawan",
  "Inagawan Sub-Colony", "Irawan", "Iwahig", "Kalipay", "Kamuning", "Langogan", "Liwanag",
  "Lucbuan", "Luzviminda", "Mabuhay", "Macarascas", "Magkakaibigan", "Maligaya", "Manalo",
  "Mandaragat", "Manggahan", "Mangingisda", "Maningning", "Maoyon", "Marufinas", "Maruyogon",
  "Masigla", "Masikap", "Masipag", "Matahimik", "Matiyaga", "Maunlad", "Milagrosa", "Model",
  "Montible", "Napsan", "New Panggangan", "Pagkakaisa", "Princesa", "Salvacion", "San Jose",
  "San Manuel", "San Miguel", "San Pedro", "San Rafael", "Santa Cruz", "Santa Lourdes",
  "Santa Lucia", "Santa Monica", "Seaside", "Sicsican", "Simpocan", "Tagabinit",
  "Tagburos", "Tagumpay", "Tanabag", "Tanglaw", "Tiniguiban"
]);

const boundaryUrl = new URL("../data/puerto-princesa-barangays.geojson", import.meta.url);
const manualOnly = { names: BARANGAYS, areas: [], features: [] };
let boundaryRequest;

function indexBarangays(geojson) {
  if (geojson.type !== "FeatureCollection" || geojson.features?.length !== BARANGAYS.length) {
    throw new Error("Incomplete barangay boundaries.");
  }
  const areas = geojson.features.map(({ properties, geometry }) => {
    const name = properties?.name;
    if (!BARANGAYS.includes(name) || !["Polygon", "MultiPolygon"].includes(geometry?.type)) {
      throw new Error("Unexpected barangay boundary.");
    }
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    return {
      name,
      polygons: polygons.map(rings => {
        const bounds = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [x, y] of rings[0]) {
          bounds[0] = Math.min(bounds[0], x);
          bounds[1] = Math.min(bounds[1], y);
          bounds[2] = Math.max(bounds[2], x);
          bounds[3] = Math.max(bounds[3], y);
        }
        return { bounds, rings };
      })
    };
  });
  if (new Set(areas.map(area => area.name)).size !== BARANGAYS.length) {
    throw new Error("Duplicate barangay boundaries.");
  }
  return { names: BARANGAYS, areas, features: geojson.features };
}

export function loadBarangays() {
  boundaryRequest ??= fetch(boundaryUrl, { signal: timeoutSignal(8000) })
    .then(response => {
      if (!response.ok) throw new Error("Barangay boundaries unavailable.");
      return response.json();
    })
    .then(indexBarangays)
    .catch(() => {
      boundaryRequest = undefined;
      return manualOnly;
    });
  return boundaryRequest;
}

function ringContains(x, y, ring) {
  let inside = false;
  for (let i = 0, previous = ring.length - 1; i < ring.length; previous = i++) {
    const [ax, ay] = ring[previous];
    const [bx, by] = ring[i];
    if (ax === bx && ay === by) continue;
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    if (Math.abs(cross) < 1e-14 &&
        x >= Math.min(ax, bx) && x <= Math.max(ax, bx) &&
        y >= Math.min(ay, by) && y <= Math.max(ay, by)) return 0;
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) inside = !inside;
  }
  return inside ? 1 : -1;
}

function polygonContains(x, y, { bounds, rings }) {
  if (x < bounds[0] || y < bounds[1] || x > bounds[2] || y > bounds[3]) return false;
  if (ringContains(x, y, rings[0]) < 0) return false;
  return rings.slice(1).every(hole => ringContains(x, y, hole) <= 0);
}

export function lookupBarangay(dataset, lat, lng) {
  if (!dataset || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const matches = dataset.areas.filter(area =>
    area.polygons.some(polygon => polygonContains(lng, lat, polygon)));
  // At a shared boundary or overlap, let the resident confirm the barangay.
  return matches.length === 1 ? matches[0].name : null;
}
