import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MAX_SOURCE_IMAGE_PIXELS, isSourceImageWithinLimit, sourceImageDimensions, sourceImagePixelCount } from "../../js/photo.js";

function jpeg(width, height) {
  return new Uint8Array([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08,
    height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
    0xff, 0xd9
  ]);
}

function png(width, height) {
  return new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10,
    0, 0, 0, 13, 73, 72, 68, 82,
    width >>> 24, width >>> 16 & 0xff, width >>> 8 & 0xff, width & 0xff,
    height >>> 24, height >>> 16 & 0xff, height >>> 8 & 0xff, height & 0xff
  ]);
}

function webpExtended(width, height) {
  const widthMinusOne = width - 1;
  const heightMinusOne = height - 1;
  return new Uint8Array([
    82, 73, 70, 70, 22, 0, 0, 0, 87, 69, 66, 80,
    86, 80, 56, 88, 10, 0, 0, 0, 0, 0, 0, 0,
    widthMinusOne & 0xff, widthMinusOne >>> 8 & 0xff, widthMinusOne >>> 16 & 0xff,
    heightMinusOne & 0xff, heightMinusOne >>> 8 & 0xff, heightMinusOne >>> 16 & 0xff
  ]);
}

test("reads JPEG, PNG and WebP dimensions before browser image decoding", () => {
  assert.deepEqual(sourceImageDimensions(jpeg(4000, 3000)), { width: 4000, height: 3000 });
  assert.deepEqual(sourceImageDimensions(png(800, 600)), { width: 800, height: 600 });
  assert.deepEqual(sourceImageDimensions(webpExtended(4032, 3024)), { width: 4032, height: 3024 });
  assert.equal(sourceImageDimensions(new Uint8Array([0, 1, 2, 3])), null);
});

test("accepts a normal source photo but rejects an image bomb before decode", () => {
  assert.equal(sourceImagePixelCount({ width: 4000, height: 4000 }), 16_000_000);
  assert.equal(sourceImagePixelCount({ width: 2 ** 32, height: 2 ** 32 }), null);
  assert.equal(isSourceImageWithinLimit({ width: 4000, height: 4000 }), true);
  assert.equal(isSourceImageWithinLimit({ width: 4001, height: 4000 }), false);
  assert.equal(MAX_SOURCE_IMAGE_PIXELS, 16_000_000);
});

test("report intake validates a selected source image before previewing or decoding it", async () => {
  const [report, html] = await Promise.all([
    readFile(new URL("../../js/report.js", import.meta.url), "utf8"),
    readFile(new URL("../../index.html", import.meta.url), "utf8")
  ]);
  assert.match(report, /async function inspectPhotoSource\(file\)/);
  assert.match(report, /function readFileBytes\(file\)/);
  assert.match(report, /typeof file\?\.arrayBuffer === "function"/);
  assert.match(report, /reader\.readAsArrayBuffer\(file\)/);
  assert.match(report, /sourceImageDimensions\(await readFileBytes\(file\)\)/);
  assert.match(report, /if \(!sourceDimensions\) throw new Error\("The selected image could not be opened\."\)/);
  assert.match(report, /if \(!isSourceImageWithinLimit\(sourceDimensions\)\)/);
  assert.match(report, /if \(!isSourceImageWithinLimit\(\{ width: image\.width, height: image\.height \}\)\)/);
  assert.match(report, /const source = URL\.createObjectURL\(file\)/);
  assert.match(report, /typeof image\.decode === "function"/);
  assert.match(report, /image\.onload = \(\) => \{ clearHandlers\(\); resolve\(\); \}/);
  assert.ok(report.indexOf("sourceImageDimensions") < report.indexOf("new Image()"));
  assert.match(report, /\$\("#fp"\)\.onchange = async \(\) => \{[\s\S]*?await inspectPhotoSource\(file\);[\s\S]*?photoPreview = URL\.createObjectURL\(file\);/);
  assert.match(report, /\$\("#fp"\)\.value = "";[\s\S]*?if \(activeStep === 3 && !form\.hidden\) updateSummary\(\);/);
  assert.match(html, /JPEG, PNG, or WebP up to 12 MB and 16 megapixels\./);
});
