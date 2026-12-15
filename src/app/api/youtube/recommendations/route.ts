import { NextRequest, NextResponse } from 'next/server';
import type { Track } from '@/types/music';
import { extractYouTubeVideoId, buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';
import { getRecommendedTracksForTrack } from '@/lib/youtube/apiClient';

/** Return strictly deduplicated genre/mood-matched Up Next tracks for the active song. */
export async function GET(request: NextRequest) {
  const rawVideoId = request.nextUrl.searchParams.get('videoId') ?? '';
  const videoId = extractYouTubeVideoId(rawVideoId) ?? rawVideoId.trim();
  const title = request.nextUrl.searchParams.get('title')?.trim() ?? '';
  const channelTitle = request.nextUrl.searchParams.get('channelTitle')?.trim() ?? '';
  const category = request.nextUrl.searchParams.get('category')?.trim();
  const excludeRaw = request.nextUrl.searchParams.get('excludeIds') ?? '';
  const excludeIds = excludeRaw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0)
    .slice(0, 40);

  if (!videoId || !title) {
    return NextResponse.json(
      { ok: false, error: { code: 'INVALID_PARAMS', message: 'videoId and title are required.' } },
      { status: 400 },
    );
  }

  const anchorTrack: Track = {
    id: videoId,
    title,
    channelTitle: channelTitle || 'Artist',
    thumbnailUrl: buildYouTubeThumbnailUrl(videoId),
    durationSec: 0,
    category: category || undefined,
  };

  const tracks = await getRecommendedTracksForTrack(anchorTrack, excludeIds);

  return NextResponse.json(
    {
      ok: true,
      data: { tracks },
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
      },
    },
  );
}
