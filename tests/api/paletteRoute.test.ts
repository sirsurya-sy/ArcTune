import jpeg from 'jpeg-js';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/youtube/palette/route';
import { DEFAULT_SEED_COLOR } from '@/lib/theme/m3Theme';
import {
  extractAmbientPaletteFromJpegBytes,
  extractSeedFromJpegBytes,
} from '@/lib/theme/extractImageSeed';

function buildMultiColorJpegBytes(): Uint8Array {
  const width = 24;
  const height = 24;
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      if (x < 8) {
        rgba[offset] = 20;
        rgba[offset + 1] = 120;
        rgba[offset + 2] = 225;
      } else if (x < 16) {
        rgba[offset] = 235;
        rgba[offset + 1] = 75;
        rgba[offset + 2] = 95;
      } else {
        rgba[offset] = 35;
        rgba[offset + 1] = 200;
        rgba[offset + 2] = 175;
      }
      rgba[offset + 3] = 255;
    }
  }
  return jpeg.encode({ width, height, data: rgba }, 95).data;
}

function buildSolidJpegBytes(r: number, g: number, b: number): Uint8Array {
  const width = 8;
  const height = 8;
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const offset = i * 4;
    rgba[offset] = r;
    rgba[offset + 1] = g;
    rgba[offset + 2] = b;
    rgba[offset + 3] = 255;
  }
  return jpeg.encode({ width, height, data: rgba }, 95).data;
}

describe('extractSeedFromJpegBytes & /api/youtube/palette', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extracts a vibrant seed hex and distinct multi-color ambient palette from JPEG artwork', () => {
    const jpegBytes = buildSolidJpegBytes(235, 64, 52);
    const seed = extractSeedFromJpegBytes(jpegBytes);

    expect(seed).toMatch(/^#[0-9A-F]{6}$/);
    expect(seed).not.toBe(DEFAULT_SEED_COLOR);

    const multi = extractAmbientPaletteFromJpegBytes(buildMultiColorJpegBytes());
    expect(multi.ambientColors).toHaveLength(3);
    expect(new Set(multi.ambientColors).size).toBe(3);
    for (const color of multi.ambientColors) {
      expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('returns 400 when videoId is missing or invalid', async () => {
    const req = new NextRequest('http://localhost/api/youtube/palette?videoId=bad!!id');
    const res = await GET(req);
    const body = (await res.json()) as { ok: boolean; error: { code: string } };

    expect(res.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('INVALID_VIDEO_ID');
  });

  it('extracts seed color from mocked YouTube thumbnail and sets cache headers', async () => {
    const jpegBytes = buildSolidJpegBytes(120, 80, 240);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(Buffer.from(jpegBytes), {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      }),
    );

    const req = new NextRequest('http://localhost/api/youtube/palette?videoId=dQw4w9WgXcQ');
    const res = await GET(req);
    const body = (await res.json()) as {
      ok: boolean;
      source: string;
      data: { videoId: string; seedHex: string; ambientColors: string[] };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('extracted');
    expect(body.data.videoId).toBe('dQw4w9WgXcQ');
    expect(body.data.seedHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(body.data.ambientColors).toHaveLength(3);
    expect(res.headers.get('cache-control')).toContain('s-maxage=604800');
  });

  it('falls back safely when thumbnail download fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 404 }));

    const req = new NextRequest('http://localhost/api/youtube/palette?videoId=dQw4w9WgXcQ');
    const res = await GET(req);
    const body = (await res.json()) as {
      ok: boolean;
      source: string;
      data: { seedHex: string };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('fallback');
    expect(body.data.seedHex).toBe(DEFAULT_SEED_COLOR);
  });
});
