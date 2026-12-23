import { copyFile, cp, lstat, mkdir, mkdtemp, realpath, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const files = ["index.html", "intro.html", "maintenance.html", "_headers", "manifest.webmanifest", "sw.js"];
const directories = ["css", "js", "data", "icons", "vendor"];
const MODES = new Set(["maintenance", "deployed"]);
const maintenanceRedirects = [
  "/ /maintenance.html?return=map 302",
  "/index.html /maintenance.html?return=map 302",
  "/intro.html /maintenance.html?return=intro 302",
  "/intro /maintenance.html?return=intro 302",
  "/map/ /map 308",
  "/map /maintenance.html?return=map 302",
  "/report /maintenance.html?return=map 302",
  "/stats /maintenance.html?return=map 302",
  "/advisories /maintenance.html?return=map 302",
  "/admin /maintenance.html?return=map 302"
].join("\n") + "\n";
const deployedRedirects = [
  "/map/ /map 308",
  "/map /index.html 200"
].join("\n") + "\n";

export function resolveMode(mode = "maintenance") {
  const normalized = String(mode).trim().toLowerCase();
  if (!MODES.has(normalized)) {
    throw new Error(`PPFM_MODE must be either maintenance or deployed; received: ${mode}`);
  }
  return normalized;
}

async function assetType(path) {
  const info = await lstat(path);
  if (info.isSymbolicLink() || (!info.isFile() && !info.isDirectory())) {
    throw new Error("Unsupported publish asset: " + path);
  }
  return info;
}

async function keepAsset(path) {
  const name = basename(path);
  if (name.startsWith(".") || name === "node_modules" || name === "config.local.js") return false;
  await assetType(path);
  return true;
}

async function applyWebMode(destination, mode) {
  await writeFile(join(destination, "runtime-mode.json"), `${JSON.stringify({ mode }, null, 2)}\n`);
  await writeFile(join(destination, "_redirects"), mode === "maintenance" ? maintenanceRedirects : deployedRedirects);

  if (mode !== "deployed") return;

  const manifestPath = join(destination, "manifest.webmanifest");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.start_url = "./map";
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

export async function publish(source = fileURLToPath(new URL("../", import.meta.url)), { mode = "maintenance" } = {}) {
  const resolvedMode = resolveMode(mode);
  const root = await realpath(source);
  const destination = join(root, "publish");
  const work = await mkdtemp(join(root, ".publish-"));
  const next = join(work, "next");
  const previous = join(work, "previous");
  let restorePrevious = false;

  try {
    await mkdir(next);
    for (const name of files) {
      const path = join(root, name);
      if (!(await assetType(path)).isFile()) throw new Error("Expected static file: " + name);
      await copyFile(path, join(next, name));
    }
    for (const name of directories) {
      const path = join(root, name);
      if (!(await assetType(path)).isDirectory()) throw new Error("Expected static directory: " + name);
      await cp(path, join(next, name), { recursive: true, filter: keepAsset });
    }
    await applyWebMode(next, resolvedMode);
    await writeFile(join(next, ".nojekyll"), "");

    const existing = await lstat(destination).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (existing) {
      if (!existing.isDirectory()) throw new Error("Publish destination must be a real directory.");
      await rename(destination, previous);
      restorePrevious = true;
    }
    await rename(next, destination);
    restorePrevious = false;
    return destination;
  } finally {
    if (restorePrevious) await rename(previous, destination);
    await rm(work, { recursive: true, force: true });
  }
}

function commandMode() {
  const modeArgument = process.argv.find(argument => argument.startsWith("--mode="));
  return resolveMode(modeArgument ? modeArgument.slice("--mode=".length) : process.env.PPFM_MODE ?? "maintenance");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = commandMode();
  console.log(`Published ${mode} static files to ${await publish(undefined, { mode })}`);
}
