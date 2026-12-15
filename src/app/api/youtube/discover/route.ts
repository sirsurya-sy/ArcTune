import { NextRequest, NextResponse } from 'next/server';
import { getDiscoverTracks } from '@/lib/youtube/apiClient';
import { normalizeRegionCode } from '@/lib/youtube/markets';

/** Return cached YouTube Data API v3 `mostPopular` music trends for Global (US, UK, JP, KR) or a regional market. */
export async function GET(request: NextRequest) {
  const region = normalizeRegionCode(request.nextUrl.searchParams.get('region'), 'GLOBAL');
  const result = await getDiscoverTracks(region);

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
          ? 'public, s-maxage=43200, stale-while-revalidate=86400'
          : 'public, s-maxage=300, stale-while-revalidate=1800',
      },
    },
  );
}
