import { NextRequest, NextResponse } from 'next/server';
import {
  buildTrackCredits,
  cleanTitleForLyricsQuery,
  parseLrcLines,
  type LyricsPayload,
  type LyricsSyncMode,
} from '@/lib/music/lyrics';
import { extractSongIdentity } from '@/lib/music/recommendations';

interface LrcLibRecord {
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const LYRICS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const lyricsCache = new Map<string, { value: LyricsPayload; expiresAt: number }>();

function toLyricsPayload(
  record: LrcLibRecord | null,
  fallbackTitle: string,
  fallbackArtist: string,
): LyricsPayload {
  const syncedText = record?.syncedLyrics?.trim() ?? '';
  const plainText = record?.plainLyrics?.trim() ?? '';
  const syncedLines = syncedText ? parseLrcLines(syncedText) : [];
  const plainLines = plainText
    ? plainText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
    : syncedLines.map((line) => line.text);

  const hasWordTimestamps = syncedLines.some((line) => Array.isArray(line.words) && line.words.length > 0);
  const syncMode: LyricsSyncMode = hasWordTimestamps
    ? 'word'
    : syncedLines.length > 0
      ? 'line'
      : 'plain';
  const hasLyrics = syncedLines.length > 0 || plainLines.length > 0;
  return {
    trackTitle: record?.trackName?.trim() || fallbackTitle,
    artist: record?.artistName?.trim() || fallbackArtist,
    synced: syncedLines.length > 0,
    syncMode,
    lines: syncedLines,
    plainLines,
    source: hasLyrics ? 'lrclib' : 'none',
  };
}

/** Query LRCLIB public lyrics endpoint with graceful caching and offline/miss fallback. */
export async function GET(request: NextRequest) {
  const rawTitle = request.nextUrl.searchParams.get('title')?.trim() ?? '';
  const rawChannel = request.nextUrl.searchParams.get('channel')?.trim() ?? '';
  const rawDuration = Number(request.nextUrl.searchParams.get('duration') ?? '0');

  if (!rawTitle) {
    return NextResponse.json(
      { ok: false, error: { code: 'INVALID_TITLE', message: 'Track title is required.' } },
      { status: 400 },
    );
  }

  const identity = extractSongIdentity(rawTitle, rawChannel);
  const credits = buildTrackCredits(rawTitle, rawChannel);
  const trackName =
    cleanTitleForLyricsQuery(credits.songName) ||
    cleanTitleForLyricsQuery(rawTitle) ||
    identity.coreTitle;
  const artistName = credits.mainArtist || identity.primaryArtist;
  const cacheKey = `${artistName.toLowerCase()}::${trackName.toLowerCase()}`;

  const cached = lyricsCache.get(cacheKey);
  if (cached && Date.now() <= cached.expiresAt) {
    return NextResponse.json(
      { ok: true, data: cached.value, cached: true },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  }

  try {
    const getParams = new URLSearchParams({
      artist_name: artistName,
      track_name: trackName,
    });
    if (Number.isFinite(rawDuration) && rawDuration > 20) {
      getParams.set('duration', String(Math.round(rawDuration)));
    }

    const getRes = await fetch(`https://lrclib.net/api/get?${getParams.toString()}`, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: 'application/json' },
    });

    if (getRes.ok) {
      const record = (await getRes.json()) as LrcLibRecord;
      const payload = toLyricsPayload(record, trackName, artistName);
      if (payload.source === 'lrclib') {
        lyricsCache.set(cacheKey, { value: payload, expiresAt: Date.now() + LYRICS_CACHE_TTL_MS });
        return NextResponse.json({ ok: true, data: payload, cached: false });
      }
    }

    const searchParams = new URLSearchParams({ q: `${artistName} ${trackName}`.trim() });
    const searchRes = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: 'application/json' },
    });

    if (searchRes.ok) {
      const list = (await searchRes.json()) as LrcLibRecord[];
      const preferred =
        list.find((item) => Boolean(item.syncedLyrics?.trim())) ??
        list.find((item) => Boolean(item.plainLyrics?.trim())) ??
        null;
      const payload = toLyricsPayload(preferred, trackName, artistName);
      lyricsCache.set(cacheKey, { value: payload, expiresAt: Date.now() + LYRICS_CACHE_TTL_MS });
      return NextResponse.json({ ok: true, data: payload, cached: false });
    }
  } catch {
    // Gracefully return empty unavailable state when upstream LRCLIB cannot be reached.
  }

  const fallback = toLyricsPayload(null, trackName, artistName);
  return NextResponse.json({ ok: true, data: fallback, cached: false });
}
