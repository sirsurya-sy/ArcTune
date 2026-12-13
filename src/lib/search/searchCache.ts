import type { Track } from '@/types/music';
import {
  isValidYouTubeVideoId,
  normalizeSearchQuery,
  sanitizeFallbackVideoIds,
} from '@/lib/youtube/parsers';

export const SEARCH_CACHE_STORAGE_KEY = 'arctune:v1:search-cache';
export const CLIENT_SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHED_QUERIES = 50;

interface StoredSearchEntry {
  tracks: Track[];
  savedAt: number;
}

type StoredSearchMap = Record<string, StoredSearchEntry>;

function isValidCachedTrack(value: unknown): value is Track {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    isValidYouTubeVideoId(candidate.id) &&
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.channelTitle === 'string' &&
    typeof candidate.thumbnailUrl === 'string' &&
    typeof candidate.durationSec === 'number' &&
    Number.isFinite(candidate.durationSec) &&
    candidate.durationSec >= 0
  );
}

function sanitizeCachedTrack(track: Track): Track {
  const clean: Track = { ...track };
  const fallbackIds = sanitizeFallbackVideoIds(clean.fallbackIds, clean.id);
  if (fallbackIds) {
    clean.fallbackIds = fallbackIds;
  } else {
    delete clean.fallbackIds;
  }
  return clean;
}

function readSearchCacheMap(): StoredSearchMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SEARCH_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

    const now = Date.now();
    const cleaned: StoredSearchMap = {};
    for (const [key, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Record<string, unknown>;
      if (typeof candidate.savedAt !== 'number' || now - candidate.savedAt > CLIENT_SEARCH_CACHE_TTL_MS) {
        continue;
      }
      if (!Array.isArray(candidate.tracks)) continue;
      const tracks = candidate.tracks.filter(isValidCachedTrack).map(sanitizeCachedTrack);
      if (tracks.length > 0) {
        cleaned[key] = { tracks, savedAt: candidate.savedAt };
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeSearchCacheMap(map: StoredSearchMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEARCH_CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

/** Retrieve cached YouTube tracks for a query from browser localStorage if fresh. */
export function getCachedSearchTracks(rawQuery: string): Track[] | null {
  const key = normalizeSearchQuery(rawQuery);
  if (key.length < 2) return null;
  const map = readSearchCacheMap();
  return map[key]?.tracks ?? null;
}

/** Persist resolved YouTube search tracks in browser localStorage for zero-quota repeat searches. */
export function saveCachedSearchTracks(rawQuery: string, tracks: readonly Track[]): void {
  const key = normalizeSearchQuery(rawQuery);
  if (key.length < 2 || tracks.length === 0) return;

  const validTracks = tracks.filter(isValidCachedTrack).map(sanitizeCachedTrack);
  if (validTracks.length === 0) return;

  const map = readSearchCacheMap();
  map[key] = { tracks: validTracks, savedAt: Date.now() };

  const sortedEntries = Object.entries(map)
    .sort(([, a], [, b]) => b.savedAt - a.savedAt)
    .slice(0, MAX_CACHED_QUERIES);

  writeSearchCacheMap(Object.fromEntries(sortedEntries));
}

/** Collect deduplicated playable tracks across all unexpired cached search entries. */
export function getAllCachedSearchTracks(): Track[] {
  const map = readSearchCacheMap();
  const byId = new Map<string, Track>();
  for (const entry of Object.values(map)) {
    for (const track of entry.tracks) {
      if (!byId.has(track.id)) {
        byId.set(track.id, track);
      }
    }
  }
  return Array.from(byId.values());
}
