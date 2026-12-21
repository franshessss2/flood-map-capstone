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
  expect(packageJson.build?.files?.length === 2 && packageJson.build.files.includes("main.cjs") && packageJson.build.files.includes("app/runtime-mode.cjs"),
    "Desktop package must include only the wrapper and its generated mode descriptor.");
  expect(existsSync(join(desktopRoot, "build", "icon.ico")), "Windows package icon is missing.");

  const modePath = join(desktopRoot, "app", "runtime-mode.cjs");
  expect(existsSync(modePath), "Desktop runtime mode is missing; run prepare:runtime first.");
  const runtimeMode = require(modePath).PPFM_MODE;
  expect(runtimeMode === "maintenance" || runtimeMode === "deployed", "Desktop runtime mode is invalid.");

  const main = readFileSync(join(desktopRoot, "main.cjs"), "utf8");
  expect(main.includes('APP_ORIGIN = "https://flood-map-capstone.pages.dev"'), "Desktop must open the approved HTTPS PPFM origin.");
  expect(main.includes('require("./app/runtime-mode.cjs")'), "Desktop must use the generated build mode descriptor.");
  expect(main.includes('APP_PATH = PPFM_MODE === "deployed" ? "/index.html#map" : "/maintenance.html"'), "Desktop must support both approved startup modes.");
  expect(main.includes("nodeIntegration: false"), "Desktop window must not enable Node integration.");
  expect(main.includes("contextIsolation: true"), "Desktop window must isolate its renderer context.");
  expect(main.includes("sandbox: true"), "Desktop window must sandbox its renderer.");
  expect(main.includes("setPermissionRequestHandler"), "Desktop wrapper must explicitly gate permissions.");
  expect(main.includes("setPermissionCheckHandler"), "Desktop wrapper must check permission origin.");
  expect(main.includes("will-attach-webview"), "Desktop wrapper must block embedded webviews.");
  expect(main.includes("loadURL(APP_URL)"), "Desktop wrapper must load the shared web system.");

  process.stdout.write(`Desktop live-wrapper verification passed in ${runtimeMode} mode.\n`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
