import type { Playlist, Track } from '@/types/music';
import { isValidYouTubeVideoId, sanitizeFallbackVideoIds } from '@/lib/youtube/parsers';

export const LIBRARY_STORAGE_KEY = 'arctune:v1:library';
const MAX_RECENTLY_PLAYED = 50;
const MAX_COVER_DATA_URL_CHARS = 400_000;
const MAX_COVER_HTTP_URL_CHARS = 2048;
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

export interface LibraryData {
  version: 1;
  likedTracks: Track[];
  playlists: Playlist[];
  recentlyPlayed: Track[];
  followedArtists?: string[];
  presavedReleaseIds?: string[];
}

export function createEmptyLibrary(): LibraryData {
  return {
    version: 1,
    likedTracks: [],
    playlists: [],
    recentlyPlayed: [],
    followedArtists: [],
    presavedReleaseIds: [],
  };
}

function isValidTrack(value: unknown): value is Track {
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

function sanitizeTrack(value: unknown): Track | null {
  if (!isValidTrack(value)) return null;
  const fallbackIds = sanitizeFallbackVideoIds(value.fallbackIds, value.id);
  return {
    id: value.id,
    title: value.title.trim(),
    channelTitle: value.channelTitle.trim() || 'YouTube',
    thumbnailUrl: value.thumbnailUrl,
    durationSec: value.durationSec,
    ...(typeof value.category === 'string' ? { category: value.category } : {}),
    ...(fallbackIds ? { fallbackIds } : {}),
  };
}

/** Validate and normalize a user-entered HTTP(S) cover image URL. */
export function validateCoverImageUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; reason: 'invalidUrl' } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_COVER_HTTP_URL_CHARS) {
    return { ok: false, reason: 'invalidUrl' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, reason: 'invalidUrl' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, reason: 'invalidUrl' };
  }
}

/** Normalize a persisted playlist cover URL (safe raster data URL or HTTP(S) URL). */
export function normalizePlaylistCoverUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('data:')) {
    if (trimmed.length <= MAX_COVER_DATA_URL_CHARS && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
      return trimmed;
    }
    return undefined;
  }

  const parsed = validateCoverImageUrl(trimmed);
  return parsed.ok ? parsed.url : undefined;
}

function sanitizePlaylist(value: unknown): Playlist | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') return null;
  const name = candidate.name.trim();
  if (!candidate.id.trim() || !name) return null;

  const rawTracks = Array.isArray(candidate.tracks) ? candidate.tracks : [];
  const tracks = rawTracks.map(sanitizeTrack).filter((t): t is Track => t !== null);
  const coverUrl = normalizePlaylistCoverUrl(candidate.coverUrl);

  return {
    id: candidate.id,
    name,
    ...(typeof candidate.description === 'string' ? { description: candidate.description } : {}),
    ...(coverUrl ? { coverUrl } : {}),
    tracks,
    createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : Date.now(),
    updatedAt: typeof candidate.updatedAt === 'number' ? candidate.updatedAt : Date.now(),
  };
}

function sanitizeLibraryData(value: unknown): LibraryData {
  if (!value || typeof value !== 'object') {
    return createEmptyLibrary();
  }
  const candidate = value as Record<string, unknown>;
  const likedTracks = Array.isArray(candidate.likedTracks)
    ? candidate.likedTracks.map(sanitizeTrack).filter((t): t is Track => t !== null)
    : [];
  const playlists = Array.isArray(candidate.playlists)
    ? candidate.playlists.map(sanitizePlaylist).filter((p): p is Playlist => p !== null)
    : [];
  const recentlyPlayed = Array.isArray(candidate.recentlyPlayed)
    ? candidate.recentlyPlayed
        .map(sanitizeTrack)
        .filter((t): t is Track => t !== null)
        .slice(0, MAX_RECENTLY_PLAYED)
    : [];
  const followedArtists = Array.isArray(candidate.followedArtists)
    ? Array.from(
        new Set(
          candidate.followedArtists
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter((item) => item.length > 0),
        ),
      ).slice(0, 100)
    : [];
  const presavedReleaseIds = Array.isArray(candidate.presavedReleaseIds)
    ? Array.from(
        new Set(
          candidate.presavedReleaseIds
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter((item) => item.length > 0),
        ),
      ).slice(0, 100)
    : [];

  return {
    version: 1,
    likedTracks,
    playlists,
    recentlyPlayed,
    followedArtists,
    presavedReleaseIds,
  };
}

/** Load and validate ArcTune local library data from browser localStorage. */
export function loadLibraryFromStorage(): LibraryData {
  if (typeof window === 'undefined') return createEmptyLibrary();
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return createEmptyLibrary();
    return sanitizeLibraryData(JSON.parse(raw));
  } catch {
    return createEmptyLibrary();
  }
}

/** Persist ArcTune library data safely to localStorage. */
export function saveLibraryToStorage(data: LibraryData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Toggle a track inside Liked Songs. */
export function toggleLikedTrack(data: LibraryData, track: Track): LibraryData {
  const exists = data.likedTracks.some((item) => item.id === track.id);
  const likedTracks = exists
    ? data.likedTracks.filter((item) => item.id !== track.id)
    : [track, ...data.likedTracks];
  return { ...data, likedTracks };
}

/** Record a played track at the front of recentlyPlayed, capped at 50 deduplicated tracks. */
export function recordRecentlyPlayed(data: LibraryData, track: Track): LibraryData {
  const filtered = data.recentlyPlayed.filter((item) => item.id !== track.id);
  return {
    ...data,
    recentlyPlayed: [track, ...filtered].slice(0, MAX_RECENTLY_PLAYED),
  };
}

/** Toggle following status for an artist name cleanly using case-insensitive matching. */
export function toggleFollowedArtist(data: LibraryData, rawArtistName: string): LibraryData {
  const name = rawArtistName.trim();
  if (!name) return data;
  const current = data.followedArtists ?? [];
  const norm = name.toLowerCase();
  const exists = current.some((item) => item.toLowerCase() === norm);
  const followedArtists = exists
    ? current.filter((item) => item.toLowerCase() !== norm)
    : [name, ...current];
  return { ...data, followedArtists };
}

/** Toggle pre-save bookmark status for an upcoming release ID. */
export function togglePresavedRelease(data: LibraryData, releaseId: string): LibraryData {
  const id = releaseId.trim();
  if (!id) return data;
  const current = data.presavedReleaseIds ?? [];
  const exists = current.includes(id);
  const presavedReleaseIds = exists
    ? current.filter((item) => item !== id)
    : [id, ...current];
  return { ...data, presavedReleaseIds };
}

function generatePlaylistId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Create a new local playlist and return updated library + created playlist. */
export function createPlaylist(
  data: LibraryData,
  rawName: string,
  description?: string,
  initialTracks: readonly Track[] = [],
  coverUrl?: string,
): { library: LibraryData; playlist: Playlist } {
  const name = rawName.trim() || 'Playlist Baru';
  const now = Date.now();
  const normalizedCover = normalizePlaylistCoverUrl(coverUrl);
  const playlist: Playlist = {
    id: generatePlaylistId(),
    name,
    ...(description?.trim() ? { description: description.trim() } : {}),
    ...(normalizedCover ? { coverUrl: normalizedCover } : {}),
    tracks: [...initialTracks],
    createdAt: now,
    updatedAt: now,
  };
  return {
    library: { ...data, playlists: [playlist, ...data.playlists] },
    playlist,
  };
}

/** Update or clear a playlist's custom cover image. */
export function updatePlaylistCover(
  data: LibraryData,
  playlistId: string,
  rawCoverUrl?: string | null,
): LibraryData {
  const trimmed = typeof rawCoverUrl === 'string' ? rawCoverUrl.trim() : '';
  if (!trimmed) {
    return {
      ...data,
      playlists: data.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const { coverUrl: _cleared, ...rest } = pl;
        return { ...rest, updatedAt: Date.now() };
      }),
    };
  }

  const normalizedCover = normalizePlaylistCoverUrl(trimmed);
  if (!normalizedCover) return data;

  return {
    ...data,
    playlists: data.playlists.map((pl) =>
      pl.id === playlistId ? { ...pl, coverUrl: normalizedCover, updatedAt: Date.now() } : pl,
    ),
  };
}

/** Rename an existing local playlist. */
export function renamePlaylist(
  data: LibraryData,
  playlistId: string,
  rawName: string,
): LibraryData {
  const name = rawName.trim();
  if (!name) return data;
  return {
    ...data,
    playlists: data.playlists.map((pl) =>
      pl.id === playlistId ? { ...pl, name, updatedAt: Date.now() } : pl,
    ),
  };
}

/** Delete a local playlist by ID. */
export function deletePlaylist(data: LibraryData, playlistId: string): LibraryData {
  return {
    ...data,
    playlists: data.playlists.filter((pl) => pl.id !== playlistId),
  };
}

/** Add a track to a playlist if not already present. */
export function addTrackToPlaylist(
  data: LibraryData,
  playlistId: string,
  track: Track,
): LibraryData {
  return {
    ...data,
    playlists: data.playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      if (pl.tracks.some((item) => item.id === track.id)) return pl;
      return {
        ...pl,
        tracks: [...pl.tracks, track],
        updatedAt: Date.now(),
      };
    }),
  };
}

/** Remove a track from a playlist by video ID. */
export function removeTrackFromPlaylist(
  data: LibraryData,
  playlistId: string,
  trackId: string,
): LibraryData {
  return {
    ...data,
    playlists: data.playlists.map((pl) =>
      pl.id === playlistId
        ? {
            ...pl,
            tracks: pl.tracks.filter((item) => item.id !== trackId),
            updatedAt: Date.now(),
          }
        : pl,
    ),
  };
}

/** Serialize library data into formatted JSON for backup download. */
export function exportLibraryJson(data: LibraryData): string {
  return JSON.stringify(data, null, 2);
}

/** Validate and import a backup JSON string, merging into existing library cleanly. */
export function importLibraryJson(rawJson: string, existing: LibraryData): LibraryData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('File backup bukan JSON yang valid.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur file backup tidak dikenali.');
  }

  const record = parsed as Record<string, unknown>;
  if (
    record.version !== 1 ||
    !Array.isArray(record.likedTracks) ||
    !Array.isArray(record.playlists)
  ) {
    throw new Error('Format backup ArcTune tidak valid atau versi tidak didukung.');
  }

  const incoming = sanitizeLibraryData(record);
  const mergedLikesMap = new Map<string, Track>();
  for (const track of [...incoming.likedTracks, ...existing.likedTracks]) {
    if (!mergedLikesMap.has(track.id)) mergedLikesMap.set(track.id, track);
  }

  const existingPlaylistIds = new Set(existing.playlists.map((p) => p.id));
  const importedPlaylists = incoming.playlists.map((pl) =>
    existingPlaylistIds.has(pl.id) ? { ...pl, id: generatePlaylistId() } : pl,
  );

  const mergedRecentMap = new Map<string, Track>();
  for (const track of [...existing.recentlyPlayed, ...incoming.recentlyPlayed]) {
    if (!mergedRecentMap.has(track.id)) mergedRecentMap.set(track.id, track);
  }

  const mergedFollowSet = new Set([
    ...(existing.followedArtists ?? []),
    ...(incoming.followedArtists ?? []),
  ]);
  const mergedPresaveSet = new Set([
    ...(existing.presavedReleaseIds ?? []),
    ...(incoming.presavedReleaseIds ?? []),
  ]);

  return {
    version: 1,
    likedTracks: Array.from(mergedLikesMap.values()),
    playlists: [...importedPlaylists, ...existing.playlists],
    recentlyPlayed: Array.from(mergedRecentMap.values()).slice(0, MAX_RECENTLY_PLAYED),
    followedArtists: Array.from(mergedFollowSet),
    presavedReleaseIds: Array.from(mergedPresaveSet),
  };
}
