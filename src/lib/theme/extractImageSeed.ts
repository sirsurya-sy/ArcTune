import jpeg from 'jpeg-js';
import {
  Hct,
  QuantizerCelebi,
  Score,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';
import { DEFAULT_SEED_COLOR, normalizeHexColor } from '@/lib/theme/m3Theme';

const MAX_SAMPLED_PIXELS = 1024;

export interface ExtractedTrackPalette {
  seedHex: string;
  ambientColors: [string, string, string];
}

function clampNum(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function wrapHue(hue: number): number {
  return ((hue % 360) + 360) % 360;
}

function hueDistance(hueA: number, hueB: number): number {
  const diff = Math.abs(wrapHue(hueA) - wrapHue(hueB));
  return Math.min(diff, 360 - diff);
}

function tuneAmbientHctHex(hue: number, chroma: number, tone: number): string {
  const safeChroma = chroma < 10 ? 16 : clampNum(chroma * 0.84, 24, 62);
  const safeTone = clampNum(tone, 28, 56);
  return hexFromArgb(Hct.from(wrapHue(hue), safeChroma, safeTone).toInt()).toUpperCase();
}

/** Derive a harmonious 3-color ambient triad (primary, cool shift, warm shift) from a single seed color. */
export function deriveAmbientTriadFromSeed(seedHex: string): [string, string, string] {
  const safe = normalizeHexColor(seedHex, DEFAULT_SEED_COLOR);
  const hct = Hct.fromInt(argbFromHex(safe));
  const baseHue = hct.chroma < 10 ? 205 : hct.hue;
  const baseChroma = hct.chroma < 10 ? 20 : clampNum(hct.chroma * 0.88, 26, 62);
  const baseTone = clampNum(hct.tone, 30, 54);

  const primary = tuneAmbientHctHex(baseHue, baseChroma, baseTone);
  const secondary = tuneAmbientHctHex(baseHue - 24, baseChroma * 0.92, baseTone + 6);
  const tertiary = tuneAmbientHctHex(baseHue + 26, baseChroma * 0.88, baseTone - 5);
  return [primary, secondary, tertiary];
}

function sampleRgbaArgbPixels(
  data: ArrayLike<number>,
  width: number,
  height: number,
): number[] {
  const pixelCount = Math.floor(data.length / 4);
  if (pixelCount === 0 || width <= 0 || height <= 0) return [];

  // Exclude top/bottom/side letterbox bars on standard wide thumbnails while keeping full scan on tiny buffers.
  const cropMargins = width >= 60 && height >= 40;
  const xMin = cropMargins ? Math.floor(width * 0.1) : 0;
  const xMax = cropMargins ? Math.ceil(width * 0.9) : width;
  const yMin = cropMargins ? Math.floor(height * 0.12) : 0;
  const yMax = cropMargins ? Math.ceil(height * 0.88) : height;

  const croppedPixels = Math.max(1, (xMax - xMin) * (yMax - yMin));
  const step = Math.max(1, Math.floor(croppedPixels / (MAX_SAMPLED_PIXELS * 2)));
  const sampledArgb: number[] = [];

  let scanned = 0;
  for (let y = yMin; y < yMax; y += 1) {
    for (let x = xMin; x < xMax; x += 1) {
      scanned += 1;
      if (scanned % step !== 0 && step > 1) continue;
      const offset = (y * width + x) * 4;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const a = data[offset + 3];
      if (a < 250) continue;
      if (cropMargins && r < 14 && g < 14 && b < 14) continue;

      const argb = ((255 << 24) | (r << 16) | (g << 8) | b) >>> 0;
      sampledArgb.push(argb);
    }
  }

  return sampledArgb;
}

/** Extract dominant Material You seed color and 3-color ambient triad from decoded RGBA artwork pixels. */
export function extractAmbientPaletteFromRgba(
  rgbaData: ArrayLike<number>,
  width: number,
  height: number,
  fallbackHex: string = DEFAULT_SEED_COLOR,
): ExtractedTrackPalette {
  const sampledArgb = sampleRgbaArgbPixels(rgbaData, width, height);
  if (sampledArgb.length === 0) {
    return {
      seedHex: fallbackHex,
      ambientColors: deriveAmbientTriadFromSeed(fallbackHex),
    };
  }

  const quantized = QuantizerCelebi.quantize(sampledArgb, 128);
  const fallbackArgb = argbFromHex(fallbackHex);
  const rankedStrict = Score.score(quantized, {
    desired: 4,
    fallbackColorARGB: fallbackArgb,
    filter: true,
  });

  const useStrict = rankedStrict[0] !== undefined && rankedStrict[0] !== fallbackArgb;
  const ranked = useStrict
    ? rankedStrict
    : Score.score(quantized, {
        desired: 4,
        fallbackColorARGB: fallbackArgb,
        filter: false,
      });

  const seedHex = hexFromArgb(ranked[0] ?? fallbackArgb).toUpperCase();
  const chosenHcts: Hct[] = [];
  for (const argb of ranked) {
    const hct = Hct.fromInt(argb);
    if (hct.chroma < 10 || hct.tone > 92 || hct.tone < 10) continue;
    if (chosenHcts.every((prev) => hueDistance(prev.hue, hct.hue) >= 18)) {
      chosenHcts.push(hct);
    }
    if (chosenHcts.length >= 3) break;
  }

  if (chosenHcts.length === 0) {
    return {
      seedHex,
      ambientColors: deriveAmbientTriadFromSeed(seedHex),
    };
  }

  const base = chosenHcts[0];
  const tunedColors: string[] = chosenHcts.map((hct) =>
    tuneAmbientHctHex(hct.hue, hct.chroma, hct.tone),
  );
  if (tunedColors.length === 1) {
    tunedColors.push(
      tuneAmbientHctHex(base.hue - 24, base.chroma * 0.92, base.tone + 6),
      tuneAmbientHctHex(base.hue + 26, base.chroma * 0.88, base.tone - 5),
    );
  } else if (tunedColors.length === 2) {
    const second = chosenHcts[1];
    const thirdHue =
      hueDistance(base.hue + 26, second.hue) >= 18 ? base.hue + 26 : base.hue - 28;
    tunedColors.push(tuneAmbientHctHex(thirdHue, base.chroma * 0.88, base.tone - 3));
  }

  return {
    seedHex,
    ambientColors: [tunedColors[0], tunedColors[1], tunedColors[2]],
  };
}

/** Extract both primary Material You seed color and a rich 3-color ambient triad from JPEG artwork bytes. */
export function extractAmbientPaletteFromJpegBytes(
  bytes: Uint8Array,
  fallbackHex: string = DEFAULT_SEED_COLOR,
): ExtractedTrackPalette {
  try {
    const decoded = jpeg.decode(bytes, {
      useTArray: true,
      formatAsRGBA: true,
      tolerantDecoding: true,
    });
    return extractAmbientPaletteFromRgba(
      decoded.data,
      decoded.width || 0,
      decoded.height || 0,
      fallbackHex,
    );
  } catch {
    return {
      seedHex: fallbackHex,
      ambientColors: deriveAmbientTriadFromSeed(fallbackHex),
    };
  }
}

/** Extract the most suitable Material You seed hex color from JPEG image bytes. */
export function extractSeedFromJpegBytes(
  bytes: Uint8Array,
  fallbackHex: string = DEFAULT_SEED_COLOR,
): string {
  return extractAmbientPaletteFromJpegBytes(bytes, fallbackHex).seedHex;
}
