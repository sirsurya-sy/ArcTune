import jpeg from 'jpeg-js';
import {
  QuantizerCelebi,
  Score,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';
import { DEFAULT_SEED_COLOR } from '@/lib/theme/m3Theme';

const MAX_SAMPLED_PIXELS = 1024;

/** Extract the most suitable Material You seed hex color from JPEG image bytes. */
export function extractSeedFromJpegBytes(
  bytes: Uint8Array,
  fallbackHex: string = DEFAULT_SEED_COLOR,
): string {
  try {
    const decoded = jpeg.decode(bytes, {
      useTArray: true,
      formatAsRGBA: true,
      tolerantDecoding: true,
    });

    const pixelCount = Math.floor(decoded.data.length / 4);
    if (pixelCount === 0) return fallbackHex;

    const step = Math.max(1, Math.floor(pixelCount / MAX_SAMPLED_PIXELS));
    const sampledArgb: number[] = [];

    for (let index = 0; index < pixelCount; index += step) {
      const offset = index * 4;
      const r = decoded.data[offset];
      const g = decoded.data[offset + 1];
      const b = decoded.data[offset + 2];
      const a = decoded.data[offset + 3];
      if (a < 250) continue;

      const argb = ((255 << 24) | (r << 16) | (g << 8) | b) >>> 0;
      sampledArgb.push(argb);
    }

    if (sampledArgb.length === 0) return fallbackHex;

    const quantized = QuantizerCelebi.quantize(sampledArgb, 128);
    const fallbackArgb = argbFromHex(fallbackHex);
    const ranked = Score.score(quantized, {
      desired: 1,
      fallbackColorARGB: fallbackArgb,
      filter: true,
    });

    return hexFromArgb(ranked[0] ?? fallbackArgb).toUpperCase();
  } catch {
    return fallbackHex;
  }
}
