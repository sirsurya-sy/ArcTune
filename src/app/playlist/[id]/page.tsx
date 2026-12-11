'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Pencil, Play, Share2, Trash2 } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { AppShell } from '@/components/layout/AppShell';
import { TrackRow } from '@/components/music/TrackRow';
import { PlaylistShareSheet } from '@/components/music/PlaylistShareSheet';

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const playlistId = decodeURIComponent(params.id ?? '');

  const {
    playlists,
    isLiked,
    toggleLike,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
  } = useLibrary();
  const player = useOptionalPlayer();

  const playlist = playlists.find((pl) => pl.id === playlistId);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  if (!playlist) {
    return (
      <AppShell>
        <div className="rounded-[28px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
          <h1 className="text-xl font-bold">Playlist tidak ditemukan</h1>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Playlist ini mungkin sudah dihapus dari penyimpanan browser ini.
          </p>
          <Link
            href="/library"
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke Library
          </Link>
        </div>
      </AppShell>
    );
  }

  const handleRenameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draftName.trim()) {
      renamePlaylist(playlist.id, draftName);
    }
    setIsRenaming(false);
  };

  const handleDeletePlaylist = () => {
    deletePlaylist(playlist.id);
    router.push('/library');
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/library"
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Library
        </Link>

        <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition space-y-4">
          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="flex flex-wrap items-center gap-2">
              <label htmlFor="rename-playlist-input" className="sr-only">
                Nama playlist baru
              </label>
              <input
                id="rename-playlist-input"
                type="text"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                maxLength={60}
                className="min-h-11 flex-1 min-w-[200px] rounded-full px-4 text-base font-bold bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline)]"
              />
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Simpan
              </button>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{playlist.name}</h1>
                <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {playlist.tracks.length} lagu tersimpan lokal
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {player && playlist.tracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => player.playTrack(playlist.tracks[0], playlist.tracks)}
                    className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    Putar Semua
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  disabled={playlist.tracks.length === 0}
                  aria-label="Bagikan tautan playlist"
                  className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] disabled:opacity-50"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Bagikan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(playlist.name);
                    setIsRenaming(true);
                  }}
                  aria-label="Ubah nama playlist"
                  className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Ubah Nama
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Hapus playlist"
                    className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDeletePlaylist}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]"
                  >
                    Konfirmasi Hapus
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {playlist.tracks.length === 0 ? (
          <div
            role="status"
            className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] space-y-3"
          >
            <p className="text-sm font-semibold">Playlist ini masih kosong.</p>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Tambahkan lagu dari halaman Home atau Cari lewat tombol tambah playlist (+).
            </p>
            <Link
              href="/search"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
            >
              Cari Lagu
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {playlist.tracks.map((track, idx) => (
              <div key={track.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <TrackRow
                    track={track}
                    index={idx}
                    isActive={player?.currentTrack?.id === track.id}
                    isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                    isLiked={isLiked(track.id)}
                    onPlay={player ? (item) => player.playTrack(item, playlist.tracks) : undefined}
                    onAddToQueue={player ? player.addToQueue : undefined}
                    onToggleLike={toggleLike}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeTrackFromPlaylist(playlist.id, track.id)}
                  aria-label={`Keluarkan ${track.title} dari ${playlist.name}`}
                  className="m3-state-layer flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <PlaylistShareSheet
        playlist={isShareOpen ? playlist : null}
        onClose={() => setIsShareOpen(false)}
      />
    </AppShell>
  );
}
