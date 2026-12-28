/**
 * Minimal BlurHash decoder (https://blurha.sh) for progressive media placeholders.
 * Rendering happens only in the browser into a tiny canvas; the encoded string is
 * validated before decoding and cached per hash, so the same placeholder is decoded
 * once per session. No network or persistent storage is involved.
 */
const BASE83 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
const cache = new Map<string, string | null>();

function decode83(value: string): number {
  let result = 0;
  for (const char of value) {
    const digit = BASE83.indexOf(char);
    if (digit < 0) return Number.NaN;
    result = result * 83 + digit;
  }
  return result;
}

function srgbToLinear(value: number): number {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  const channel = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return Math.round(channel * 255);
}

function decodeDc(value: number): [number, number, number] {
  return [srgbToLinear(value >> 16), srgbToLinear((value >> 8) & 255), srgbToLinear(value & 255)];
}

function decodeAc(value: number, maximumValue: number): [number, number, number] {
  const quantR = Math.floor(value / (19 * 19));
  const quantG = Math.floor(value / 19) % 19;
  const quantB = value % 19;
  const sign = (quant: number) => (quant >= 9 ? 1 : -1);
  return [
    sign(quantR) * (((quantR - 9) / 9) * maximumValue) ** 2,
    sign(quantG) * (((quantG - 9) / 9) * maximumValue) ** 2,
    sign(quantB) * (((quantB - 9) / 9) * maximumValue) ** 2
  ];
}

/** Decodes a validated BlurHash into straight RGBA pixels. Pure function (unit-testable). */
export function decodeBlurhashPixels(hash: string, width = 32, height = 32): Uint8ClampedArray<ArrayBuffer> {
  const sizeFlag = decode83(hash[0] as string);
  if (!Number.isFinite(sizeFlag) || sizeFlag < 0) throw new Error('Invalid BlurHash size flag');
  const numY = Math.floor(sizeFlag / 9) + 1;
  const numX = (sizeFlag % 9) + 1;
  const maximumValue = (decode83(hash.slice(1, 2)) + 1) / 166;
  const colors: Array<[number, number, number]> = [
    decodeDc(decode83(hash.slice(2, 6)))
  ];
  for (let index = 1; index < numX * numY; index += 1) {
    colors.push(decodeAc(decode83(hash.slice(4 + index * 2, 6 + index * 2)), maximumValue));
  }

  const pixels = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  const cosX = Array.from({ length: numX }, (_, i) =>
    Array.from({ length: width }, (_, x) => Math.cos((Math.PI * x * i) / width))
  );
  const cosY = Array.from({ length: numY }, (_, j) =>
    Array.from({ length: height }, (_, y) => Math.cos((Math.PI * y * j) / height))
  );

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let j = 0; j < numY; j += 1) {
        for (let i = 0; i < numX; i += 1) {
          const basis = (cosX[i]?.[x] ?? 0) * (cosY[j]?.[y] ?? 0);
          const color = colors[i + j * numX] as [number, number, number];
          red += color[0] * basis;
          green += color[1] * basis;
          blue += color[2] * basis;
        }
      }
      const offset = (y * width + x) * 4;
      pixels[offset] = linearToSrgb(red);
      pixels[offset + 1] = linearToSrgb(green);
      pixels[offset + 2] = linearToSrgb(blue);
      pixels[offset + 3] = 255;
    }
  }

  return pixels;
}

/**
 * Returns a data URL for a BlurHash, or null during SSR, in non-browser tests or for
 * malformed input. Errors fail closed so the image still renders with its accent colour.
 */
export function blurhashToDataUrl(hash: string): string | null {
  if (typeof document === 'undefined' || typeof hash !== 'string' || !hash) return null;
  if (cache.has(hash)) return cache.get(hash) ?? null;
  try {
    const size = 32;
    const pixels = decodeBlurhashPixels(hash, size, size);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) {
      cache.set(hash, null);
      return null;
    }
    context.putImageData(new ImageData(pixels, size, size), 0, 0);
    const url = canvas.toDataURL('image/png');
    cache.set(hash, url);
    return url;
  } catch {
    cache.set(hash, null);
    return null;
  }
}
