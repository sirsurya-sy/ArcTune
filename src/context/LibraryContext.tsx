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
import type { Playlist, Track } from '@/types/music';
import {
  addTrackToPlaylist as appendTrack,
  createPlaylist as buildPlaylist,
  deletePlaylist as removePlaylist,
  exportLibraryJson,
  importLibraryJson,
  loadLibraryFromStorage,
  recordRecentlyPlayed,
  removeTrackFromPlaylist as detachTrack,
  renamePlaylist as updatePlaylistName,
  saveLibraryToStorage,
  toggleLikedTrack as flipLikedTrack,
  type LibraryData,
} from '@/lib/storage/libraryStorage';
import { PlaylistModal } from '@/components/music/PlaylistModal';

interface LibraryContextValue {
  likedTracks: Track[];
  playlists: Playlist[];
  recentlyPlayed: Track[];
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
  recordPlay: (track: Track) => void;
  createPlaylist: (name: string, description?: string, initialTracks?: readonly Track[]) => Playlist;
  renamePlaylist: (playlistId: string, name: string) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  openAddToPlaylistModal: (track: Track) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** Manages Liked Songs, local Playlists, play history, and JSON backups in browser localStorage. */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const [library, setLibrary] = useState<LibraryData>(() => loadLibraryFromStorage());
  const [modalTrack, setModalTrack] = useState<Track | null>(null);

  useEffect(() => {
    saveLibraryToStorage(library);
  }, [library]);

  const likedIdSet = useMemo(
    () => new Set(library.likedTracks.map((track) => track.id)),
    [library.likedTracks],
  );

  const isLiked = useCallback(
    (trackId: string) => likedIdSet.has(trackId),
    [likedIdSet],
  );

  const toggleLike = useCallback((track: Track) => {
    setLibrary((prev) => flipLikedTrack(prev, track));
  }, []);

  const recordPlay = useCallback((track: Track) => {
    setLibrary((prev) => recordRecentlyPlayed(prev, track));
  }, []);

  const createPlaylist = useCallback(
    (name: string, description?: string, initialTracks: readonly Track[] = []) => {
      let createdPlaylist: Playlist | null = null;
      setLibrary((prev) => {
        const res = buildPlaylist(prev, name, description, initialTracks);
        createdPlaylist = res.playlist;
        return res.library;
      });
      if (!createdPlaylist) {
        return buildPlaylist(library, name, description, initialTracks).playlist;
      }
      return createdPlaylist;
    },
    [library],
  );

  const renamePlaylist = useCallback((playlistId: string, name: string) => {
    setLibrary((prev) => updatePlaylistName(prev, playlistId, name));
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setLibrary((prev) => removePlaylist(prev, playlistId));
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setLibrary((prev) => appendTrack(prev, playlistId, track));
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setLibrary((prev) => detachTrack(prev, playlistId, trackId));
  }, []);

  const openAddToPlaylistModal = useCallback((track: Track) => {
    setModalTrack(track);
  }, []);

  const exportBackupJson = useCallback(() => exportLibraryJson(library), [library]);

  const importBackupJson = useCallback((rawJson: string) => {
    setLibrary((prev) => importLibraryJson(rawJson, prev));
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      likedTracks: library.likedTracks,
      playlists: library.playlists,
      recentlyPlayed: library.recentlyPlayed,
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      renamePlaylist,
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
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      renamePlaylist,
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
