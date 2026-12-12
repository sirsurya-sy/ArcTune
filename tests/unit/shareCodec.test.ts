import { describe, expect, it } from 'vitest';
import type { Track } from '@/types/music';
import {
  MAX_SHARE_URL_LENGTH,
  decodeSharedPlaylist,
  encodeSharedPlaylist,
} from '@/lib/share/playlistCodec';

const SAMPLE_TRACKS: Track[] = [
  {
    id: 'K4DyBUG242c',
    title: 'Cartoon, Jéja - On & On (feat. Daniel Levi)',
    channelTitle: 'NoCopyrightSounds',
    thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
    durationSec: 208,
  },
  {
    id: 'FGBhQbmPwH8',
    title: 'Daft Punk - One More Time',
    channelTitle: 'Daft Punk',
    thumbnailUrl: 'https://i.ytimg.com/vi/FGBhQbmPwH8/hqdefault.jpg',
    durationSec: 320,
  },
];

describe('playlistCodec share links', () => {
  it('performs lossless round-trip encode and decode for a playlist', () => {
    const encoded = encodeSharedPlaylist(
      { name: 'Night Drive Mix', tracks: SAMPLE_TRACKS },
      'https://arctune.vercel.app',
    );

    expect(encoded.shareUrl.startsWith('https://arctune.vercel.app/share?p=')).toBe(true);
    expect(encoded.exceedsSafeLength).toBe(false);

    const decoded = decodeSharedPlaylist(encoded.payload);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.name).toBe('Night Drive Mix');
      expect(decoded.tracks).toEqual(SAMPLE_TRACKS);
    }
  });

  it('flags playlists exceeding MAX_SHARE_URL_LENGTH', () => {
    const hugeTracks: Track[] = Array.from({ length: 180 }, (_, idx) => ({
      id: `trackId${String(idx).padStart(4, '0')}`,
      title: `Long Track Title Number ${idx} With Extra Description Words`,
      channelTitle: `Channel Name Extended ${idx}`,
      thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
      durationSec: 200 + idx,
    }));

    const encoded = encodeSharedPlaylist(
      { name: 'Huge Playlist', tracks: hugeTracks },
      'https://arctune.vercel.app',
    );

    expect(encoded.shareUrl.length).toBeGreaterThan(MAX_SHARE_URL_LENGTH);
    expect(encoded.exceedsSafeLength).toBe(true);
  });

  it('rejects corrupted or tampered share payloads cleanly', () => {
    const invalid1 = decodeSharedPlaylist('');
    expect(invalid1.ok).toBe(false);

    const invalid2 = decodeSharedPlaylist('not-valid-lz-string-payload!!!');
    expect(invalid2.ok).toBe(false);
  });

  it('includes short HTTPS covers in share URLs while omitting local base64 data URLs', () => {
    const withHttps = encodeSharedPlaylist({
      name: 'HTTPS Cover Mix',
      coverUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
      tracks: SAMPLE_TRACKS,
    });
    const decodedHttps = decodeSharedPlaylist(withHttps.payload);
    expect(decodedHttps.ok).toBe(true);
    if (decodedHttps.ok) {
      expect(decodedHttps.coverUrl).toBe('https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg');
    }

    const withDataUrl = encodeSharedPlaylist({
      name: 'Local Upload Mix',
      coverUrl:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      tracks: SAMPLE_TRACKS,
    });
    expect(withDataUrl.exceedsSafeLength).toBe(false);
    const decodedDataUrl = decodeSharedPlaylist(withDataUrl.payload);
    expect(decodedDataUrl.ok).toBe(true);
    if (decodedDataUrl.ok) {
      expect(decodedDataUrl.coverUrl).toBeUndefined();
    }
  });
});
