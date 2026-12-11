import { NextRequest, NextResponse } from 'next/server';
import { resolveYouTubeTarget } from '@/lib/youtube/apiClient';

/** Resolve a pasted YouTube video or playlist URL using 0–1 quota units. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url') ?? '';
  if (!url.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'MISSING_URL',
          message: 'Parameter url wajib diisi.',
        },
      },
      { status: 400 },
    );
  }

  const result = await resolveYouTubeTarget(url);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: result.code,
          message: result.message,
        },
      },
      { status: result.status },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      data: result.data,
      cached: result.cached,
      source: result.source,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
      },
    },
  );
}
