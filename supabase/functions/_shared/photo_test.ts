import assert from "node:assert/strict";
// deno-lint-ignore no-import-prefix
import jpeg from "npm:jpeg-js@0.4.4";
import { sanitizePhoto } from "./photo.ts";

function fixture(width: number, height: number) {
  const data = new Uint8Array(width * height * 4).fill(167);
  const bytes = jpeg.encode({ data, width, height, comments: ["synthetic location metadata"] }).data;
  return `data:image/jpeg;base64,${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}`;
}

Deno.test("JPEG re-encoding retains pixels and dimensions while discarding metadata", () => {
  const photo = fixture(800, 3);
  const original = jpeg.decode(Uint8Array.from(atob(photo.split(",")[1]), (byte) => byte.charCodeAt(0)), {
    useTArray: true,
  });
  assert.equal(original.comments?.[0], "synthetic location metadata");
  const sanitized = jpeg.decode(sanitizePhoto(photo), { useTArray: true });
  assert.equal(sanitized.width, 800);
  assert.equal(sanitized.height, 3);
  assert.equal(sanitized.comments, undefined);
  assert.ok(sanitized.data[0] > 155 && sanitized.data[0] < 180);
});

Deno.test("photo intake rejects malformed bytes and over-limit dimensions", () => {
  assert.throws(() => sanitizePhoto("data:image/jpeg;base64,PHN2Zy8+"), { code: "invalid_photo" });
  assert.throws(() => sanitizePhoto("data:image/jpeg;base64,/9j/2Q=="), { code: "invalid_photo" });
  assert.throws(() => sanitizePhoto(fixture(801, 2)), { code: "invalid_photo" });
});
