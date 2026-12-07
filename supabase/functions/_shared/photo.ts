// Supabase bundles the pinned specifier when it deploys the individual function.
// deno-lint-ignore no-import-prefix
import jpeg from "npm:jpeg-js@0.4.4";
import { HttpError } from "./http.ts";

const photoLimit = 500_000;
const dimensionLimit = 800;
const base64Limit = Math.ceil(photoLimit / 3) * 4;
const photoPrefix = "data:image/jpeg;base64,";

export function acceptedPhotoField(photo: unknown): photo is string {
  return typeof photo === "string" && photo.startsWith(photoPrefix) &&
    photo.length <= photoPrefix.length + base64Limit;
}

export function sanitizePhoto(photo: string) {
  try {
    if (!acceptedPhotoField(photo)) throw new Error("Unsupported image data");
    const encoded = photo.slice(photoPrefix.length);
    if (encoded.length % 4 || /[^A-Za-z0-9+/=]/.test(encoded)) throw new Error("Invalid base64");
    const original = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    if (
      original.length > photoLimit || original[0] !== 0xff || original[1] !== 0xd8 ||
      original.at(-2) !== 0xff || original.at(-1) !== 0xd9
    ) throw new Error("Invalid JPEG markers");
    const image = jpeg.decode(original, {
      useTArray: true,
      maxResolutionInMP: 0.64,
      maxMemoryUsageInMB: 32,
      tolerantDecoding: false,
    });
    if (
      image.width < 1 || image.height < 1 || image.width > dimensionLimit || image.height > dimensionLimit
    ) {
      throw new Error("Unsupported resolution");
    }
    // Pass pixels only so comments, EXIF, ICC, and other user metadata are discarded.
    const { data, width, height } = image;
    const sanitized = new Uint8Array(jpeg.encode({ data, width, height }, 72).data);
    if (sanitized.length > photoLimit) throw new Error("Encoded image exceeds the byte limit");
    return sanitized;
  } catch {
    throw new HttpError(
      400,
      "invalid_photo",
      "Upload a valid JPEG no larger than 500 KB and 800 pixels per side.",
    );
  }
}
