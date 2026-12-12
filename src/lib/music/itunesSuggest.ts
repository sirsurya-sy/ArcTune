export interface TrackSuggestion {
  key: string;
  title: string;
  trackName: string;
  artist: string;
  thumbnailUrl: string;
  durationSec: number;
}

interface ItunesSearchItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  kind?: string;
}

interface ItunesCacheEntry {
  suggestions: TrackSuggestion[];
  expiresAt: number;
}

const SUGGEST_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const suggestCache = new Map<string, ItunesCacheEntry>();

/** Clear iTunes suggestion cache (used in tests). */
export function clearItunesSuggestCache(): void {
  suggestCache.clear();
}

function normalizeSuggestQuery(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function upgradeArtworkUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return '';
  return trimmed.replace(/100x100bb\.(jpg|jpeg|png|webp)$/i, '300x300bb.$1');
}

/** Fetch zero-quota music autocomplete suggestions from the public iTunes Search API. */
export async function fetchItunesSuggestions(rawQuery: string): Promise<TrackSuggestion[]> {
  const normalized = normalizeSuggestQuery(rawQuery);
  if (normalized.length < 2 || normalized.length > 120) {
    return [];
  }

  const cached = suggestCache.get(normalized);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.suggestions;
  }

  try {
    const params = new URLSearchParams({
      term: normalized,
      media: 'music',
      entity: 'song',
      limit: '10',
    });
    const response = await fetch(`https://itunes.apple.com/search?${params.toString()}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return [];

    const payload = (await response.json()) as { results?: ItunesSearchItem[] };
    const items = Array.isArray(payload.results) ? payload.results : [];

    const seen = new Set<string>();
    const suggestions: TrackSuggestion[] = [];

    for (const item of items) {
      const trackName = item.trackName?.trim();
      const artist = item.artistName?.trim();
      if (!trackName || !artist) continue;

      const dedupeKey = `${artist.toLowerCase()}::${trackName.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const durationSec =
        typeof item.trackTimeMillis === 'number' && Number.isFinite(item.trackTimeMillis)
          ? Math.max(0, Math.round(item.trackTimeMillis / 1000))
          : 0;

      suggestions.push({
        key: `itunes:${item.trackId ?? dedupeKey}`,
        title: `${artist} - ${trackName}`,
        trackName,
        artist,
        thumbnailUrl: upgradeArtworkUrl(item.artworkUrl100),
        durationSec,
      });

      if (suggestions.length >= 8) break;
    }

    if (suggestCache.size > 300) {
      const firstKey = suggestCache.keys().next().value;
      if (firstKey) suggestCache.delete(firstKey);
    }
    suggestCache.set(normalized, {
      suggestions,
      expiresAt: Date.now() + SUGGEST_CACHE_TTL_MS,
    });

    return suggestions;
  } catch {
    return [];
  }
}
