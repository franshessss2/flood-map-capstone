import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const root = new URL("../", import.meta.url);
const types = new Map([
  [".css", "text/css; charset=utf-8"],
  [".geojson", "application/geo+json; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".woff2", "font/woff2"]
]);
const route = /^\/(?:map|index\.html|intro\.html|maintenance\.html|runtime-mode\.json|(?:manifest\.(?:webmanifest|json)|sw\.js|service-worker\.js|favicon\.ico)|(?:css|js|data|vendor|icons)\/(?:[\w-]+\/)*[\w.-]+)$/;
const localMockRoute = /^\/local\/admin-mock\.(?:html|css|js)$/;

const args = process.argv.slice(2);
const localEntry = process.env.PPFM_LOCAL_ENTRY === "admin-mock" ? "/local/admin-mock.html" : null;
const port = args.length === 0 ? 4173 : Number(args[1]);
if (args.length && (args.length !== 2 || args[0] !== "--port" ||
    !Number.isInteger(port) || port < 1 || port > 65_535)) {
  console.error("Usage: node scripts/serve.mjs [--port PORT]");
  process.exit(1);
}

const headersFile = await readFile(new URL("_headers", root), "utf8").catch(error => {
  if (error.code !== "ENOENT") throw error;
  return "";
});
const defaultHeaders = { "X-Content-Type-Options": "nosniff" };
// This server is the local preview. Never let a browser reuse a previous response, so an
// edited file shows up on a normal reload instead of needing a hard refresh.
let matchAll = false;
for (const line of headersFile.split(/\r?\n/)) {
  if (!line.trim() || line.trimStart().startsWith("#")) continue;
  if (!/^\s/.test(line)) {
    matchAll = line.trim() === "/*";
    continue;
  }
  const header = line.trim().match(/^([\w-]+):\s*(.+)$/);
  if (matchAll && header) defaultHeaders[header[1]] = header[2];
}

async function notFound(response, method) {
  const bytes = Buffer.from("That page could not be found.");
  response.writeHead(404, {
    ...defaultHeaders,
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": bytes.length,
    "Cache-Control": "no-store"
  }).end(method === "HEAD" ? undefined : bytes);
}

const server = createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }

  const requestUrl = new URL(request.url, "http://127.0.0.1");
  const path = requestUrl.pathname;
  if (path === "/map/") {
    response.writeHead(308, { Location: "/map" }).end();
    return;
  }
  const mockEntryPath = localEntry && new Set(["/", "/admin", "/admin-mock"]).has(path);
  const asset = mockEntryPath ? localEntry : (path === "/" || path === "/map" ? "/index.html" : path);
  const type = types.get(extname(asset));
  const allowedAsset = route.test(asset) || (localEntry && localMockRoute.test(asset));
  if (!type || !allowedAsset || asset.split("/").some(segment => segment.startsWith("."))) {
    await notFound(response, request.method);
    return;
  }

  try {
    const bytes = await readFile(new URL(asset.slice(1), root));
    response.writeHead(200, {
      ...defaultHeaders,
      "Content-Type": type,
      "Content-Length": bytes.length,
      "Cache-Control": "no-store"
    }).end(request.method === "HEAD" ? undefined : bytes);
  } catch (error) {
    if (!["ENOENT", "EISDIR"].includes(error.code)) console.error(error);
    await notFound(response, request.method);
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Flood Map is listening on 0.0.0.0:${port}. Open the workspace preview to view it.`);
});
