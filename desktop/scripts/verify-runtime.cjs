const { existsSync, readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const desktopRoot = resolve(__dirname, "..");

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  const packageJson = JSON.parse(readFileSync(join(desktopRoot, "package.json"), "utf8"));
  expect(packageJson.build?.appId === "com.ppfm.floodmap.desktop", "Desktop package must use the shared-service app ID.");
  expect(packageJson.build?.productName === "Puerto Princesa Flood Map", "Desktop product name must identify PPFM.");
  expect(packageJson.build?.win?.target?.[0]?.target === "portable", "Windows build must produce a portable executable.");
  expect(packageJson.build?.win?.target?.[0]?.arch?.includes("x64"), "Windows build must target x64.");
  expect(packageJson.build?.win?.icon === "build/icon.ico", "Windows package must use the shared PPFM flood-pin icon.");
  expect(packageJson.build?.files?.length === 1 && packageJson.build.files[0] === "main.cjs",
    "Desktop package must not embed a local report-data runtime.");
  expect(existsSync(join(desktopRoot, "build", "icon.ico")), "Windows package icon is missing.");

  const main = readFileSync(join(desktopRoot, "main.cjs"), "utf8");
  expect(main.includes('APP_ORIGIN = "https://flood-map-capstone.pages.dev"'), "Desktop must open the approved HTTPS PPFM origin.");
  expect(main.includes('APP_URL = `${APP_ORIGIN}/intro.html`'), "Desktop must begin with the approved hosted PPFM walkthrough.");
  expect(main.includes("nodeIntegration: false"), "Desktop window must not enable Node integration.");
  expect(main.includes("contextIsolation: true"), "Desktop window must isolate its renderer context.");
  expect(main.includes("sandbox: true"), "Desktop window must sandbox its renderer.");
  expect(main.includes("setPermissionRequestHandler"), "Desktop wrapper must explicitly gate permissions.");
  expect(main.includes("setPermissionCheckHandler"), "Desktop wrapper must check permission origin.");
  expect(main.includes("will-attach-webview"), "Desktop wrapper must block embedded webviews.");
  expect(main.includes("loadURL(APP_URL)"), "Desktop wrapper must load the shared web system.");
  expect(!main.includes("deepseek-ui-concept"), "Desktop must not load the retired local prototype.");

  process.stdout.write("Desktop live-wrapper verification passed.\n");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
