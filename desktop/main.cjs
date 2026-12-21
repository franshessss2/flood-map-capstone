const { app, BrowserWindow, session, shell } = require("electron");
const { join } = require("node:path");
const { PPFM_MODE } = require("./app/runtime-mode.cjs");

const APP_ORIGIN = "https://flood-map-capstone.pages.dev";
const APP_PATH = PPFM_MODE === "deployed" ? "/index.html#map" : "/maintenance.html";
const APP_URL = `${APP_ORIGIN}${APP_PATH}`;
const GEOLOCATION_PERMISSIONS = new Set(["geolocation"]);
const SAFE_EXTERNAL_PROTOCOLS = new Set(["https:", "mailto:", "tel:"]);

function parse(url) {
  try { return new URL(url); } catch { return null; }
}

function isAppUrl(url) {
  const parsed = parse(url);
  return parsed?.origin === APP_ORIGIN && parsed.protocol === "https:";
}

function safeExternalUrl(rawUrl) {
  const url = parse(rawUrl);
  if (!url || !SAFE_EXTERNAL_PROTOCOLS.has(url.protocol)) return null;
  // Credentials have no legitimate use in a public contact link. Reject them instead
  // of handing a deceptive URL such as trusted.example@other.example to the OS browser.
  if (url.protocol === "https:" && (url.username || url.password)) return null;
  return url;
}

function openExternalIfSafe(rawUrl) {
  const url = safeExternalUrl(rawUrl);
  if (url) void shell.openExternal(url.toString());
}

function permissionAllowed(webContents, permission, requestingOrigin) {
  if (!GEOLOCATION_PERMISSIONS.has(permission)) return false;
  const origin = parse(requestingOrigin)?.origin;
  return origin === APP_ORIGIN && isAppUrl(webContents.getURL());
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    title: "Puerto Princesa Flood Map",
    icon: join(app.getAppPath(), "build", "icon.ico"),
    autoHideMenuBar: true,
    backgroundColor: "#06251c",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: false,
      webviewTag: false
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternalIfSafe(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternalIfSafe(url);
    }
  });
  window.webContents.on("will-redirect", (event, url) => {
    if (!isAppUrl(url)) {
      // A remote redirect is not a deliberate desktop user action. Do not turn it
      // into a system-browser launch; the approved hosted app remains the only
      // navigable in-window origin.
      event.preventDefault();
    }
  });
  window.webContents.on("will-attach-webview", event => event.preventDefault());
  void window.loadURL(APP_URL);
}

app.setAppUserModelId("com.ppfm.floodmap.desktop");
app.whenReady().then(() => {
  const current = session.defaultSession;
  current.setPermissionRequestHandler((webContents, permission, callback, details) =>
    callback(permissionAllowed(webContents, permission, details?.requestingOrigin ?? webContents.getURL())));
  current.setPermissionCheckHandler((webContents, permission, requestingOrigin) =>
    permissionAllowed(webContents, permission, requestingOrigin));
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
