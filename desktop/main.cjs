const { app, BrowserWindow, protocol, session, shell } = require("electron");
const { readFile } = require("node:fs/promises");
const { existsSync } = require("node:fs");
const { extname, join, resolve, sep } = require("node:path");

const APP_SCHEME = "ppfm";
const APP_HOST = "app";
const SAFE_EXTERNAL_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);
const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".geojson", "application/geo+json; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  [".woff2", "font/woff2"]
]);

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

function response(status, message) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}

function localAssetPath(requestUrl) {
  let url;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (url.protocol !== `${APP_SCHEME}:` || url.hostname !== APP_HOST || url.username || url.password || url.port) {
    return null;
  }

  const root = resolve(app.getAppPath(), "app");
  const relativePath = decodeURIComponent(url.pathname).replace(/^[/\\]+/, "");
  const candidate = resolve(root, relativePath);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) return null;
  return candidate;
}

async function serveLocalAsset(request) {
  const filePath = localAssetPath(request.url);
  if (!filePath) return response(403, "Blocked local resource.");
  if (!existsSync(filePath)) return response(404, "Local resource not found.");

  try {
    const bytes = await readFile(filePath);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": MIME_TYPES.get(extname(filePath).toLowerCase()) || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return response(500, "Could not read local resource.");
  }
}

function openExternalIfSafe(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (SAFE_EXTERNAL_PROTOCOLS.has(url.protocol)) void shell.openExternal(url.toString());
  } catch {
    // Invalid URLs are intentionally ignored.
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    title: "PPFM Map First — Practice only",
    icon: join(app.getAppPath(), "app", "icons", "icon-512.png"),
    autoHideMenuBar: true,
    backgroundColor: "#f5f3ec",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: false
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternalIfSafe(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`${APP_SCHEME}://${APP_HOST}/`)) {
      event.preventDefault();
      openExternalIfSafe(url);
    }
  });
  window.loadURL(`${APP_SCHEME}://${APP_HOST}/prototypes/deepseek-ui-concept.html`);
}

app.setAppUserModelId("com.ppfm.practice.desktop");
app.whenReady().then(() => {
  protocol.handle(APP_SCHEME, serveLocalAsset);

  // The practice desktop app needs no network, hardware, or location permission.
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    try {
      callback({ cancel: new URL(details.url).protocol !== `${APP_SCHEME}:` });
    } catch {
      callback({ cancel: true });
    }
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
