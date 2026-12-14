import { NextRequest, NextResponse } from 'next/server';
import {
  deriveAmbientTriadFromSeed,
  extractAmbientPaletteFromJpegBytes,
} from '@/lib/theme/extractImageSeed';
import { DEFAULT_SEED_COLOR } from '@/lib/theme/m3Theme';

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

/** Extract Material You seed color plus a 3-color ambient triad from a YouTube thumbnail without quota usage. */
export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get('videoId')?.trim() ?? '';

  if (!VIDEO_ID_PATTERN.test(videoId)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'INVALID_VIDEO_ID',
          message: 'Parameter videoId harus berupa 11 karakter ID video yang valid.',
        },
      },
      { status: 400 },
    );
  }

  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

  try {
    const response = await fetch(thumbnailUrl, {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 604800 },
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: true,
          source: 'fallback',
          data: {
            videoId,
            seedHex: DEFAULT_SEED_COLOR,
            ambientColors: deriveAmbientTriadFromSeed(DEFAULT_SEED_COLOR),
          },
        },
        {
          status: 200,
          headers: {
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        },
      );
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    const { seedHex, ambientColors } = extractAmbientPaletteFromJpegBytes(bytes, DEFAULT_SEED_COLOR);

    return NextResponse.json(
      {
        ok: true,
        source: 'extracted',
        data: { videoId, seedHex, ambientColors },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=604800, stale-while-revalidate=2592000',
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        ok: true,
        source: 'fallback',
        data: {
          videoId,
          seedHex: DEFAULT_SEED_COLOR,
          ambientColors: deriveAmbientTriadFromSeed(DEFAULT_SEED_COLOR),
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      },
    );
  }
}
