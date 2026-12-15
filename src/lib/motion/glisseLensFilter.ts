const MAX_MAP_CACHE_ENTRIES = 32;
const displacementMapCache = new Map<string, string>();

export interface CapsuleLensMap {
  key: string;
  width: number;
  height: number;
  dataUrl: string;
}

/**
 * Generates a cached PNG displacement map encoding a flat crystal-clear interior window
 * surrounded by a steep convex capsule bevel for Glisse optical edge suction/refraction.
 */
export function getCapsuleDisplacementMap(
  rawWidth: number,
  rawHeight: number,
  radiusPx?: number,
): CapsuleLensMap | null {
  if (typeof document === 'undefined') return null;

  // Quantize to 4px buckets so live drag animations reuse cached maps without canvas churn.
  const w = Math.max(16, Math.round(rawWidth / 4) * 4);
  const h = Math.max(16, Math.round(rawHeight / 4) * 4);
  const rad = Math.max(6, Math.min(Math.min(w, h) / 2, radiusPx ? Math.round(radiusPx / 4) * 4 : Math.min(w, h) / 2));
  const key = `${w}x${h}r${rad}`;

  const cached = displacementMapCache.get(key);
  if (cached) {
    // Touch LRU order.
    displacementMapCache.delete(key);
    displacementMapCache.set(key, cached);
    return { key, width: w, height: h, dataUrl: cached };
  }

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const halfW = w / 2;
  const halfH = h / 2;
  const innerW = Math.max(0, halfW - rad);
  const innerH = Math.max(0, halfH - rad);

  for (let y = 0; y < h; y += 1) {
    const dySigned = y + 0.5 - halfH;
    const ay = Math.abs(dySigned);
    const cy = ay > innerH ? dySigned - Math.sign(dySigned) * innerH : 0;

    for (let x = 0; x < w; x += 1) {
      const dxSigned = x + 0.5 - halfW;
      const ax = Math.abs(dxSigned);
      const cx = ax > innerW ? dxSigned - Math.sign(dxSigned) * innerW : 0;

      // Normalized radial distance from flat rounded core (0) to outer capsule rim (1).
      const dist = Math.hypot(cx, cy);
      let normD = 0;
      if (rad > 0 && dist > 0) {
        normD = dist / rad;
      } else {
        // Inside straight middle strip near horizontal/vertical border of tall/wide pills.
        const distTopBot = Math.max(0, ay - innerH) / Math.max(1, rad);
        const distLeftRight = Math.max(0, ax - innerW) / Math.max(1, rad);
        normD = Math.max(distTopBot, distLeftRight);
      }

      let ox = 0;
      let oy = 0;
      if (normD > 0.08 && normD <= 1.0 && dist > 0.001) {
        const t = (normD - 0.08) / 0.92;
        // Gentle monotonic meniscus curve so text flows into the rim without detached ghost edges.
        const bend = Math.min(112, Math.pow(t, 1.65) * 112);
        ox = (cx / dist) * bend;
        oy = (cy / dist) * bend;
      }

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(128 + ox)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + oy)));
      img.data[idx + 2] = 128;
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const dataUrl = canvas.toDataURL();
  if (!dataUrl || dataUrl === 'data:,') return null;

  displacementMapCache.set(key, dataUrl);
  if (displacementMapCache.size > MAX_MAP_CACHE_ENTRIES) {
    const oldestKey = displacementMapCache.keys().next().value;
    if (oldestKey !== undefined) {
      displacementMapCache.delete(oldestKey);
    }
  }

  return { key, width: w, height: h, dataUrl };
}
