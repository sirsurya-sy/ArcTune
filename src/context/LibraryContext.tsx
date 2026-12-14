'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Playlist, Track } from '@/types/music';
import {
  LIBRARY_STORAGE_KEY,
  addTrackToPlaylist as appendTrack,
  createEmptyLibrary,
  createPlaylist as buildPlaylist,
  deletePlaylist as removePlaylist,
  exportLibraryJson,
  importLibraryJson,
  loadLibraryFromStorage,
  recordRecentlyPlayed,
  removeTrackFromPlaylist as detachTrack,
  renamePlaylist as updatePlaylistName,
  saveLibraryToStorage,
  toggleFollowedArtist as flipFollowedArtist,
  toggleLikedTrack as flipLikedTrack,
  togglePresavedRelease as flipPresavedRelease,
  updatePlaylistCover as patchPlaylistCover,
  type LibraryData,
} from '@/lib/storage/libraryStorage';
import { PlaylistModal } from '@/components/music/PlaylistModal';

const SERVER_EMPTY_LIBRARY: LibraryData = createEmptyLibrary();

let cachedLibraryRaw: string | null | undefined;
let cachedLibrarySnapshot: LibraryData = SERVER_EMPTY_LIBRARY;
const libraryListeners = new Set<() => void>();

function notifyLibraryListeners() {
  for (const listener of libraryListeners) {
    listener();
  }
}

function getLibrarySnapshot(): LibraryData {
  if (typeof window === 'undefined') return SERVER_EMPTY_LIBRARY;
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw !== cachedLibraryRaw) {
      cachedLibraryRaw = raw;
      cachedLibrarySnapshot = loadLibraryFromStorage();
    }
    return cachedLibrarySnapshot;
  } catch {
    return SERVER_EMPTY_LIBRARY;
  }
}

function getLibraryServerSnapshot(): LibraryData {
  return SERVER_EMPTY_LIBRARY;
}

function subscribeLibrary(listener: () => void): () => void {
  libraryListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LIBRARY_STORAGE_KEY || event.key === null) {
      cachedLibraryRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    libraryListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function updateStoredLibrary(
  updater: (prev: LibraryData) => LibraryData,
): { data: LibraryData; saved: boolean } {
  const prev = getLibrarySnapshot();
  const next = updater(prev);
  const saved = saveLibraryToStorage(next);
  if (!saved) {
    return { data: prev, saved: false };
  }
  try {
    cachedLibraryRaw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
  } catch {
    cachedLibraryRaw = JSON.stringify(next);
  }
  cachedLibrarySnapshot = next;
  notifyLibraryListeners();
  return { data: next, saved: true };
}

interface LibraryContextValue {
  likedTracks: Track[];
  playlists: Playlist[];
  recentlyPlayed: Track[];
  followedArtists: string[];
  presavedReleaseIds: string[];
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
  isFollowingArtist: (artistName: string) => boolean;
  toggleFollowArtist: (artistName: string) => void;
  isReleasePresaved: (releaseId: string) => boolean;
  togglePresaveRelease: (releaseId: string) => void;
  recordPlay: (track: Track) => void;
  createPlaylist: (
    name: string,
    description?: string,
    initialTracks?: readonly Track[],
    coverUrl?: string,
  ) => Playlist;
  renamePlaylist: (playlistId: string, name: string) => void;
  updatePlaylistCover: (playlistId: string, coverUrl?: string | null) => boolean;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  openAddToPlaylistModal: (track: Track) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** Manages Liked Songs, local Playlists, play history, and JSON backups with hydration-safe localStorage sync. */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const library = useSyncExternalStore(
    subscribeLibrary,
    getLibrarySnapshot,
    getLibraryServerSnapshot,
  );
  const [modalTrack, setModalTrack] = useState<Track | null>(null);

  const likedIdSet = useMemo(
    () => new Set(library.likedTracks.map((track) => track.id)),
    [library.likedTracks],
  );

  const followedArtistSet = useMemo(
    () => new Set((library.followedArtists ?? []).map((name) => name.toLowerCase())),
    [library.followedArtists],
  );

  const presavedSet = useMemo(
    () => new Set(library.presavedReleaseIds ?? []),
    [library.presavedReleaseIds],
  );

  const isLiked = useCallback((trackId: string) => likedIdSet.has(trackId), [likedIdSet]);

  const toggleLike = useCallback((track: Track) => {
    updateStoredLibrary((prev) => flipLikedTrack(prev, track));
  }, []);

  const isFollowingArtist = useCallback(
    (artistName: string) => followedArtistSet.has(artistName.trim().toLowerCase()),
    [followedArtistSet],
  );

  const toggleFollowArtist = useCallback((artistName: string) => {
    updateStoredLibrary((prev) => flipFollowedArtist(prev, artistName));
  }, []);

  const isReleasePresaved = useCallback(
    (releaseId: string) => presavedSet.has(releaseId.trim()),
    [presavedSet],
  );

  const togglePresaveRelease = useCallback((releaseId: string) => {
    updateStoredLibrary((prev) => flipPresavedRelease(prev, releaseId));
  }, []);

  const recordPlay = useCallback((track: Track) => {
    updateStoredLibrary((prev) => recordRecentlyPlayed(prev, track));
  }, []);

  const createPlaylist = useCallback(
    (
      name: string,
      description?: string,
      initialTracks: readonly Track[] = [],
      coverUrl?: string,
    ) => {
      let createdPlaylist: Playlist | null = null;
      const result = updateStoredLibrary((prev) => {
        const res = buildPlaylist(prev, name, description, initialTracks, coverUrl);
        createdPlaylist = res.playlist;
        return res.library;
      });
      if (!result.saved && coverUrl) {
        // Retry without oversized cover if localStorage quota rejects the image.
        updateStoredLibrary((prev) => {
          const res = buildPlaylist(prev, name, description, initialTracks);
          createdPlaylist = res.playlist;
          return res.library;
        });
      }
      if (!createdPlaylist) {
        return buildPlaylist(getLibrarySnapshot(), name, description, initialTracks, coverUrl)
          .playlist;
      }
      return createdPlaylist;
    },
    [],
  );

  const renamePlaylist = useCallback((playlistId: string, name: string) => {
    updateStoredLibrary((prev) => updatePlaylistName(prev, playlistId, name));
  }, []);

  const updatePlaylistCover = useCallback(
    (playlistId: string, coverUrl?: string | null) => {
      const result = updateStoredLibrary((prev) => patchPlaylistCover(prev, playlistId, coverUrl));
      return result.saved;
    },
    [],
  );

  const deletePlaylist = useCallback((playlistId: string) => {
    updateStoredLibrary((prev) => removePlaylist(prev, playlistId));
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    updateStoredLibrary((prev) => appendTrack(prev, playlistId, track));
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    updateStoredLibrary((prev) => detachTrack(prev, playlistId, trackId));
  }, []);

  const openAddToPlaylistModal = useCallback((track: Track) => {
    setModalTrack(track);
  }, []);

  const exportBackupJson = useCallback(() => exportLibraryJson(getLibrarySnapshot()), []);

  const importBackupJson = useCallback((rawJson: string) => {
    updateStoredLibrary((prev) => importLibraryJson(rawJson, prev));
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      likedTracks: library.likedTracks,
      playlists: library.playlists,
      recentlyPlayed: library.recentlyPlayed,
      followedArtists: library.followedArtists ?? [],
      presavedReleaseIds: library.presavedReleaseIds ?? [],
      isLiked,
      toggleLike,
      isFollowingArtist,
      toggleFollowArtist,
      isReleasePresaved,
      togglePresaveRelease,
      recordPlay,
      createPlaylist,
      renamePlaylist,
      updatePlaylistCover,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      openAddToPlaylistModal,
      exportBackupJson,
      importBackupJson,
    }),
    [
      library.likedTracks,
      library.playlists,
      library.recentlyPlayed,
      library.followedArtists,
      library.presavedReleaseIds,
      isLiked,
      toggleLike,
      isFollowingArtist,
      toggleFollowArtist,
      isReleasePresaved,
      togglePresaveRelease,
      recordPlay,
      createPlaylist,
      renamePlaylist,
      updatePlaylistCover,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      openAddToPlaylistModal,
      exportBackupJson,
      importBackupJson,
    ],
  );

  return (
    <LibraryContext.Provider value={value}>
      {children}
      <PlaylistModal track={modalTrack} onClose={() => setModalTrack(null)} />
    </LibraryContext.Provider>
  );
}

/** Access local library state inside LibraryProvider. */
export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used inside LibraryProvider');
  }
  return ctx;
}

/** Optional library hook for standalone component renders. */
export function useOptionalLibrary(): LibraryContextValue | null {
  return useContext(LibraryContext);
}
