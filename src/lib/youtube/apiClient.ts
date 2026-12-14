import type { ApiSource, RegionCode, Track } from '@/types/music';
import {
  buildYouTubeThumbnailUrl,
  extractYouTubePlaylistId,
  extractYouTubeVideoId,
  normalizeSearchQuery,
  parseIsoDurationToSec,
} from '@/lib/youtube/parsers';
import { CURATED_GLOBAL_TRACKS, CURATED_SHELVES, RELATED_MOOD_POOL, type CuratedShelf } from '@/lib/youtube/seeds';
import {
  buildRecommendedQueueTracks,
  filterAndRankSearchTracks,
  filterOfficialMusic,
  inferTrackProfile,
  isSameUnderlyingSong,
} from '@/lib/music/recommendations';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const DISCOVER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RESOLVE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_SEARCHES = 25;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const ipRateBuckets = new Map<string, number[]>();
export const artistCache = new Map<string, string>();

/** Clear in-memory server caches, artist channel cache, and rate-limit buckets (used in tests). */
export function clearYouTubeServerCache(): void {
  memoryCache.clear();
  artistCache.clear();
  ipRateBuckets.clear();
}

function getCachedValue<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCachedValue<T>(key: string, value: T, ttlMs: number): void {
  if (memoryCache.size > 1000) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function collectKnownLocalPool(): Track[] {
  const byId = new Map<string, Track>();
  for (const track of [...CURATED_GLOBAL_TRACKS, ...RELATED_MOOD_POOL]) {
    byId.set(track.id, track);
  }
  for (const region of ['US', 'ID'] as const) {
    const discoverCached = getCachedValue<DiscoverPayload>(`discover:${region}`);
    if (discoverCached?.tracks?.length) {
      for (const track of discoverCached.tracks) {
        if (!byId.has(track.id)) byId.set(track.id, track);
      }
    }
  }
  for (const [key, entry] of memoryCache.entries()) {
    if (!key.startsWith('search:') || Date.now() > entry.expiresAt) continue;
    const payload = entry.value as SearchPayload | undefined;
    if (payload?.tracks?.length) {
      for (const track of payload.tracks) {
        if (!byId.has(track.id)) byId.set(track.id, track);
      }
    }
  }
  return Array.from(byId.values());
}

/** Simple sliding-window per-IP rate limit to protect daily search quota. */
export function isSearchRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const timestamps = (ipRateBuckets.get(ipKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_SEARCHES) {
    ipRateBuckets.set(ipKey, timestamps);
    return true;
  }
  timestamps.push(now);
  ipRateBuckets.set(ipKey, timestamps);
  return false;
}

function getServerApiKey(): string {
  return process.env.YOUTUBE_API_KEY?.trim() ?? '';
}

interface RawYouTubeVideoItem {
  id?: string | { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    resourceId?: { videoId?: string };
    thumbnails?: {
      maxres?: { url?: string };
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
  contentDetails?: {
    duration?: string;
  };
  status?: {
    embeddable?: boolean;
    privacyStatus?: string;
  };
}

function isPlayableEmbeddableItem(item: RawYouTubeVideoItem): boolean {
  if (item.status?.embeddable === false) return false;
  if (
    item.status?.privacyStatus &&
    item.status.privacyStatus !== 'public' &&
    item.status.privacyStatus !== 'unlisted'
  ) {
    return false;
  }
  return true;
}

function extractItemVideoId(item: RawYouTubeVideoItem): string | null {
  if (typeof item.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(item.id)) {
    return item.id;
  }
  if (item.id && typeof item.id === 'object' && typeof item.id.videoId === 'string') {
    return /^[a-zA-Z0-9_-]{11}$/.test(item.id.videoId) ? item.id.videoId : null;
  }
  const resourceId = item.snippet?.resourceId?.videoId;
  if (typeof resourceId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(resourceId)) {
    return resourceId;
  }
  return null;
}

function mapRawVideoToTrack(item: RawYouTubeVideoItem): Track | null {
  const id = extractItemVideoId(item);
  const title = item.snippet?.title?.trim();
  const channelTitle = item.snippet?.channelTitle?.trim() || 'YouTube Music';

  if (!id || !title || title === 'Deleted video' || title === 'Private video') {
    return null;
  }

  const thumbs = item.snippet?.thumbnails;
  const thumbnailUrl =
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    buildYouTubeThumbnailUrl(id);

  const durationSec = item.contentDetails?.duration
    ? parseIsoDurationToSec(item.contentDetails.duration)
    : 0;

  return {
    id,
    title,
    channelTitle,
    thumbnailUrl,
    durationSec,
  };
}

async function fetchJsonSafe<T>(url: string): Promise<{ status: number; data: T | null }> {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) {
    return { status: response.status, data: null };
  }
  try {
    const data = (await response.json()) as T;
    return { status: response.status, data };
  } catch {
    return { status: response.status, data: null };
  }
}

async function enrichVideoDurations(
  videoIds: string[],
  apiKey: string,
): Promise<{ apiResponded: boolean; hadUnembeddable: boolean; tracks: Track[] }> {
  if (videoIds.length === 0) {
    return { apiResponded: false, hadUnembeddable: false, tracks: [] };
  }
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,status',
    id: videoIds.slice(0, 50).join(','),
    key: apiKey,
  });
  const res = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/videos?${params.toString()}`,
  );
  if (!res.data?.items) {
    return { apiResponded: false, hadUnembeddable: false, tracks: [] };
  }
  const embeddableItems = res.data.items.filter(isPlayableEmbeddableItem);
  return {
    apiResponded: true,
    hadUnembeddable: embeddableItems.length < res.data.items.length,
    tracks: embeddableItems.map(mapRawVideoToTrack).filter((t): t is Track => t !== null),
  };
}

async function resolveVideoViaOEmbed(videoId: string): Promise<Track | null> {
  const target = `https://www.youtube.com/watch?v=${videoId}`;
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(target)}&format=json`;
  const res = await fetchJsonSafe<{ title?: string; author_name?: string }>(url);
  if (!res.data?.title) return null;

  return {
    id: videoId,
    title: res.data.title.trim(),
    channelTitle: res.data.author_name?.trim() || 'YouTube',
    thumbnailUrl: buildYouTubeThumbnailUrl(videoId),
    durationSec: 0,
  };
}

export interface DiscoverPayload {
  region: RegionCode;
  tracks: Track[];
  shelves: readonly CuratedShelf[];
  apiKeyConfigured: boolean;
  quotaLimited?: boolean;
}

/** Load popular YouTube music tracks for Global (US) or ID region, falling back safely to curated tracks. */
export async function getDiscoverTracks(region: RegionCode = 'US'): Promise<{
  data: DiscoverPayload;
  cached: boolean;
  source: ApiSource;
}> {
  const apiKey = getServerApiKey();
  const cacheKey = `discover:${region}`;
  const cached = getCachedValue<DiscoverPayload>(cacheKey);
  if (cached) {
    return { data: cached, cached: true, source: 'cache' };
  }

  if (!apiKey) {
    return {
      data: {
        region,
        tracks: [...CURATED_GLOBAL_TRACKS],
        shelves: CURATED_SHELVES,
        apiKeyConfigured: false,
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  const params = new URLSearchParams({
    part: 'snippet,contentDetails,status',
    chart: 'mostPopular',
    videoCategoryId: '10',
    regionCode: region,
    maxResults: '50',
    key: apiKey,
  });

  const res = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/videos?${params.toString()}`,
  );

  if (res.status === 403 || res.status === 429 || !res.data?.items) {
    return {
      data: {
        region,
        tracks: [...CURATED_GLOBAL_TRACKS],
        shelves: CURATED_SHELVES,
        apiKeyConfigured: true,
        quotaLimited: res.status === 403 || res.status === 429,
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  const tracks = res.data.items
    .filter(isPlayableEmbeddableItem)
    .map(mapRawVideoToTrack)
    .filter((t): t is Track => t !== null);
  const payload: DiscoverPayload = {
    region,
    tracks: tracks.length > 0 ? tracks : [...CURATED_GLOBAL_TRACKS],
    shelves: CURATED_SHELVES,
    apiKeyConfigured: true,
  };
  setCachedValue(cacheKey, payload, DISCOVER_CACHE_TTL_MS);

  return { data: payload, cached: false, source: 'youtube-api' };
}

export interface SearchPayload {
  query: string;
  tracks: Track[];
  apiKeyConfigured: boolean;
  mode: 'search' | 'url-video' | 'url-playlist';
  quotaLimited?: boolean;
}

/** Resolve a YouTube video or public playlist URL via 1-unit API or 0-unit oEmbed fallback. */
export async function resolveYouTubeTarget(rawUrl: string): Promise<
  | { ok: true; data: SearchPayload; cached: boolean; source: ApiSource }
  | { ok: false; status: number; code: string; message: string }
> {
  const videoId = extractYouTubeVideoId(rawUrl);
  const playlistId = extractYouTubePlaylistId(rawUrl);
  const isPurePlaylist =
    Boolean(playlistId) && (!videoId || rawUrl.toLowerCase().includes('/playlist'));

  if (!videoId && !playlistId) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_YOUTUBE_URL',
      message: 'Tautan tidak dikenali sebagai URL video atau playlist YouTube yang valid.',
    };
  }

  const cacheKey = isPurePlaylist ? `resolve:pl:${playlistId}` : `resolve:v:${videoId}`;
  const cached = getCachedValue<SearchPayload>(cacheKey);
  if (cached) {
    return { ok: true, data: cached, cached: true, source: 'cache' };
  }

  const apiKey = getServerApiKey();

  if (isPurePlaylist && playlistId) {
    if (!apiKey) {
      return {
        ok: false,
        status: 503,
        code: 'PLAYLIST_REQUIRES_API_KEY',
        message:
          'Impor URL playlist membutuhkan API key di server. Untuk sementara kamu bisa menempel tautan lagu satuan.',
      };
    }

    const params = new URLSearchParams({
      part: 'snippet',
      playlistId,
      maxResults: '50',
      key: apiKey,
    });
    const plRes = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
      `${YOUTUBE_API_BASE}/playlistItems?${params.toString()}`,
    );

    if (plRes.status === 403 || plRes.status === 429) {
      return {
        ok: false,
        status: 429,
        code: 'YOUTUBE_QUOTA_EXCEEDED',
        message: 'Kuota harian pencarian sedang penuh. Coba lagi nanti atau tempel tautan lagu satuan.',
      };
    }

    if (!plRes.data?.items || plRes.data.items.length === 0) {
      return {
        ok: false,
        status: 404,
        code: 'PLAYLIST_NOT_FOUND',
        message: 'Playlist tidak ditemukan atau bersifat pribadi.',
      };
    }

    const ids = plRes.data.items
      .map(extractItemVideoId)
      .filter((id): id is string => id !== null);
    const enriched = await enrichVideoDurations(ids, apiKey);
    const fallbackTracks = plRes.data.items
      .map(mapRawVideoToTrack)
      .filter((t): t is Track => t !== null);
    const tracks = enriched.apiResponded ? enriched.tracks : fallbackTracks;

    const payload: SearchPayload = {
      query: rawUrl,
      tracks,
      apiKeyConfigured: true,
      mode: 'url-playlist',
    };
    setCachedValue(cacheKey, payload, RESOLVE_CACHE_TTL_MS);
    return { ok: true, data: payload, cached: false, source: 'youtube-api' };
  }

  if (videoId) {
    if (apiKey) {
      const enriched = await enrichVideoDurations([videoId], apiKey);
      if (enriched.tracks.length > 0) {
        const payload: SearchPayload = {
          query: rawUrl,
          tracks: enriched.tracks,
          apiKeyConfigured: true,
          mode: 'url-video',
        };
        setCachedValue(cacheKey, payload, RESOLVE_CACHE_TTL_MS);
        return { ok: true, data: payload, cached: false, source: 'youtube-api' };
      }
      if (enriched.apiResponded && enriched.hadUnembeddable) {
        return {
          ok: false,
          status: 422,
          code: 'VIDEO_NOT_EMBEDDABLE',
          message: 'Pemilik media menonaktifkan pemutaran embed. Buka tautan sumber langsung.',
        };
      }
    }

    const oembedTrack = await resolveVideoViaOEmbed(videoId);
    if (!oembedTrack) {
      return {
        ok: false,
        status: 404,
        code: 'VIDEO_NOT_FOUND',
        message: 'Lagu tidak ditemukan atau dibatasi oleh pemiliknya.',
      };
    }

    const payload: SearchPayload = {
      query: rawUrl,
      tracks: [oembedTrack],
      apiKeyConfigured: Boolean(apiKey),
      mode: 'url-video',
    };
    setCachedValue(cacheKey, payload, RESOLVE_CACHE_TTL_MS);
    return { ok: true, data: payload, cached: false, source: 'oembed' };
  }

  return {
    ok: false,
    status: 400,
    code: 'INVALID_YOUTUBE_URL',
    message: 'Tautan lagu tidak valid.',
  };
}

interface RawYouTubeChannelItem {
  id?: string | { channelId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
  };
}

function extractItemChannelId(item: RawYouTubeChannelItem): string | null {
  if (typeof item.id === 'string') return item.id.trim() || null;
  if (item.id && typeof item.id === 'object' && typeof item.id.channelId === 'string') {
    return item.id.channelId.trim() || null;
  }
  return null;
}

function inferRelevanceLanguage(query: string): string | undefined {
  const lower = query.toLowerCase();
  if (
    /\b(?:peterpan|noah|tulus|sheila on 7|dewa|mahalini|tiara|lyodra|hindia|nadin|pamungkas|raisa|afgan|isyana|rossa|judika|wali|ungu|nidji|padi|armada|geisha|slank|lagu|cinta|bintang|sebuah|menghapus|indo)\b/.test(
      lower,
    )
  ) {
    return 'id';
  }
  if (/[\uac00-\ud7af]/.test(query)) return 'ko';
  if (/[\u3040-\u30ff]/.test(query)) return 'ja';
  return 'en';
}

function pickBestOfficialChannel(
  artistQuery: string,
  items: readonly RawYouTubeChannelItem[],
): { channelId: string; channelTitle: string } | null {
  const normalizedArtist = normalizeSearchQuery(artistQuery);
  let best: { channelId: string; channelTitle: string; score: number } | null = null;

  for (const item of items) {
    const channelId = extractItemChannelId(item);
    const channelTitle = (item.snippet?.title ?? item.snippet?.channelTitle ?? '').trim();
    if (!channelId || !channelTitle) continue;

    const lowerTitle = channelTitle.toLowerCase();
    let score = 0;
    if (lowerTitle === normalizedArtist) score += 60;
    if (lowerTitle.includes(normalizedArtist)) score += 35;
    if (/\b(?:official|vevo|music|records|entertainment|studios)\b|-\s*topic\b/i.test(lowerTitle)) {
      score += 40;
    }
    if (/\b(?:cover|reaction|fanpage|karaoke|lyrics?)\b/i.test(lowerTitle)) {
      score -= 45;
    }

    if (!best || score > best.score) {
      best = { channelId, channelTitle, score };
    }
  }

  return best ? { channelId: best.channelId, channelTitle: best.channelTitle } : null;
}

export type YouTubeSearchMode = 'track' | 'artist';

/** Search official music videos from an artist's verified channel (max 2 search.list calls on cache miss, 1 on cache hit). */
export async function searchArtistTracks(
  rawArtistQuery: string,
  clientIp = 'anonymous',
  options: { bypassResultCache?: boolean } = {},
): Promise<
  | { ok: true; data: SearchPayload; cached: boolean; source: ApiSource }
  | { ok: false; status: number; code: string; message: string }
> {
  const trimmed = rawArtistQuery.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_QUERY',
      message: 'Kata kunci pencarian harus antara 2 hingga 120 karakter.',
    };
  }

  const normalized = normalizeSearchQuery(trimmed);
  const cacheKey = `artist:${normalized}`;
  if (!options.bypassResultCache) {
    const cached = getCachedValue<SearchPayload>(cacheKey);
    if (cached) {
      console.log('[YouTubeSearch][artist] Full response cache hit:', normalized);
      return { ok: true, data: cached, cached: true, source: 'cache' };
    }
  }

  const apiKey = getServerApiKey();
  if (!apiKey) {
    const matched = filterAndRankSearchTracks(trimmed, collectKnownLocalPool(), 16);
    return {
      ok: true,
      data: {
        query: trimmed,
        tracks: matched,
        apiKeyConfigured: false,
        mode: 'search',
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  if (isSearchRateLimited(clientIp)) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Terlalu banyak pencarian beruntun. Tunggu sebentar atau tempel tautan lagu langsung.',
    };
  }

  const relevanceLanguage = inferRelevanceLanguage(trimmed);
  let channelId = artistCache.get(normalized);
  let resolvedChannelTitle = trimmed;

  if (channelId) {
    console.log('[YouTubeSearch][artist] artistCache HIT:', normalized, '->', channelId);
  } else {
    console.log('[YouTubeSearch][artist] artistCache MISS -> searching channel for:', normalized);
    const channelParams = new URLSearchParams({
      part: 'snippet',
      type: 'channel',
      maxResults: '5',
      q: normalized,
      key: apiKey,
    });
    if (relevanceLanguage) {
      channelParams.set('relevanceLanguage', relevanceLanguage);
    }

    const channelRes = await fetchJsonSafe<{ items?: RawYouTubeChannelItem[] }>(
      `${YOUTUBE_API_BASE}/search?${channelParams.toString()}`,
    );

    if (channelRes.status === 403 || channelRes.status === 429) {
      const fallbackMatches = filterAndRankSearchTracks(trimmed, collectKnownLocalPool(), 16);
      if (fallbackMatches.length > 0) {
        return {
          ok: true,
          data: {
            query: trimmed,
            tracks: fallbackMatches,
            apiKeyConfigured: true,
            mode: 'search',
            quotaLimited: true,
          },
          cached: false,
          source: 'curated-fallback',
        };
      }
      return {
        ok: false,
        status: 429,
        code: 'YOUTUBE_QUOTA_EXCEEDED',
        message:
          'Kuota pencarian harian penuh. Kamu masih bisa memutar lagu dengan menempel tautan lagu langsung.',
      };
    }

    const pickedChannel = channelRes.data?.items
      ? pickBestOfficialChannel(normalized, channelRes.data.items)
      : null;

    if (pickedChannel) {
      channelId = pickedChannel.channelId;
      resolvedChannelTitle = pickedChannel.channelTitle;
      artistCache.set(normalized, channelId);
      console.log('[YouTubeSearch][artist] Cached official channel:', normalized, '->', channelId, resolvedChannelTitle);
    } else {
      console.log('[YouTubeSearch][artist] No dedicated channel found, falling back to filtered official track search:', normalized);
    }
  }

  const videoParams = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoCategoryId: '10',
    order: 'viewCount',
    videoEmbeddable: 'true',
    maxResults: '16',
    key: apiKey,
  });
  if (relevanceLanguage) {
    videoParams.set('relevanceLanguage', relevanceLanguage);
  }

  if (channelId) {
    videoParams.set('channelId', channelId);
    const isLabelChannel = /\b(?:records|studios|entertainment|label|musica)\b/i.test(resolvedChannelTitle);
    if (isLabelChannel) {
      videoParams.set('q', normalized);
    }
  } else {
    videoParams.set('q', normalized);
  }

  console.log('[YouTubeSearch][artist] Fetching channel videos:', {
    normalized,
    channelId: channelId ?? null,
    order: 'viewCount',
    relevanceLanguage,
  });

  const videoRes = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/search?${videoParams.toString()}`,
  );

  if (videoRes.status === 403 || videoRes.status === 429) {
    const fallbackMatches = filterAndRankSearchTracks(trimmed, collectKnownLocalPool(), 16);
    if (fallbackMatches.length > 0) {
      return {
        ok: true,
        data: {
          query: trimmed,
          tracks: fallbackMatches,
          apiKeyConfigured: true,
          mode: 'search',
          quotaLimited: true,
        },
        cached: false,
        source: 'curated-fallback',
      };
    }
    return {
      ok: false,
      status: 429,
      code: 'YOUTUBE_QUOTA_EXCEEDED',
      message:
        'Kuota pencarian harian penuh. Kamu masih bisa memutar lagu dengan menempel tautan lagu langsung.',
    };
  }

  if (!videoRes.data?.items) {
    return {
      ok: false,
      status: 503,
      code: 'YOUTUBE_UPSTREAM_ERROR',
      message: 'Gagal menghubungi layanan pencarian musik. Coba lagi sesaat lagi.',
    };
  }

  const ids = videoRes.data.items
    .map(extractItemVideoId)
    .filter((id): id is string => id !== null);
  const enriched = await enrichVideoDurations(ids, apiKey);
  const fallbackMapped = videoRes.data.items
    .map(mapRawVideoToTrack)
    .filter((t): t is Track => t !== null);

  const rawTracks = enriched.apiResponded ? enriched.tracks : fallbackMapped;
  const officialTracks = filterOfficialMusic(rawTracks, `${trimmed} ${resolvedChannelTitle}`);
  const dedupedOfficial = officialTracks.filter(
    (item, idx, arr) => !arr.slice(0, idx).some((prev) => isSameUnderlyingSong(prev, item)),
  );

  const payload: SearchPayload = {
    query: trimmed,
    tracks: dedupedOfficial,
    apiKeyConfigured: true,
    mode: 'search',
  };
  setCachedValue(cacheKey, payload, SEARCH_CACHE_TTL_MS);

  return { ok: true, data: payload, cached: false, source: 'youtube-api' };
}

/** Search YouTube music tracks with URL short-circuit, normalized cache, official music filtering, and artist mode support. */
export async function searchYouTubeTracks(
  rawQuery: string,
  clientIp = 'anonymous',
  options: { mode?: YouTubeSearchMode; bypassResultCache?: boolean } = {},
): Promise<
  | { ok: true; data: SearchPayload; cached: boolean; source: ApiSource }
  | { ok: false; status: number; code: string; message: string }
> {
  if (options.mode === 'artist') {
    return searchArtistTracks(rawQuery, clientIp, {
      bypassResultCache: options.bypassResultCache,
    });
  }

  const trimmed = rawQuery.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_QUERY',
      message: 'Kata kunci pencarian harus antara 2 hingga 120 karakter.',
    };
  }

  if (extractYouTubeVideoId(trimmed) || extractYouTubePlaylistId(trimmed)) {
    return resolveYouTubeTarget(trimmed);
  }

  const normalized = normalizeSearchQuery(trimmed);
  const cacheKey = `search:${normalized}`;
  if (!options.bypassResultCache) {
    const cached = getCachedValue<SearchPayload>(cacheKey);
    if (cached) {
      return { ok: true, data: cached, cached: true, source: 'cache' };
    }
  }

  const apiKey = getServerApiKey();
  if (!apiKey) {
    const fallbackPool = RELATED_MOOD_POOL.filter((item, idx, arr) =>
      arr.findIndex((other) => other.id === item.id) === idx,
    );
    const matched = filterAndRankSearchTracks(trimmed, fallbackPool, 16);
    return {
      ok: true,
      data: {
        query: trimmed,
        tracks: matched,
        apiKeyConfigured: false,
        mode: 'search',
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  if (isSearchRateLimited(clientIp)) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Terlalu banyak pencarian beruntun. Tunggu sebentar atau tempel tautan lagu langsung.',
    };
  }

  const relevanceLanguage = inferRelevanceLanguage(trimmed);
  const searchParams = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoCategoryId: '10',
    order: 'viewCount',
    videoEmbeddable: 'true',
    maxResults: '16',
    q: normalized,
    key: apiKey,
  });
  if (relevanceLanguage) {
    searchParams.set('relevanceLanguage', relevanceLanguage);
  }

  console.log('[YouTubeSearch][track] Querying YouTube videos:', {
    normalized,
    order: 'viewCount',
    relevanceLanguage,
  });

  const searchRes = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/search?${searchParams.toString()}`,
  );

  if (searchRes.status === 403 || searchRes.status === 429) {
    const fallbackMatches = filterAndRankSearchTracks(trimmed, collectKnownLocalPool(), 16);
    if (fallbackMatches.length > 0) {
      return {
        ok: true,
        data: {
          query: trimmed,
          tracks: fallbackMatches,
          apiKeyConfigured: true,
          mode: 'search',
          quotaLimited: true,
        },
        cached: false,
        source: 'curated-fallback',
      };
    }

    return {
      ok: false,
      status: 429,
      code: 'YOUTUBE_QUOTA_EXCEEDED',
      message:
        'Kuota pencarian harian penuh. Kamu masih bisa memutar lagu dengan menempel tautan lagu langsung.',
    };
  }

  if (!searchRes.data?.items) {
    return {
      ok: false,
      status: 503,
      code: 'YOUTUBE_UPSTREAM_ERROR',
      message: 'Gagal menghubungi layanan pencarian musik. Coba lagi sesaat lagi.',
    };
  }

  const ids = searchRes.data.items
    .map(extractItemVideoId)
    .filter((id): id is string => id !== null);
  const enriched = await enrichVideoDurations(ids, apiKey);
  const fallbackMapped = searchRes.data.items
    .map(mapRawVideoToTrack)
    .filter((t): t is Track => t !== null);

  const rawTracks = (enriched.apiResponded ? enriched.tracks : fallbackMapped).map((track) =>
    track.category ? track : { ...track, category: inferTrackProfile(track).mood },
  );
  const officialRanked = filterAndRankSearchTracks(trimmed, rawTracks, 16, {
    filterOfficial: true,
  });
  const permissiveRanked =
    officialRanked.length > 0 ? officialRanked : filterAndRankSearchTracks(trimmed, rawTracks, 16);
  const dedupedFallback = rawTracks.filter(
    (item, idx, arr) => !arr.slice(0, idx).some((prev) => isSameUnderlyingSong(prev, item)),
  );

  const payload: SearchPayload = {
    query: trimmed,
    tracks: permissiveRanked.length > 0 ? permissiveRanked : dedupedFallback,
    apiKeyConfigured: true,
    mode: 'search',
  };
  setCachedValue(cacheKey, payload, SEARCH_CACHE_TTL_MS);

  return { ok: true, data: payload, cached: false, source: 'youtube-api' };
}

/** Generate deduplicated mood/genre-matched Up Next tracks without consuming YouTube search quota. */
export async function getRecommendedTracksForTrack(anchorTrack: Track): Promise<Track[]> {
  const candidates = collectKnownLocalPool();
  return buildRecommendedQueueTracks(anchorTrack, candidates, 14);
}
