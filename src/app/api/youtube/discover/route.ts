import { NextRequest, NextResponse } from 'next/server';
import type { RegionCode } from '@/types/music';
import { getDiscoverTracks } from '@/lib/youtube/apiClient';

/** Return daily-updated trending YouTube music tracks for Global (US) or Indonesia (ID). */
export async function GET(request: NextRequest) {
  const rawRegion = request.nextUrl.searchParams.get('region')?.toUpperCase();
  const region: RegionCode = rawRegion === 'ID' ? 'ID' : 'US';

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
          ? 'public, s-maxage=3600, stale-while-revalidate=7200'
          : 'public, s-maxage=300, stale-while-revalidate=1800',
      },
    },
  );
}
