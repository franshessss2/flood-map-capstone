const { mkdir, rm, writeFile } = require("node:fs/promises");
const { join, resolve } = require("node:path");

const desktopRoot = resolve(__dirname, "..");
const runtimeRoot = join(desktopRoot, "app");
const validModes = new Set(["maintenance", "deployed"]);

function requestedMode() {
  const modeArgument = process.argv.find(argument => argument.startsWith("--mode="));
  return modeArgument ? modeArgument.slice("--mode=".length) : process.env.PPFM_MODE ?? "maintenance";
}

const mode = requestedMode().trim().toLowerCase();
if (!validModes.has(mode)) {
  console.error(`PPFM_MODE must be either maintenance or deployed; received: ${mode}`);
  process.exit(1);
}

// Version 1.0 is a thin, live HTTPS wrapper. Remove the retired packaged prototype
// directory so a desktop build cannot carry browser-local sample reports or boundaries.
rm(runtimeRoot, { recursive: true, force: true })
  .then(() => mkdir(runtimeRoot, { recursive: true }))
  .then(() => writeFile(
    join(runtimeRoot, "runtime-mode.cjs"),
    `module.exports = Object.freeze({ PPFM_MODE: ${JSON.stringify(mode)} });\n`
  ))
  .then(() => process.stdout.write(`Prepared the live PPFM desktop wrapper in ${mode} mode.\n`))
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
