import { NextRequest, NextResponse } from 'next/server';
import { searchYouTubeTracks } from '@/lib/youtube/apiClient';

/** Search YouTube tracks with URL short-circuit, normalized query cache, and rate protection. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q') ?? '';
  const mode = request.nextUrl.searchParams.get('mode') === 'artist' ? 'artist' : 'track';
  const forwardedFor = request.headers.get('x-forwarded-for') ?? 'local';
  const clientIp = forwardedFor.split(',')[0]?.trim() || 'local';

  const result = await searchYouTubeTracks(query, clientIp, { mode });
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
        'Cache-Control': result.data.apiKeyConfigured
          ? 'public, s-maxage=3600, stale-while-revalidate=86400'
          : 'no-store',
      },
    },
  );
}
