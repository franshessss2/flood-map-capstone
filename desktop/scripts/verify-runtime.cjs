const { existsSync, readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const desktopRoot = resolve(__dirname, "..");
const runtimeRoot = join(desktopRoot, "app");
const requiredFiles = [
  "prototypes/deepseek-ui-concept.html",
  "data/puerto-princesa-barangays.geojson",
  "data/BOUNDARIES.md",
  "icons/icon-512.png",
  "vendor/leaflet/leaflet.css",
  "vendor/leaflet/leaflet.js",
  "vendor/leaflet/images/marker-icon.png"
];

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  const packageJson = JSON.parse(readFileSync(join(desktopRoot, "package.json"), "utf8"));
  expect(packageJson.build?.appId === "com.ppfm.practice.desktop", "Desktop package must use the practice-only app ID.");
  expect(packageJson.build?.win?.target?.[0]?.target === "portable", "Windows build must produce a portable executable.");
  expect(packageJson.build?.win?.target?.[0]?.arch?.includes("x64"), "Windows build must target x64.");
  expect(packageJson.build?.win?.icon === "build/icon.ico", "Windows package must use the shared PPFM flood-pin icon.");
  expect(existsSync(join(desktopRoot, "build", "icon.ico")), "Windows package icon is missing.");

  for (const file of requiredFiles) {
    expect(existsSync(join(runtimeRoot, file)), `Missing packaged runtime file: ${file}`);
  }

  const html = readFileSync(join(runtimeRoot, "prototypes/deepseek-ui-concept.html"), "utf8");
  expect(html.includes("../vendor/leaflet/leaflet.js"), "Desktop page must use the vendored Leaflet script.");
  expect(html.includes("../data/puerto-princesa-barangays.geojson"), "Desktop page must use local barangay boundaries.");

  const main = readFileSync(join(desktopRoot, "main.cjs"), "utf8");
  expect(main.includes("nodeIntegration: false"), "Desktop window must not enable Node integration.");
  expect(main.includes("contextIsolation: true"), "Desktop window must isolate its renderer context.");
  expect(main.includes("setPermissionRequestHandler"), "Desktop app must explicitly deny browser permissions.");
  expect(main.includes("protocol.handle"), "Desktop app must serve its local application protocol.");
  expect(main.includes("\"icons\", \"icon-512.png\""), "Desktop window must use the shared PPFM flood-pin icon.");

  process.stdout.write(`Desktop runtime verification passed (${requiredFiles.length} required files).\n`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
