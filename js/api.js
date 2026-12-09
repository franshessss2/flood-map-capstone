import { CFG, D, live } from "./config.js";
import { loadScript } from "./dom.js";
import { cutoff, floodProneCells, groupCount } from "./domain.js";

const origin = CFG.SUPABASE_URL.replace(/\/$/, "");
const publicFields = "id,barangay,lat,lng,depth,note,photo_path,status,created_at,reviewed_at";
const reportFields = publicFields + ",reviewed_by,reject_reason";
const advisoryFields = "id,title,body,severity,expires_at,created_at,updated_at";
const pageSize = 250;
let sdkPromise;
let session = false;
const localEvents = new EventTarget();
const publicFreshness = new Map();

function rememberFreshness(key, response) {
  if (!key) return;
  const cachedAt = Number(response.headers.get("x-ppfm-cached-at"));
  publicFreshness.set(key, {
    cached: Number.isFinite(cachedAt) && cachedAt > 0,
    updatedAt: Number.isFinite(cachedAt) && cachedAt > 0 ? cachedAt : Date.now()
  });
}

function localRead(key) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function localWrite(key, rows) {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    throw new Error("Browser storage is full or unavailable. Try removing the photo.");
  }
}

async function adminSdk() {
  if (!sdkPromise) {
    sdkPromise = loadScript(new URL("../vendor/supabase/supabase.js", import.meta.url).href, () => Boolean(globalThis.supabase))
      .then(() => globalThis.supabase.createClient(origin, CFG.SUPABASE_KEY, {
        auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: true },
        realtime: { worker: false }
      })).catch(error => { sdkPromise = null; throw error; });
  }
  return sdkPromise;
}

export class RequestError extends Error {
  constructor(message, status, code, retryAfter) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

async function request(path, init = {}, allowPublicCache = false) {
  let response;
  try {
    response = await fetch(origin + path, {
      ...init,
      headers: { apikey: CFG.SUPABASE_KEY, ...init.headers },
      cache: allowPublicCache ? "default" : "no-store",
      signal: AbortSignal.timeout(18000)
    });
  } catch {
    throw new RequestError("The server could not be reached. Try again when connected.", 0, "network");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const retryAfter = Number(response.headers.get("retry-after"));
    throw new RequestError(body.error || body.message || "Request failed. Try again.", response.status, body.code, retryAfter);
  }
  return response;
}

async function publicRows(table, params, freshnessKey) {
  const rows = [];
  for (let offset = 0; ; ) {
    const query = new URLSearchParams({ ...params, limit: String(pageSize), offset: String(offset) });
    const response = await request("/rest/v1/" + table + "?" + query, { headers: { Prefer: "count=exact" } }, true);
    rememberFreshness(freshnessKey, response);
    const batch = await response.json();
    rows.push(...batch);
    offset += batch.length;
    const total = Number(response.headers.get("content-range")?.split("/").at(-1));
    if (!batch.length || (Number.isFinite(total) ? offset >= total : batch.length < pageSize)) return rows;
  }
}

function result({ data, error, count }) {
  if (error) throw new Error(error.message);
  return { data, count };
}

function matches(report, filters) {
  return (!filters.status || report.status === filters.status) &&
    (!filters.barangay || report.barangay.toLowerCase() === filters.barangay.toLowerCase()) &&
    (!filters.from || Date.parse(report.created_at) >= Date.parse(filters.from)) &&
    (!filters.to || Date.parse(report.created_at) < Date.parse(filters.to));
}

export function seedDemo() {
  if (live || localRead("ppfm").length || localStorage.getItem("ppfm-seeded")) return;
  // Original starter fixtures, presented only as synthetic practice records.
  const fixtures = [["San Manuel",9.7612,118.7421],["Sicsican",9.792,118.727],["Bancao-Bancao",9.733,118.748],["Mandaragat",9.748,118.751],["Tiniguiban",9.745,118.739],["San Pedro",9.755,118.733]];
  const weights = [6, 4, 1, 3, 2, 1];
  let state = 7;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  const rows = fixtures.flatMap(([barangay, lat, lng], index) => Array.from({ length: weights[index] }, () => ({
    id: crypto.randomUUID(), barangay, lat: lat + (random() - .5) * .004, lng: lng + (random() - .5) * .004,
    depth: Object.keys(D)[Math.floor(random() * 4)], note: "Synthetic practice report", photo: null,
    status: random() < .8 ? "verified" : "pending", created_at: new Date(Date.now() - random() * 60 * 86_400_000).toISOString()
  })));
  localWrite("ppfm", rows);
  localStorage.setItem("ppfm-seeded", "1");
}

export const API = {
  freshness(key) {
    return publicFreshness.get(key) ?? null;
  },

  async listPublic(bounds) {
    if (!live) return localRead("ppfm").filter(row => row.status === "verified" && (!bounds ||
      (row.lat >= bounds.south && row.lat <= bounds.north && row.lng >= bounds.west && row.lng <= bounds.east)));
    const params = { select: publicFields, status: "eq.verified", order: "created_at.desc,id.desc" };
    if (bounds) {
      params.and = `(lat.gte.${bounds.south},lat.lte.${bounds.north},lng.gte.${bounds.west},lng.lte.${bounds.east})`;
    }
    return publicRows("reports", params, "reports");
  },

  async proneCells() {
    if (!live) return floodProneCells(localRead("ppfm"));
    const params = new URLSearchParams({
      min_reports: String(CFG.PRONE_MIN), days: String(CFG.PRONE_DAYS), cell_size: String(CFG.CELL)
    });
    return request("/rest/v1/rpc/prone_cells?" + params, {}, true).then(response => {
      rememberFreshness("prone-cells", response);
      return response.json();
    });
  },

  async publicStats() {
    if (!live) {
      const rows = localRead("ppfm").filter(row => row.status === "verified");
      const recent = rows.filter(row => Date.parse(row.created_at) >= cutoff("month"));
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
      const dayKey = value => day.format(new Date(value));
      return {
        by_barangay: groupCount(recent, row => row.barangay).sort(([a], [b]) => a.localeCompare(b)),
        by_depth: groupCount(rows, row => row.depth).sort(([a], [b]) => a.localeCompare(b)),
        by_day: groupCount(rows, row => dayKey(row.created_at)).sort(([a], [b]) => a.localeCompare(b))
      };
    }
    return request("/rest/v1/rpc/public_stats", {}, true).then(response => {
      rememberFreshness("stats", response);
      return response.json();
    });
  },

  async add(report, token) {
    if (!live) {
      const rows = localRead("ppfm");
      if (rows.some(row => row.id === report.id)) return;
      const sameCell = (first, second) => Math.floor(first / .0009) === Math.floor(second / .0009);
      if (rows.some(row => Date.now() - Date.parse(row.created_at) < 900_000 &&
          row.depth === report.depth && sameCell(row.lat, report.lat) && sameCell(row.lng, report.lng))) {
        throw new RequestError("A report with the same depth was recently submitted nearby.", 409, "duplicate");
      }
      localWrite("ppfm", [{ ...report, status: "pending", created_at: new Date().toISOString() }, ...rows]);
      localEvents.dispatchEvent(new Event("new-report"));
      return;
    }
    const headers = { "Content-Type": "application/json" };
    if (CFG.REPORT_MODE === "direct") {
      const payload = { ...report };
      delete payload.photo;
      await request("/rest/v1/reports", { method: "POST", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify(payload) });
      return;
    }
    await request("/functions/v1/submit-report", {
      method: "POST", headers, body: JSON.stringify({ ...report, turnstile_token: token })
    });
  },

  async login(email, password) {
    if (!live) {
      if (password !== CFG.DEMO_ADMIN_PASSWORD) throw new Error("Wrong practice password.");
    } else {
      const sdk = await adminSdk();
      result(await sdk.auth.signInWithPassword({ email, password }));
      try {
        if (!result(await sdk.rpc("is_admin")).data) throw new Error("This account is outside the CDRRMO admin allowlist.");
      } catch (error) {
        await sdk.auth.signOut({ scope: "local" });
        throw error;
      }
    }
    session = true;
  },

  async logout() {
    session = false;
    if (live) {
      const sdk = await adminSdk();
      await sdk.auth.signOut({ scope: "local" });
    }
  },

  async metrics() {
    if (live) return (await request("/rest/v1/rpc/report_metrics", {}, true)).json();
    const reports = localRead("ppfm");
    const verified = reports.filter(row => row.status === "verified");
    const hours = verified.map(row => (Date.parse(row.reviewed_at) - Date.parse(row.created_at)) / 3_600_000)
      .filter(value => Number.isFinite(value) && value >= 0);
    return {
      total: reports.length, verified: verified.length, reviewed: hours.length,
      average_hours: hours.length ? hours.reduce((sum, value) => sum + value, 0) / hours.length : null
    };
  },

  async listAdmin(filters = {}, offset = 0, limit = 25) {
    if (!session) throw new Error("Log in to review reports.");
    if (!live) {
      const rows = localRead("ppfm").filter(row => matches(row, filters))
        .sort((first, second) => second.created_at.localeCompare(first.created_at) || second.id.localeCompare(first.id));
      return { rows: rows.slice(offset, offset + limit), count: rows.length };
    }
    const sdk = await adminSdk();
    let query = sdk.from("reports").select(reportFields, { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + limit - 1);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.barangay) query = query.ilike("barangay", filters.barangay);
    if (filters.from) query = query.gte("created_at", filters.from);
    if (filters.to) query = query.lt("created_at", filters.to);
    const { data, count } = result(await query);
    return { rows: data, count };
  },

  async adminCounts() {
    const statuses = ["pending", "verified", "rejected"];
    if (!live) {
      const rows = localRead("ppfm");
      return statuses.map(status => rows.filter(row => row.status === status).length);
    }
    const sdk = await adminSdk();
    return Promise.all(statuses.map(async status =>
      result(await sdk.from("reports").select("id", { count: "exact", head: true }).eq("status", status)).count));
  },

  async review(ids, status, reason) {
    if (!session) throw new Error("Log in to review reports.");
    if (live) {
      const sdk = await adminSdk();
      return result(await sdk.rpc("review_reports", { report_ids: ids, new_status: status, reason })).data;
    }
    const rows = localRead("ppfm");
    let changed = 0;
    localWrite("ppfm", rows.map(row => {
      if (!ids.includes(row.id) || row.status !== "pending") return row;
      changed++;
      return { ...row, status, reviewed_by: "Practice admin", reviewed_at: new Date().toISOString(), reject_reason: reason };
    }));
    return changed;
  },

  async subscribe(onNew, onStatus) {
    if (!live) {
      const listener = event => {
        if (event.key !== "ppfm") return;
        const previous = new Set(JSON.parse(event.oldValue ?? "[]").map(row => row.id));
        for (const row of localRead("ppfm")) {
          if (row.status === "pending" && !previous.has(row.id)) onNew(new Event("new-report"));
        }
      };
      addEventListener("storage", listener);
      localEvents.addEventListener("new-report", onNew);
      return () => {
        removeEventListener("storage", listener);
        localEvents.removeEventListener("new-report", onNew);
      };
    }
    const sdk = await adminSdk();
    const channel = sdk.channel("admin-report-intake")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reports", filter: "status=eq.pending" }, onNew)
      .subscribe(onStatus);
    return () => sdk.removeChannel(channel);
  },

  async advisories(admin = false) {
    const active = row => Date.parse(row.expires_at) > Date.now();
    if (!live) return localRead("ppfm-advisories").filter(row => admin || active(row));
    if (!admin) return (await publicRows("advisories", { select: advisoryFields, order: "created_at.desc,id.desc" }, "advisories")).filter(active);
    const sdk = await adminSdk();
    const rows = [];
    for (let offset = 0; ; ) {
      const { data, count } = result(await sdk.from("advisories").select(advisoryFields, { count: "exact" })
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + pageSize - 1));
      rows.push(...data);
      offset += data.length;
      if (!data.length || offset >= count) return rows;
    }
  },

  async saveAdvisory(id, fields) {
    if (!session) throw new Error("Log in to manage advisories.");
    if (!live) {
      const now = new Date().toISOString();
      const rows = localRead("ppfm-advisories");
      const updated = id ? rows.map(row => row.id === id ? { ...row, ...fields, updated_at: now } : row)
        : [{ ...fields, id: crypto.randomUUID(), created_at: now, updated_at: now }, ...rows];
      localWrite("ppfm-advisories", updated);
      return;
    }
    const sdk = await adminSdk();
    result(await (id ? sdk.from("advisories").update(fields).eq("id", id) : sdk.from("advisories").insert(fields))
      .select("id").single());
  },

  async deleteAdvisory(id) {
    if (!session) throw new Error("Log in to manage advisories.");
    if (!live) {
      localWrite("ppfm-advisories", localRead("ppfm-advisories").filter(row => row.id !== id));
      return;
    }
    const sdk = await adminSdk();
    result(await sdk.from("advisories").delete().eq("id", id).select("id").single());
  },

  async photo(report, admin = false) {
    if (!live) {
      return typeof report.photo === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(report.photo)
        && report.photo.length < 700_000 ? report.photo : null;
    }
    if (!report.photo_path || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/i.test(report.photo_path)) return null;
    let photo;
    if (admin) {
      const sdk = await adminSdk();
      photo = result(await sdk.storage.from("report-photos").download(report.photo_path, {}, { cache: "no-store" })).data;
    } else {
      photo = await (await request("/storage/v1/object/authenticated/report-photos/" + report.photo_path)).blob();
    }
    return photo.type === "image/jpeg" && photo.size <= CFG.MAX_PHOTO_BYTES ? URL.createObjectURL(photo) : null;
  }
};
