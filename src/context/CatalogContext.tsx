'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { RegionCode, Track } from '@/types/music';
import type { CuratedShelf } from '@/lib/youtube/seeds';
import { CURATED_GLOBAL_TRACKS, RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
import { buildApiUrl } from '@/lib/api/config';
import { extractSongIdentity } from '@/lib/music/recommendations';

interface DiscoverResponse {
  ok: true;
  data: {
    region: RegionCode;
    marketLabel?: string;
    updatedDate?: string;
    tracks: Track[];
    shelves: CuratedShelf[];
    apiKeyConfigured: boolean;
  };
}

interface CatalogContextValue {
  region: RegionCode;
  setRegion: (region: RegionCode) => void;
  marketLabel: string;
  updatedDate: string | null;
  tracks: Track[];
  shelves: CuratedShelf[];
  allPoolTracks: Track[];
  categories: string[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

/** Compute the active daily sync key anchored to 12:00 WIB (UTC+7 -> -05:00 UTC). */
function getClientDailyWibSyncKey(nowMs = Date.now()): string {
  return new Date(nowMs - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Shares trending chart tracks, curated shelves, and categories across Home, Categories, Artists, and Instant Search. */
export function CatalogProvider({ children }: { children: ReactNode }) {
  const [region, setRegion] = useState<RegionCode>('GLOBAL');
  const [loadedRegion, setLoadedRegion] = useState<RegionCode | null>(null);
  const [syncDayKey, setSyncDayKey] = useState<string>(() => getClientDailyWibSyncKey());
  const [marketLabel, setMarketLabel] = useState<string>('Global (US, UK, JP, KR)');
  const [updatedDate, setUpdatedDate] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [shelves, setShelves] = useState<CuratedShelf[]>([]);
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const loading = !error && loadedRegion !== region;

  useEffect(() => {
    const checkDayRollover = () => {
      const nextKey = getClientDailyWibSyncKey();
      setSyncDayKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };
    window.addEventListener('focus', checkDayRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(checkDayRollover, 15 * 60 * 1000);
    return () => {
      window.removeEventListener('focus', checkDayRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(
          buildApiUrl(`/api/youtube/discover?region=${region}&day=${encodeURIComponent(syncDayKey)}`),
          {
            signal: controller.signal,
          },
        );
        const json = (await response.json()) as
          | DiscoverResponse
          | { ok: false; error?: { message?: string } };
        if (!response.ok || !json.ok) {
          throw new Error(
            json.ok ? 'Could not load music catalog.' : json.error?.message || 'Could not load music catalog.',
          );
        }
        if (cancelled) return;
        setTracks(json.data.tracks);
        setShelves(json.data.shelves);
        setMarketLabel(json.data.marketLabel || region);
        setUpdatedDate(json.data.updatedDate ?? null);
        setApiKeyConfigured(Boolean(json.data.apiKeyConfigured));
        setError(null);
        setLoadedRegion(region);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Failed to load music from server.');
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [region, syncDayKey, retryCount]);

  const retry = useCallback(() => {
    setError(null);
    setLoadedRegion(null);
    setRetryCount((prev) => prev + 1);
  }, []);

  const handleSetRegion = useCallback((nextRegion: RegionCode) => {
    setError(null);
    setRegion(nextRegion);
  }, []);

  const allPoolTracks = useMemo(() => {
    const byId = new Map<string, Track>();
    const sourceTracks = apiKeyConfigured && tracks.length > 0 ? tracks : [...tracks, ...shelves.flatMap((s) => s.tracks), ...RELATED_MOOD_POOL];
    for (const item of sourceTracks) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    return Array.from(byId.values());
  }, [apiKeyConfigured, tracks, shelves]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const track of tracks) {
      if (track.category) set.add(track.category);
    }
    for (const shelf of shelves) {
      for (const track of shelf.tracks) {
        if (track.category) set.add(track.category);
      }
    }
    return Array.from(set);
  }, [tracks, shelves]);

  const value = useMemo<CatalogContextValue>(
    () => ({
      region,
      setRegion: handleSetRegion,
      marketLabel,
      updatedDate,
      tracks,
      shelves,
      allPoolTracks,
      categories,
      loading,
      error,
      retry,
    }),
    [region, handleSetRegion, marketLabel, updatedDate, tracks, shelves, allPoolTracks, categories, loading, error, retry],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

const FALLBACK_CATALOG: CatalogContextValue = {
  region: 'GLOBAL',
  setRegion: () => {},
  marketLabel: 'Global (US, UK, JP, KR)',
  updatedDate: null,
  tracks: [...CURATED_GLOBAL_TRACKS],
  shelves: [],
  allPoolTracks: [...RELATED_MOOD_POOL],
  categories: ['Electronic', 'Global Pop', 'Rock & Classics', 'Focus & Chill'],
  loading: false,
  error: null,
  retry: () => {},
};

/** Access shared discover catalog safely with deterministic curated fallback in standalone unit tests. */
export function useCatalog(): CatalogContextValue {
  return useContext(CatalogContext) ?? FALLBACK_CATALOG;
}

export interface ArtistSummary {
  name: string;
  key: string;
  tracks: Track[];
  coverUrl: string;
}

/** Collect verified YouTube music channels in their authentic track list order (without fake score ranking). */
export function groupChannelsInOrder(tracks: readonly Track[]): ArtistSummary[] {
  const groups = new Map<string, ArtistSummary>();
  for (const track of tracks) {
    const cleanChannel = track.channelTitle.replace(/\s*-\s*Topic$/i, '').replace(/vevo$/i, '').trim();
    const displayName = cleanChannel || track.channelTitle;
    const key = displayName.toLowerCase().replace(/[^a-z0-9]/g, '') ||
      extractSongIdentity(track.title, track.channelTitle).primaryArtist;
    const existing = groups.get(key);
    if (existing) {
      if (!existing.tracks.some((item) => item.id === track.id)) {
        existing.tracks.push(track);
      }
    } else {
      groups.set(key, {
        name: displayName,
        key,
        tracks: [track],
        coverUrl: track.thumbnailUrl,
      });
    }
  }
  return Array.from(groups.values());
}

/** Group tracks cleanly into deduplicated artist collections using channel owner first. */
export function groupTracksByArtist(tracks: readonly Track[]): ArtistSummary[] {
  return groupChannelsInOrder(tracks).sort((a, b) => b.tracks.length - a.tracks.length || a.name.localeCompare(b.name));
}
