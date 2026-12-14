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

    const width = decoded.width || 0;
    const height = decoded.height || 0;
    const pixelCount = Math.floor(decoded.data.length / 4);
    if (pixelCount === 0 || width <= 0 || height <= 0) return fallbackHex;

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
        const r = decoded.data[offset];
        const g = decoded.data[offset + 1];
        const b = decoded.data[offset + 2];
        const a = decoded.data[offset + 3];
        if (a < 250) continue;
        // Skip near-pure black letterbox padding pixels when larger thumbnails have plenty of area.
        if (cropMargins && r < 14 && g < 14 && b < 14) continue;

        const argb = ((255 << 24) | (r << 16) | (g << 8) | b) >>> 0;
        sampledArgb.push(argb);
      }
    }

    if (sampledArgb.length === 0) return fallbackHex;

    const quantized = QuantizerCelebi.quantize(sampledArgb, 128);
    const fallbackArgb = argbFromHex(fallbackHex);
    const rankedStrict = Score.score(quantized, {
      desired: 1,
      fallbackColorARGB: fallbackArgb,
      filter: true,
    });

    const strictHex = hexFromArgb(rankedStrict[0] ?? fallbackArgb).toUpperCase();
    if (rankedStrict[0] !== fallbackArgb) {
      return strictHex;
    }

    // Muted/pastel artwork (e.g. grey-blue albums) may be rejected by filter:true — extract its real hue cleanly.
    const rankedRelaxed = Score.score(quantized, {
      desired: 1,
      fallbackColorARGB: fallbackArgb,
      filter: false,
    });
    return hexFromArgb(rankedRelaxed[0] ?? fallbackArgb).toUpperCase();
  } catch {
    return fallbackHex;
  }
}
