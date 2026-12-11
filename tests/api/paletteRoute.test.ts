import jpeg from 'jpeg-js';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/youtube/palette/route';
import { DEFAULT_SEED_COLOR } from '@/lib/theme/m3Theme';
import { extractSeedFromJpegBytes } from '@/lib/theme/extractImageSeed';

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

  it('extracts a vibrant seed hex from a decoded JPEG thumbnail buffer', () => {
    const jpegBytes = buildSolidJpegBytes(235, 64, 52);
    const seed = extractSeedFromJpegBytes(jpegBytes);

    expect(seed).toMatch(/^#[0-9A-F]{6}$/);
    expect(seed).not.toBe(DEFAULT_SEED_COLOR);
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
      data: { videoId: string; seedHex: string };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('extracted');
    expect(body.data.videoId).toBe('dQw4w9WgXcQ');
    expect(body.data.seedHex).toMatch(/^#[0-9A-F]{6}$/);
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
