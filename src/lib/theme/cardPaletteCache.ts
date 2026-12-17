import { Hct, argbFromHex, hexFromArgb } from '@material/material-color-utilities';
import { DEFAULT_SEED_COLOR, normalizeHexColor } from '@/lib/theme/m3Theme';
import {
  deriveAmbientTriadFromSeed,
  extractAmbientPaletteFromRgba,
} from '@/lib/theme/extractImageSeed';
import { buildApiUrl } from '@/lib/api/config';
import { isValidYouTubeVideoId } from '@/lib/youtube/parsers';

export interface CardSurfaceColors {
  bg: string;
  border: string;
}

export type AmbientTriad = [string, string, string];

interface CachedTrackPaletteEntry {
  seedHex: string;
  ambientColors: AmbientTriad;
}

const CARD_SEEDS_STORAGE_KEY = 'arctune:v1:card-seeds';
const CARD_AMBIENT_STORAGE_KEY = 'arctune:v1:card-ambients';
const MAX_STORED_SEEDS = 200;
const MAX_CONCURRENT_PALETTE_FETCHES = 6;

const DEFAULT_CARD_COLORS: CardSurfaceColors = {
  bg: '#1E252D',
  border: '#34404C',
};

const seedMemoryCache = new Map<string, string>();
const ambientMemoryCache = new Map<string, AmbientTriad>();
const inFlightRequests = new Map<string, Promise<CachedTrackPaletteEntry | null>>();
const fetchQueue: Array<() => void> = [];
let activeFetchCount = 0;
let storageHydrated = false;

function normalizeAmbientTriad(raw: unknown, fallbackSeed: string): AmbientTriad {
  if (Array.isArray(raw) && raw.length >= 3) {
    const c1 = typeof raw[0] === 'string' ? normalizeHexColor(raw[0], '') : '';
    const c2 = typeof raw[1] === 'string' ? normalizeHexColor(raw[1], '') : '';
    const c3 = typeof raw[2] === 'string' ? normalizeHexColor(raw[2], '') : '';
    if (c1 && c2 && c3) return [c1, c2, c3];
  }
  return deriveAmbientTriadFromSeed(fallbackSeed);
}

function hydrateFromStorage(): void {
  if (storageHydrated || typeof window === 'undefined') return;
  storageHydrated = true;
  try {
    const rawSeeds = window.localStorage.getItem(CARD_SEEDS_STORAGE_KEY);
    if (rawSeeds) {
      const parsed = JSON.parse(rawSeeds) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, hex] of Object.entries(parsed)) {
          if (isValidYouTubeVideoId(id) && typeof hex === 'string') {
            seedMemoryCache.set(id, normalizeHexColor(hex));
          }
        }
      }
    }
    const rawAmbient = window.localStorage.getItem(CARD_AMBIENT_STORAGE_KEY);
    if (rawAmbient) {
      const parsedAmbient = JSON.parse(rawAmbient) as Record<string, unknown>;
      if (parsedAmbient && typeof parsedAmbient === 'object') {
        for (const [id, triad] of Object.entries(parsedAmbient)) {
          if (isValidYouTubeVideoId(id) && Array.isArray(triad) && triad.length >= 3) {
            const fallback = seedMemoryCache.get(id) ?? String(triad[0] ?? '');
            ambientMemoryCache.set(id, normalizeAmbientTriad(triad, fallback));
          }
        }
      }
    }
  } catch {
    // Ignore storage read issues.
  }
}

function persistPaletteEntry(videoId: string, hex: string, ambient: AmbientTriad): void {
  seedMemoryCache.set(videoId, hex);
  ambientMemoryCache.set(videoId, ambient);
  if (typeof window === 'undefined') return;
  try {
    if (seedMemoryCache.size > MAX_STORED_SEEDS) {
      const oldestKey = seedMemoryCache.keys().next().value;
      if (oldestKey) seedMemoryCache.delete(oldestKey);
    }
    if (ambientMemoryCache.size > MAX_STORED_SEEDS) {
      const oldestAmbient = ambientMemoryCache.keys().next().value;
      if (oldestAmbient) ambientMemoryCache.delete(oldestAmbient);
    }
    window.localStorage.setItem(
      CARD_SEEDS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(seedMemoryCache.entries())),
    );
    window.localStorage.setItem(
      CARD_AMBIENT_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(ambientMemoryCache.entries())),
    );
  } catch {
    // Ignore storage quota issues.
  }
}

function pumpQueue(): void {
  while (activeFetchCount < MAX_CONCURRENT_PALETTE_FETCHES && fetchQueue.length > 0) {
    const task = fetchQueue.shift();
    if (task) task();
  }
}

function enqueuePaletteFetch<T>(runner: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeFetchCount += 1;
      runner()
        .then(resolve, reject)
        .finally(() => {
          activeFetchCount = Math.max(0, activeFetchCount - 1);
          pumpQueue();
        });
    };
    fetchQueue.push(start);
    pumpQueue();
  });
}

/** Derive rich cover-matched card background and border colors with crisp white text contrast. */
export function deriveCardColorsFromSeed(seedHex: string | null | undefined): CardSurfaceColors {
  if (!seedHex) return DEFAULT_CARD_COLORS;
  const normalized = normalizeHexColor(seedHex, '');
  if (!normalized) return DEFAULT_CARD_COLORS;

  const hct = Hct.fromInt(argbFromHex(normalized));
  const isNeutral = hct.chroma < 10;
  const cardChroma = isNeutral ? Math.min(8, hct.chroma) : Math.max(22, Math.min(44, hct.chroma * 0.72));
  const bg = hexFromArgb(Hct.from(hct.hue, cardChroma, 25).toInt()).toUpperCase();
  const border = hexFromArgb(Hct.from(hct.hue, cardChroma, 37).toInt()).toUpperCase();
  return { bg, border };
}

/** Read synchronously cached cover seed color for a track if already resolved. */
export function getCachedTrackSeed(videoId: string): string | null {
  hydrateFromStorage();
  return seedMemoryCache.get(videoId) ?? null;
}

/** Read synchronously cached 3-color ambient triad for a track if already resolved. */
export function getCachedTrackAmbient(videoId: string): AmbientTriad | null {
  hydrateFromStorage();
  const cachedAmbient = ambientMemoryCache.get(videoId);
  if (cachedAmbient) return cachedAmbient;
  const cachedSeed = seedMemoryCache.get(videoId);
  return cachedSeed ? deriveAmbientTriadFromSeed(cachedSeed) : null;
}

function fetchTrackPaletteEntry(videoId: string): Promise<CachedTrackPaletteEntry | null> {
  hydrateFromStorage();
  const cachedSeed = seedMemoryCache.get(videoId);
  const cachedAmbient = ambientMemoryCache.get(videoId);
  if (cachedSeed && cachedAmbient) {
    return Promise.resolve({ seedHex: cachedSeed, ambientColors: cachedAmbient });
  }
  if (!isValidYouTubeVideoId(videoId) || typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const existing = inFlightRequests.get(videoId);
  if (existing) return existing;

  const promise = enqueuePaletteFetch(async () => {
    try {
      const res = await fetch(buildApiUrl(`/api/youtube/palette?videoId=${encodeURIComponent(videoId)}`));
      if (!res?.ok) return null;
      const json = (await res.json()) as {
        ok?: boolean;
        data?: { seedHex?: string; ambientColors?: unknown };
      };
      if (json?.ok && json.data?.seedHex) {
        const cleanSeed = normalizeHexColor(json.data.seedHex);
        const cleanAmbient = normalizeAmbientTriad(json.data.ambientColors, cleanSeed);
        persistPaletteEntry(videoId, cleanSeed, cleanAmbient);
        return { seedHex: cleanSeed, ambientColors: cleanAmbient };
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(videoId);
    }
  });

  inFlightRequests.set(videoId, promise);
  return promise;
}

/** Fetch and cache a track's cover seed color via `/api/youtube/palette` with request deduplication. */
export async function fetchTrackSeed(videoId: string): Promise<string | null> {
  const entry = await fetchTrackPaletteEntry(videoId);
  return entry?.seedHex ?? null;
}

/** Fetch and cache a track's 3-color ambient palette triad via `/api/youtube/palette`. */
export async function fetchTrackAmbient(videoId: string): Promise<AmbientTriad | null> {
  const entry = await fetchTrackPaletteEntry(videoId);
  return entry?.ambientColors ?? null;
}

/**
 * Fallback client-side dominant + supporting artwork color extraction via a tiny 24x24 canvas.
 * Handles custom/non-YouTube artwork URLs or offline thumbnails without introducing static colors.
 */
export function extractClientArtworkAmbient(
  trackId: string,
  imageUrl: string,
): Promise<AmbientTriad | null> {
  hydrateFromStorage();
  const cachedAmbient = ambientMemoryCache.get(trackId);
  if (cachedAmbient) return Promise.resolve(cachedAmbient);
  if (typeof window === 'undefined' || typeof Image === 'undefined' || !imageUrl) {
    return Promise.resolve(null);
  }

  return new Promise<AmbientTriad | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (result: AmbientTriad | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), 3500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const pixelData = ctx.getImageData(0, 0, size, size).data;
        const extracted = extractAmbientPaletteFromRgba(pixelData, size, size, DEFAULT_SEED_COLOR);
        seedMemoryCache.set(trackId, extracted.seedHex);
        ambientMemoryCache.set(trackId, extracted.ambientColors);
        finish(extracted.ambientColors);
      } catch {
        // Cross-origin image without CORS headers cannot be read via canvas cleanly.
        finish(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = imageUrl;
  });
}
