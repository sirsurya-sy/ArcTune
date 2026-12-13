const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_ID_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;

function isYouTubeHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  return (
    host === 'youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  );
}

/** Parse a YouTube video ID from watch, youtu.be, music.youtube.com, shorts, embed, or bare 11-char IDs. */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (VIDEO_ID_REGEX.test(trimmed)) return trimmed;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!isYouTubeHost(parsed.hostname)) return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

  if (host === 'youtu.be') {
    const candidate = parsed.pathname.slice(1).split('/')[0] ?? '';
    return VIDEO_ID_REGEX.test(candidate) ? candidate : null;
  }

  const vParam = parsed.searchParams.get('v');
  if (vParam && VIDEO_ID_REGEX.test(vParam)) {
    return vParam;
  }

  const pathMatch = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
  return pathMatch?.[1] ?? null;
}

/** Parse a YouTube playlist ID from playlist or watch URLs containing ?list=... */
export function extractYouTubePlaylistId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!isYouTubeHost(parsed.hostname)) return null;
  const listParam = parsed.searchParams.get('list');
  if (!listParam || !PLAYLIST_ID_REGEX.test(listParam)) {
    return null;
  }
  return listParam;
}

/** Convert an ISO 8601 YouTube duration (e.g. PT3M45S) into total seconds. */
export function parseIsoDurationToSec(iso: string): number {
  const match = iso.trim().match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;

  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

/** Format track duration for cards/lists, showing --:-- when duration is unknown or live. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '--:--';
  }
  const rounded = Math.floor(seconds);
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/** Format active playback scrubber time, starting at 0:00. */
export function formatPlayerClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0:00';
  }
  return formatDuration(seconds);
}

/** Validate that a value is a 11-character YouTube video ID. */
export function isValidYouTubeVideoId(value: unknown): value is string {
  return typeof value === 'string' && VIDEO_ID_REGEX.test(value);
}

/** Deduplicate and validate up to `limit` alternate YouTube video IDs excluding the primary ID. */
export function sanitizeFallbackVideoIds(
  raw: unknown,
  primaryId: string,
  limit = 3,
): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>([primaryId]);
  const clean: string[] = [];
  for (const item of raw) {
    if (!isValidYouTubeVideoId(item) || seen.has(item)) continue;
    seen.add(item);
    clean.push(item);
    if (clean.length >= limit) break;
  }
  return clean.length > 0 ? clean : undefined;
}

/** Normalize user search text so equivalent queries share server cache entries. */
export function normalizeSearchQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Build the standard YouTube hqdefault thumbnail URL for a validated video ID. */
export function buildYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
