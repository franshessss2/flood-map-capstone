// Reading the dimensions from the compact file header lets the reporting form reject
// image bombs before the browser decodes their full pixel buffer into memory.
export const MAX_SOURCE_IMAGE_PIXELS = 16_000_000;

function matches(bytes, offset, text) {
  return offset >= 0 && offset + text.length <= bytes.length &&
    Array.from(text).every((character, index) => bytes[offset + index] === character.charCodeAt(0));
}

function u16be(bytes, offset) {
  return bytes[offset] * 256 + bytes[offset + 1];
}

function u16le(bytes, offset) {
  return bytes[offset] + bytes[offset + 1] * 256;
}

function u24le(bytes, offset) {
  return bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65_536;
}

function u32be(bytes, offset) {
  return bytes[offset] * 16_777_216 + bytes[offset + 1] * 65_536 + bytes[offset + 2] * 256 + bytes[offset + 3];
}

function u32le(bytes, offset) {
  return bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65_536 + bytes[offset + 3] * 16_777_216;
}

function dimensions(width, height) {
  return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0
    ? { width, height }
    : null;
}

function jpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let offset = 2; offset < bytes.length;) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker == null || marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return null;
    const length = u16be(bytes, offset);
    if (length < 2 || offset + length > bytes.length) return null;
    // Baseline, progressive, lossless, and differential start-of-frame markers.
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      return length >= 7 ? dimensions(u16be(bytes, offset + 5), u16be(bytes, offset + 3)) : null;
    }
    offset += length;
  }
  return null;
}

function pngDimensions(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value) || !matches(bytes, 12, "IHDR")) {
    return null;
  }
  return dimensions(u32be(bytes, 16), u32be(bytes, 20));
}

function webpDimensions(bytes) {
  if (bytes.length < 20 || !matches(bytes, 0, "RIFF") || !matches(bytes, 8, "WEBP")) return null;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const length = u32le(bytes, offset + 4);
    const data = offset + 8;
    if (length > bytes.length - data) return null;
    if (matches(bytes, offset, "VP8X") && length >= 10) {
      return dimensions(u24le(bytes, data + 4) + 1, u24le(bytes, data + 7) + 1);
    }
    if (matches(bytes, offset, "VP8 ") && length >= 10 && bytes[data + 3] === 0x9d &&
        bytes[data + 4] === 0x01 && bytes[data + 5] === 0x2a) {
      return dimensions(u16le(bytes, data + 6) & 0x3fff, u16le(bytes, data + 8) & 0x3fff);
    }
    if (matches(bytes, offset, "VP8L") && length >= 5 && bytes[data] === 0x2f) {
      const bits = u32le(bytes, data + 1);
      return dimensions(1 + bits % 0x4000, 1 + Math.floor(bits / 0x4000) % 0x4000);
    }
    offset = data + length + length % 2;
  }
  return null;
}

/** Returns decoded-image dimensions when a supported image header is complete and valid. */
export function sourceImageDimensions(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  return jpegDimensions(bytes) ?? pngDimensions(bytes) ?? webpDimensions(bytes);
}

export function sourceImagePixelCount(value) {
  if (!value || !Number.isSafeInteger(value.width) || !Number.isSafeInteger(value.height) ||
      value.width <= 0 || value.height <= 0) return null;
  const pixels = value.width * value.height;
  return Number.isSafeInteger(pixels) ? pixels : null;
}

export function isSourceImageWithinLimit(value, limit = MAX_SOURCE_IMAGE_PIXELS) {
  return Number.isSafeInteger(limit) && limit > 0 &&
    sourceImagePixelCount(value) !== null && value.width <= Math.floor(limit / value.height);
}
