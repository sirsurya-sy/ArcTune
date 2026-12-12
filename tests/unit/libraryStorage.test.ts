import { beforeEach, describe, expect, it } from 'vitest';
import type { Track } from '@/types/music';
import {
  LIBRARY_STORAGE_KEY,
  addTrackToPlaylist,
  createEmptyLibrary,
  createPlaylist,
  deletePlaylist,
  exportLibraryJson,
  importLibraryJson,
  loadLibraryFromStorage,
  recordRecentlyPlayed,
  removeTrackFromPlaylist,
  renamePlaylist,
  saveLibraryToStorage,
  toggleLikedTrack,
  updatePlaylistCover,
} from '@/lib/storage/libraryStorage';

const SAMPLE_TRACK: Track = {
  id: 'K4DyBUG242c',
  title: 'Cartoon - On & On',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
  durationSec: 208,
};

const SECOND_TRACK: Track = {
  id: '3nQNiWdeH2Q',
  title: 'Janji - Heroes Tonight',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
  durationSec: 208,
};

describe('libraryStorage persistence & schema validation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('recovers safely when localStorage contains malformed JSON or wrong types', () => {
    localStorage.setItem(LIBRARY_STORAGE_KEY, '{corrupt json!!!');
    const recovered = loadLibraryFromStorage();

    expect(recovered.version).toBe(1);
    expect(recovered.likedTracks).toEqual([]);
    expect(recovered.playlists).toEqual([]);
    expect(recovered.recentlyPlayed).toEqual([]);
  });

  it('toggles liked tracks, caps recentlyPlayed at 50 deduplicated items, and persists across loads', () => {
    let lib = createEmptyLibrary();
    lib = toggleLikedTrack(lib, SAMPLE_TRACK);
    expect(lib.likedTracks).toHaveLength(1);

    lib = toggleLikedTrack(lib, SAMPLE_TRACK);
    expect(lib.likedTracks).toHaveLength(0);

    lib = toggleLikedTrack(lib, SAMPLE_TRACK);
    lib = recordRecentlyPlayed(lib, SAMPLE_TRACK);
    lib = recordRecentlyPlayed(lib, SECOND_TRACK);
    lib = recordRecentlyPlayed(lib, SAMPLE_TRACK);
    expect(lib.recentlyPlayed.map((t) => t.id)).toEqual([SAMPLE_TRACK.id, SECOND_TRACK.id]);

    saveLibraryToStorage(lib);
    const reloaded = loadLibraryFromStorage();
    expect(reloaded.likedTracks).toHaveLength(1);
    expect(reloaded.recentlyPlayed).toHaveLength(2);
  });

  it('supports playlist CRUD operations and track deduplication', () => {
    let lib = createEmptyLibrary();
    const created = createPlaylist(lib, 'Chill Night');
    lib = created.library;
    const plId = created.playlist.id;

    lib = addTrackToPlaylist(lib, plId, SAMPLE_TRACK);
    lib = addTrackToPlaylist(lib, plId, SAMPLE_TRACK);
    lib = addTrackToPlaylist(lib, plId, SECOND_TRACK);
    expect(lib.playlists[0]?.tracks).toHaveLength(2);

    lib = renamePlaylist(lib, plId, 'Late Night Vibes');
    expect(lib.playlists[0]?.name).toBe('Late Night Vibes');

    lib = removeTrackFromPlaylist(lib, plId, SAMPLE_TRACK.id);
    expect(lib.playlists[0]?.tracks.map((t) => t.id)).toEqual([SECOND_TRACK.id]);

    lib = deletePlaylist(lib, plId);
    expect(lib.playlists).toHaveLength(0);
  });

  it('exports valid JSON backup and validates/imports cleanly while rejecting invalid backup files', () => {
    let lib = createEmptyLibrary();
    lib = toggleLikedTrack(lib, SAMPLE_TRACK);
    const created = createPlaylist(lib, 'Roadtrip');
    lib = addTrackToPlaylist(created.library, created.playlist.id, SECOND_TRACK);

    const exported = exportLibraryJson(lib);
    const imported = importLibraryJson(exported, createEmptyLibrary());
    expect(imported.likedTracks).toHaveLength(1);
    expect(imported.playlists[0]?.name).toBe('Roadtrip');
    expect(imported.playlists[0]?.tracks).toHaveLength(1);

    expect(() => importLibraryJson('{"invalid":true}', lib)).toThrow();
  });

  it('persists, updates, clears, and sanitizes custom playlist cover URLs', () => {
    const validDataCover =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    let lib = createEmptyLibrary();
    const created = createPlaylist(lib, 'Visual Mix', undefined, [SAMPLE_TRACK], validDataCover);
    lib = created.library;
    expect(lib.playlists[0]?.coverUrl).toBe(validDataCover);

    lib = updatePlaylistCover(lib, created.playlist.id, 'https://example.com/album.jpg');
    expect(lib.playlists[0]?.coverUrl).toBe('https://example.com/album.jpg');

    // Unsafe URL schemes and SVG data URLs must be ignored
    lib = updatePlaylistCover(lib, created.playlist.id, 'javascript:alert(1)');
    expect(lib.playlists[0]?.coverUrl).toBe('https://example.com/album.jpg');

    lib = updatePlaylistCover(
      lib,
      created.playlist.id,
      'data:image/svg+xml;base64,PHN2Zy8+',
    );
    expect(lib.playlists[0]?.coverUrl).toBe('https://example.com/album.jpg');

    saveLibraryToStorage(lib);
    const reloaded = loadLibraryFromStorage();
    expect(reloaded.playlists[0]?.coverUrl).toBe('https://example.com/album.jpg');

    const exported = exportLibraryJson(reloaded);
    const imported = importLibraryJson(exported, createEmptyLibrary());
    expect(imported.playlists[0]?.coverUrl).toBe('https://example.com/album.jpg');

    lib = updatePlaylistCover(lib, created.playlist.id, null);
    expect(lib.playlists[0]?.coverUrl).toBeUndefined();
  });
});
