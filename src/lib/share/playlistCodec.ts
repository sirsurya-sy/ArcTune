import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { Playlist, Track } from '@/types/music';
import { buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';
import { validateCoverImageUrl } from '@/lib/storage/libraryStorage';

export const MAX_SHARE_URL_LENGTH = 4000;
const MAX_SHARED_COVER_URL_LENGTH = 400;

type CompactTrackTuple = [string, string, string, number];

interface CompactSharedPayload {
  v: 1;
  n: string;
  c?: string;
  t: CompactTrackTuple[];
}

export interface EncodedShareResult {
  payload: string;
  shareUrl: string;
  exceedsSafeLength: boolean;
}

export type DecodedShareResult =
  | { ok: true; name: string; coverUrl?: string; tracks: Track[] }
  | { ok: false; message: string };

/** Compress a playlist into a compact URL-safe payload for stateless sharing. */
export function encodeSharedPlaylist(
  playlist: Pick<Playlist, 'name' | 'tracks' | 'coverUrl'>,
  originUrl = '',
): EncodedShareResult {
  const shareableCover =
    playlist.coverUrl &&
    !playlist.coverUrl.startsWith('data:') &&
    playlist.coverUrl.length <= MAX_SHARED_COVER_URL_LENGTH
      ? validateCoverImageUrl(playlist.coverUrl)
      : null;

  const compact: CompactSharedPayload = {
    v: 1,
    n: playlist.name.trim() || 'Playlist ArcTune',
    ...(shareableCover?.ok ? { c: shareableCover.url } : {}),
    t: playlist.tracks.map((track) => [
      track.id,
      track.title,
      track.channelTitle,
      Math.max(0, Math.floor(track.durationSec || 0)),
    ]),
  };

  const payload = compressToEncodedURIComponent(JSON.stringify(compact));
  const base = originUrl.replace(/\/+$/, '');
  const shareUrl = `${base}/share?p=${payload}`;

  return {
    payload,
    shareUrl,
    exceedsSafeLength: shareUrl.length > MAX_SHARE_URL_LENGTH,
  };
}

/** Decode and validate a compressed ?p= playlist payload from a shared URL. */
export function decodeSharedPlaylist(encodedPayload: string): DecodedShareResult {
  const trimmed = encodedPayload.trim();
  if (!trimmed) {
    return { ok: false, message: 'Tautan bagikan playlist kosong atau tidak lengkap.' };
  }

  let jsonString: string | null = null;
  try {
    jsonString = decompressFromEncodedURIComponent(trimmed);
  } catch {
    return { ok: false, message: 'Tautan bagikan playlist tidak dapat didekode.' };
  }

  if (!jsonString) {
    return { ok: false, message: 'Format tautan bagikan playlist rusak atau tidak valid.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { ok: false, message: 'Isi data playlist pada tautan tidak valid.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, message: 'Struktur playlist tidak dikenali.' };
  }

  const candidate = parsed as Partial<CompactSharedPayload>;
  if (candidate.v !== 1 || typeof candidate.n !== 'string' || !Array.isArray(candidate.t)) {
    return { ok: false, message: 'Versi tautan playlist tidak didukung.' };
  }

  const tracks: Track[] = [];
  for (const tuple of candidate.t) {
    if (!Array.isArray(tuple) || tuple.length < 4) continue;
    const [id, title, channelTitle, durationSec] = tuple;
    if (
      typeof id === 'string' &&
      /^[a-zA-Z0-9_-]{11}$/.test(id) &&
      typeof title === 'string' &&
      title.trim().length > 0
    ) {
      tracks.push({
        id,
        title: title.trim(),
        channelTitle: typeof channelTitle === 'string' && channelTitle.trim() ? channelTitle.trim() : 'YouTube',
        thumbnailUrl: buildYouTubeThumbnailUrl(id),
        durationSec: typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec >= 0 ? durationSec : 0,
      });
    }
  }

  if (tracks.length === 0) {
    return { ok: false, message: 'Tautan ini tidak memiliki lagu valid untuk diputar.' };
  }

  const validatedCover =
    typeof candidate.c === 'string' && candidate.c.length <= MAX_SHARED_COVER_URL_LENGTH
      ? validateCoverImageUrl(candidate.c)
      : null;

  return {
    ok: true,
    name: candidate.n.trim() || 'Playlist Dibagikan',
    ...(validatedCover?.ok ? { coverUrl: validatedCover.url } : {}),
    tracks,
  };
}
