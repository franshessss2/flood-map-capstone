const { rm } = require("node:fs/promises");
const { join, resolve } = require("node:path");

// Version 1.0 is a thin, live HTTPS wrapper. Remove the retired packaged prototype
// directory so a desktop build cannot carry browser-local sample reports or boundaries.
const desktopRoot = resolve(__dirname, "..");
const runtimeRoot = join(desktopRoot, "app");

rm(runtimeRoot, { recursive: true, force: true }).then(() => {
  process.stdout.write("Prepared the live PPFM desktop wrapper.\n");
}).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
