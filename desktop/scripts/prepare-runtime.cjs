const { cp, mkdir, rm } = require("node:fs/promises");
const { existsSync } = require("node:fs");
const { join, resolve } = require("node:path");

const repositoryRoot = resolve(__dirname, "..", "..");
const desktopRoot = resolve(__dirname, "..");
const runtimeRoot = join(desktopRoot, "app");

const entries = [
  [join(repositoryRoot, "prototypes", "deepseek-ui-concept.html"), join(runtimeRoot, "prototypes", "deepseek-ui-concept.html")],
  [join(repositoryRoot, "data", "puerto-princesa-barangays.geojson"), join(runtimeRoot, "data", "puerto-princesa-barangays.geojson")],
  [join(repositoryRoot, "data", "BOUNDARIES.md"), join(runtimeRoot, "data", "BOUNDARIES.md")],
  [join(repositoryRoot, "icons", "icon-512.png"), join(runtimeRoot, "icons", "icon-512.png")],
  [join(repositoryRoot, "vendor", "leaflet"), join(runtimeRoot, "vendor", "leaflet")]
];

async function main() {
  for (const [source] of entries) {
    if (!existsSync(source)) throw new Error(`Required desktop source is missing: ${source}`);
  }

  await rm(runtimeRoot, { recursive: true, force: true });
  await mkdir(runtimeRoot, { recursive: true });
  for (const [source, destination] of entries) {
    await mkdir(resolve(destination, ".."), { recursive: true });
    await cp(source, destination, { recursive: true, force: true });
  }

  process.stdout.write(`Prepared local desktop runtime at ${runtimeRoot}\n`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
