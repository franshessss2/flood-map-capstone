import { copyFile, cp, lstat, mkdir, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const files = ["index.html", "intro.html", "maintenance.html", "_headers", "manifest.webmanifest", "sw.js"];
const directories = ["css", "js", "data", "icons", "vendor"];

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

export async function publish(source = fileURLToPath(new URL("../", import.meta.url))) {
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("Published static files to " + await publish());
}
