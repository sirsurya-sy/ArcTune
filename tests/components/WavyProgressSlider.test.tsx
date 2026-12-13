import { describe, expect, it } from 'vitest';
import { buildWavePath } from '@/components/player/WavyProgressSlider';

function extractPeakX(path: string): number {
  const coords = [...path.matchAll(/[ML]\s+([\d.]+)\s+([\d.]+)/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
  let best = coords[0];
  for (const pt of coords) {
    if (pt.y > best.y) best = pt;
  }
  return best.x;
}

describe('WavyProgressSlider wave animation direction', () => {
  it('propagates wave crests from right to left as phase increases', () => {
    const p1 = buildWavePath(3, 120, 3.6, 0.2);
    const p2 = buildWavePath(3, 120, 3.6, 0.9);

    const peak1 = extractPeakX(p1.slice(0, p1.indexOf('L 33.0')));
    const peak2 = extractPeakX(p2.slice(0, p2.indexOf('L 33.0')));

    expect(peak2).toBeLessThan(peak1);
  });

  it('flattens cleanly into a straight line when amplitude drops near zero', () => {
    const flat = buildWavePath(3, 120, 0.02, 1.2);
    expect(flat).toBe('M 3.0 12 L 120.0 12');
  });
});
