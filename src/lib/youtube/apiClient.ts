import type { ApiSource, RegionCode, Track } from '@/types/music';
import {
  GLOBAL_SOURCE_MARKETS,
  MARKET_BY_CODE,
  YOUTUBE_SUPPORTED_MARKETS,
} from '@/lib/youtube/markets';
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
  extractSongIdentity,
  filterAndRankSearchTracks,
  filterOfficialMusic,
  inferTrackLanguage,
  inferTrackProfile,
  isSameUnderlyingSong,
} from '@/lib/music/recommendations';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const DISCOVER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_YOUTUBE_RETENTION_MS = 29 * 24 * 60 * 60 * 1000; // Enforce < 30 days non-authorized YouTube API data retention.
const REC_CACHE_TTL_MS = 4 * 60 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RESOLVE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_SEARCHES = 25;

const LEGACY_SEED_IDS: readonly string[] = Array.from(
  new Set([...CURATED_GLOBAL_TRACKS, ...RELATED_MOOD_POOL].map((item) => item.id)),
);

/** Compute the active daily sync key anchored cleanly to 12:00 WIB (UTC+7 -> +07:00 - 12h = -05:00 UTC). */
export function getDailyWibSyncKey(nowMs = Date.now()): string {
  return new Date(nowMs - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const lastValidDiscoverMap = new Map<RegionCode, { value: DiscoverPayload; fetchedAt: number }>();
const ipRateBuckets = new Map<string, number[]>();
export const artistCache = new Map<string, string>();

/** Clear in-memory server caches, artist channel cache, and rate-limit buckets (used in tests). */
export function clearYouTubeServerCache(): void {
  memoryCache.clear();
  lastValidDiscoverMap.clear();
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

function collectKnownLocalPool(includeLegacySeeds = true): Track[] {
  const byId = new Map<string, Track>();
  for (const [key, entry] of memoryCache.entries()) {
    if (Date.now() > entry.expiresAt) continue;
    if (key.startsWith('discover:')) {
      const payload = entry.value as DiscoverPayload | undefined;
      if (payload?.tracks?.length) {
        for (const track of payload.tracks) {
          if (!byId.has(track.id)) byId.set(track.id, track);
        }
      }
    } else if (key.startsWith('search:') || key.startsWith('artist:')) {
      const payload = entry.value as SearchPayload | undefined;
      if (payload?.tracks?.length) {
        for (const track of payload.tracks) {
          if (!byId.has(track.id)) byId.set(track.id, track);
        }
      }
    }
  }
  if (includeLegacySeeds) {
    for (const track of [...CURATED_GLOBAL_TRACKS, ...RELATED_MOOD_POOL]) {
      if (!byId.has(track.id)) byId.set(track.id, track);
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
    videoOwnerChannelTitle?: string;
    publishedAt?: string;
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
  statistics?: {
    viewCount?: string;
    likeCount?: string;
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
  const channelTitle =
    item.snippet?.videoOwnerChannelTitle?.trim() ||
    item.snippet?.channelTitle?.trim() ||
    'YouTube Music';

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

  const parsedViewCount = item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined;
  const viewCount =
    parsedViewCount !== undefined && Number.isFinite(parsedViewCount) && parsedViewCount >= 0
      ? parsedViewCount
      : undefined;
  const publishedAt = item.snippet?.publishedAt;

  const baseTrack: Track = {
    id,
    title,
    channelTitle,
    thumbnailUrl,
    durationSec,
    ...(viewCount !== undefined ? { viewCount } : {}),
    ...(publishedAt ? { publishedAt } : {}),
  };

  return {
    ...baseTrack,
    category: inferTrackProfile(baseTrack).mood,
    language: inferTrackLanguage(baseTrack),
  };
}

async function fetchJsonSafe<T>(
  url: string,
  nextOptions?: { revalidate?: number; tags?: string[] },
): Promise<{ status: number; data: T | null }> {
  const init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {
    signal: AbortSignal.timeout(8000),
  };
  if (nextOptions && !process.env.VITEST) {
    init.next = nextOptions;
  }
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    return { status: 0, data: null };
  }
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
    part: 'snippet,contentDetails,status,statistics',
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

async function fetchPlaylistVideoIds(
  playlistId: string,
  apiKey: string,
  maxResults = 35,
): Promise<{ status: number; items: RawYouTubeVideoItem[]; ids: string[] }> {
  const params = new URLSearchParams({
    part: 'snippet',
    playlistId,
    maxResults: String(maxResults),
    key: apiKey,
  });
  const res = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/playlistItems?${params.toString()}`,
  );
  const items = res.data?.items ?? [];
  const ids = items.map(extractItemVideoId).filter((id): id is string => id !== null);
  return { status: res.status, items, ids };
}

function isQualityMusicChartTrack(track: Track): boolean {
  if (track.durationSec > 0 && track.durationSec < 55) return false;
  if (/\b(?:unboxing|tutorial|walkthrough|gameplay|reaction|review|podcast|interview|trailer|#shorts)\b/i.test(track.title)) {
    return false;
  }
  return true;
}

interface RawYouTubeCategoryItem {
  id?: string;
  snippet?: {
    title?: string;
    assignable?: boolean;
  };
}

/** Resolve the official YouTube "Music" video category ID via videoCategories.list per region (cached daily). */
export async function resolveMusicCategoryId(
  region: RegionCode,
  apiKey: string,
  forceRefresh = false,
): Promise<{ categoryId: string; status: number }> {
  const syncKey = getDailyWibSyncKey();
  const cacheKey = `category:${region}:${syncKey}`;
  if (!forceRefresh) {
    const cached = getCachedValue<string>(cacheKey);
    if (cached) {
      return { categoryId: cached, status: 200 };
    }
  }

  const params = new URLSearchParams({
    part: 'snippet',
    regionCode: region,
    key: apiKey,
  });
  const res = await fetchJsonSafe<{ items?: RawYouTubeCategoryItem[] }>(
    `${YOUTUBE_API_BASE}/videoCategories?${params.toString()}`,
    { revalidate: 86400, tags: ['youtube-trends', `youtube-category-${region}`] },
  );

  const items = res.data?.items ?? [];
  const exactMusic = items.find(
    (item) =>
      item.id &&
      item.snippet?.assignable !== false &&
      item.snippet?.title?.trim().toLowerCase() === 'music',
  );
  const partialMusic =
    exactMusic ??
    items.find(
      (item) =>
        item.id &&
        item.snippet?.assignable !== false &&
        Boolean(item.snippet?.title && /\bmusic\b/i.test(item.snippet.title)),
    );

  const categoryId = partialMusic?.id?.trim() || '10';
  if (items.length > 0) {
    setCachedValue(cacheKey, categoryId, DISCOVER_CACHE_TTL_MS);
  }
  return { categoryId, status: res.status };
}

async function resolveVideoViaOEmbed(videoId: string): Promise<Track | null> {
  const target = `https://www.youtube.com/watch?v=${videoId}`;
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(target)}&format=json`;
  const res = await fetchJsonSafe<{ title?: string; author_name?: string }>(url);
  if (!res.data?.title) return null;

  const baseTrack: Track = {
    id: videoId,
    title: res.data.title.trim(),
    channelTitle: res.data.author_name?.trim() || 'YouTube',
    thumbnailUrl: buildYouTubeThumbnailUrl(videoId),
    durationSec: 0,
  };
  return {
    ...baseTrack,
    category: inferTrackProfile(baseTrack).mood,
    language: inferTrackLanguage(baseTrack),
  };
}

export interface DiscoverPayload {
  region: RegionCode;
  marketLabel: string;
  musicCategoryId?: string;
  tracks: Track[];
  shelves: readonly CuratedShelf[];
  apiKeyConfigured: boolean;
  quotaLimited?: boolean;
  updatedDate?: string;
  syncedAt?: string;
}

/**
 * Load authentic YouTube Data API v3 `mostPopular` music trends for combined Global (`US`, `GB`, `JP`, `KR`) or a single market (`ID`, `US`, `JP`, `KR`, `GB`).
 * Preserves YouTube's official `mostPopular` order without synthetic scores.
 */
export async function getDiscoverTracks(
  region: RegionCode = 'GLOBAL',
  options: { forceRefresh?: boolean } = {},
): Promise<{
  data: DiscoverPayload;
  cached: boolean;
  source: ApiSource;
}> {
  const apiKey = getServerApiKey();
  const syncKey = getDailyWibSyncKey();
  const market = MARKET_BY_CODE[region] ?? MARKET_BY_CODE.GLOBAL;
  const cacheKey = `discover:${region}:${syncKey}`;

  if (!options.forceRefresh) {
    const cached = getCachedValue<DiscoverPayload>(cacheKey);
    if (cached) {
      return { data: cached, cached: true, source: 'cache' };
    }
  }

  if (region === 'GLOBAL') {
    const marketResults = await Promise.all(
      GLOBAL_SOURCE_MARKETS.map((code) => getDiscoverTracks(code, options)),
    );
    const mixedTracks: Track[] = [];
    const seenIds = new Set<string>();
    const maxLen = Math.max(0, ...marketResults.map((res) => res.data.tracks.length));

    for (let idx = 0; idx < maxLen; idx += 1) {
      for (const res of marketResults) {
        const item = res.data.tracks[idx];
        if (!item || seenIds.has(item.id)) continue;
        if (mixedTracks.some((existing) => isSameUnderlyingSong(existing, item))) continue;
        seenIds.add(item.id);
        mixedTracks.push(item);
      }
    }

    const anyQuotaLimited = marketResults.some((r) => Boolean(r.data.quotaLimited));
    const hasYouTubeData = marketResults.some(
      (r) => r.source === 'youtube-api' || r.source === 'cache',
    );
    const allFromCache = marketResults.every((r) => r.cached);
    const musicCategoryId = marketResults.find((r) => r.data.musicCategoryId)?.data.musicCategoryId;

    const payload: DiscoverPayload = {
      region: 'GLOBAL',
      marketLabel: MARKET_BY_CODE.GLOBAL.countryName,
      musicCategoryId,
      tracks: mixedTracks.length > 0 ? mixedTracks : [...CURATED_GLOBAL_TRACKS],
      shelves: CURATED_SHELVES,
      apiKeyConfigured: Boolean(apiKey),
      quotaLimited: anyQuotaLimited,
      updatedDate: syncKey,
      syncedAt: new Date().toISOString(),
    };

    if (hasYouTubeData) {
      setCachedValue(cacheKey, payload, DISCOVER_CACHE_TTL_MS);
      lastValidDiscoverMap.set('GLOBAL', { value: payload, fetchedAt: Date.now() });
    }

    return {
      data: payload,
      cached: hasYouTubeData && allFromCache && !options.forceRefresh,
      source: hasYouTubeData ? (allFromCache && !options.forceRefresh ? 'cache' : 'youtube-api') : 'curated-fallback',
    };
  }

  const getValidStaleFallback = (): DiscoverPayload | null => {
    const entry = lastValidDiscoverMap.get(region);
    if (!entry) return null;
    if (Date.now() - entry.fetchedAt >= MAX_YOUTUBE_RETENTION_MS) {
      lastValidDiscoverMap.delete(region);
      return null;
    }
    return entry.value;
  };

  if (!apiKey) {
    const lastValid = getValidStaleFallback();
    if (lastValid) {
      return {
        data: lastValid,
        cached: true,
        source: 'cache',
      };
    }
    return {
      data: {
        region,
        marketLabel: market.countryName,
        tracks: [...CURATED_GLOBAL_TRACKS],
        shelves: CURATED_SHELVES,
        apiKeyConfigured: false,
        updatedDate: syncKey,
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  const catResult = await resolveMusicCategoryId(region, apiKey, Boolean(options.forceRefresh));
  const mostPopularParams = new URLSearchParams({
    part: 'snippet,contentDetails,status,statistics',
    chart: 'mostPopular',
    videoCategoryId: catResult.categoryId,
    regionCode: region,
    maxResults: '50',
    key: apiKey,
  });

  const popularRes = await fetchJsonSafe<{ items?: RawYouTubeVideoItem[] }>(
    `${YOUTUBE_API_BASE}/videos?${mostPopularParams.toString()}`,
    {
      revalidate: 86400,
      tags: ['youtube-trends', `youtube-trends-${region}`],
    },
  );

  const hitQuotaLimit =
    catResult.status === 403 ||
    catResult.status === 429 ||
    popularRes.status === 403 ||
    popularRes.status === 429;

  const authenticTracks = (popularRes.data?.items ?? [])
    .filter(isPlayableEmbeddableItem)
    .map(mapRawVideoToTrack)
    .filter((t): t is Track => t !== null)
    .filter(isQualityMusicChartTrack);

  const deduped: Track[] = [];
  for (const item of authenticTracks) {
    if (!deduped.some((existing) => isSameUnderlyingSong(existing, item))) {
      deduped.push(item);
    }
    if (deduped.length >= 50) break;
  }

  if (deduped.length === 0) {
    const lastValid = getValidStaleFallback();
    if (lastValid) {
      return {
        data: {
          ...lastValid,
          quotaLimited: hitQuotaLimit || lastValid.quotaLimited,
        },
        cached: true,
        source: 'cache',
      };
    }
    return {
      data: {
        region,
        marketLabel: market.countryName,
        musicCategoryId: catResult.categoryId,
        tracks: [...CURATED_GLOBAL_TRACKS],
        shelves: CURATED_SHELVES,
        apiKeyConfigured: true,
        quotaLimited: hitQuotaLimit,
        updatedDate: syncKey,
      },
      cached: false,
      source: 'curated-fallback',
    };
  }

  const payload: DiscoverPayload = {
    region,
    marketLabel: market.countryName,
    musicCategoryId: catResult.categoryId,
    tracks: deduped,
    shelves: CURATED_SHELVES,
    apiKeyConfigured: true,
    updatedDate: syncKey,
    syncedAt: new Date().toISOString(),
  };

  setCachedValue(cacheKey, payload, DISCOVER_CACHE_TTL_MS);
  lastValidDiscoverMap.set(region, { value: payload, fetchedAt: Date.now() });

  return { data: payload, cached: false, source: 'youtube-api' };
}

export interface MarketSyncSummary {
  region: RegionCode;
  marketLabel: string;
  musicCategoryId?: string;
  trackCount: number;
  source: ApiSource;
  quotaLimited?: boolean;
}

/** Pre-sync all separate YouTube regional markets (`ID`, `US`, `JP`, `KR`, `GB`) for the scheduled 12:00 WIB daily refresh. */
export async function syncAllYouTubeMarketTrends(
  options: { forceRefresh?: boolean } = { forceRefresh: true },
): Promise<{ syncKey: string; syncedAt: string; markets: MarketSyncSummary[] }> {
  const syncKey = getDailyWibSyncKey();
  const markets: MarketSyncSummary[] = [];

  for (const market of YOUTUBE_SUPPORTED_MARKETS) {
    const res = await getDiscoverTracks(market.code, {
      forceRefresh: options.forceRefresh ?? true,
    });
    markets.push({
      region: market.code,
      marketLabel: res.data.marketLabel,
      musicCategoryId: res.data.musicCategoryId,
      trackCount: res.data.tracks.length,
      source: res.source,
      quotaLimited: res.data.quotaLimited,
    });
  }

  // Rebuild combined Global (US, GB, JP, KR) payload directly from freshly synced regional caches.
  memoryCache.delete(`discover:GLOBAL:${syncKey}`);
  await getDiscoverTracks('GLOBAL', { forceRefresh: false });

  return {
    syncKey,
    syncedAt: new Date().toISOString(),
    markets,
  };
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
    const knownFallback = oembedTrack ?? collectKnownLocalPool(true).find((t) => t.id === videoId) ?? null;
    if (!knownFallback) {
      return {
        ok: false,
        status: 404,
        code: 'VIDEO_NOT_FOUND',
        message: 'Lagu tidak ditemukan atau dibatasi oleh pemiliknya.',
      };
    }

    const payload: SearchPayload = {
      query: rawUrl,
      tracks: [knownFallback],
      apiKeyConfigured: Boolean(apiKey),
      mode: 'url-video',
    };
    setCachedValue(cacheKey, payload, RESOLVE_CACHE_TTL_MS);
    return { ok: true, data: payload, cached: false, source: oembedTrack ? 'oembed' : 'cache' };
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
  const inferred = inferTrackLanguage({
    title: query,
    channelTitle: '',
    category: undefined,
    language: undefined,
  });
  if (inferred === 'id') return 'id';
  if (inferred === 'ko') return 'ko';
  if (inferred === 'ja') return 'ja';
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

/**
 * Generate fresh, non-repetitive Up Next recommendations tailored to the anchor track's artist,
 * mood/genre, language/region, and current YouTube trends using low-quota Mix + Chart signals.
 */
export async function getRecommendedTracksForTrack(
  anchorTrack: Track,
  excludeIds: readonly string[] = [],
): Promise<Track[]> {
  const apiKey = getServerApiKey();
  const targetLang = inferTrackLanguage(anchorTrack);
  const targetProfile = inferTrackProfile(anchorTrack);
  const targetIdentity = extractSongIdentity(anchorTrack.title, anchorTrack.channelTitle);
  const dateKey = getDailyWibSyncKey();
  const cacheKey = `rec:${anchorTrack.id}:${dateKey}`;

  const cached = getCachedValue<Track[]>(cacheKey);
  if (cached && cached.length > 0) {
    if (excludeIds.length === 0) return cached;
    const excludeSet = new Set(excludeIds);
    const filtered = cached.filter((t) => !excludeSet.has(t.id));
    if (filtered.length >= 4) return filtered;
  }

  if (!apiKey) {
    return buildRecommendedQueueTracks(anchorTrack, collectKnownLocalPool(true), 16, {
      excludeIds,
      legacySeedIds: LEGACY_SEED_IDS,
    });
  }

  const regionForAnchor: RegionCode =
    targetLang === 'id'
      ? 'ID'
      : targetLang === 'ja'
        ? 'JP'
        : targetLang === 'ko'
          ? 'KR'
          : 'US';
  const [rdRes, discoverRes] = await Promise.all([
    fetchPlaylistVideoIds(`RD${anchorTrack.id}`, apiKey, 25),
    getDiscoverTracks(regionForAnchor),
  ]);

  let rdTracks: Track[] = [];
  if (rdRes.ids.length > 0) {
    const rdIds = rdRes.ids.filter((id) => id !== anchorTrack.id);
    const enrichedRd = await enrichVideoDurations(rdIds.slice(0, 25), apiKey);
    rdTracks = enrichedRd.apiResponded
      ? enrichedRd.tracks
      : rdRes.items.map(mapRawVideoToTrack).filter((t): t is Track => t !== null);
  }

  const chartTracks = discoverRes.data.tracks;
  const knownDynamicPool = collectKnownLocalPool(false);
  const combinedDynamic: Track[] = [...rdTracks, ...chartTracks, ...knownDynamicPool];

  const hasArtist = targetIdentity.primaryArtist && targetIdentity.primaryArtist !== 'unknown';
  const sameArtistCount = hasArtist
    ? combinedDynamic.filter((cand) => {
        if (isSameUnderlyingSong(anchorTrack, cand)) return false;
        const candId = extractSongIdentity(cand.title, cand.channelTitle);
        return (
          candId.primaryArtist === targetIdentity.primaryArtist ||
          candId.primaryArtist.includes(targetIdentity.primaryArtist)
        );
      }).length
    : 0;

  // Fetch same-artist official tracks if the watch mix didn't already supply >= 2 distinct songs by that artist.
  if (hasArtist && sameArtistCount < 2) {
    const artistRes = await searchArtistTracks(targetIdentity.primaryArtist, 'internal-rec').catch(
      () => null,
    );
    if (artistRes?.ok && artistRes.data.tracks.length > 0) {
      combinedDynamic.push(...artistRes.data.tracks);
    }
  }

  // If language+mood candidates are still sparse, fetch fresh trending tracks for that mood+language.
  const matchingLangCount = combinedDynamic.filter(
    (cand) =>
      !isSameUnderlyingSong(anchorTrack, cand) &&
      inferTrackLanguage(cand) === targetLang,
  ).length;
  if (matchingLangCount < 8) {
    const moodSearch = await searchYouTubeTracks(targetProfile.searchQuery, 'internal-rec').catch(
      () => null,
    );
    if (moodSearch?.ok && moodSearch.data.tracks.length > 0) {
      combinedDynamic.push(...moodSearch.data.tracks);
    }
  }

  const preferredIds = rdTracks.map((t) => t.id);
  const dynamicOnly = buildRecommendedQueueTracks(anchorTrack, combinedDynamic, 16, {
    excludeIds,
    preferredIds,
  });

  if (dynamicOnly.length >= 6) {
    setCachedValue(cacheKey, dynamicOnly, REC_CACHE_TTL_MS);
    return dynamicOnly;
  }

  const withFallback = buildRecommendedQueueTracks(
    anchorTrack,
    [...combinedDynamic, ...collectKnownLocalPool(true)],
    16,
    {
      excludeIds,
      preferredIds,
      legacySeedIds: LEGACY_SEED_IDS,
    },
  );
  setCachedValue(cacheKey, withFallback, REC_CACHE_TTL_MS);
  return withFallback;
}
