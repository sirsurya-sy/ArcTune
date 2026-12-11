'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import { Clock, Download, FolderPlus, Heart, ListMusic, Play, Upload } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { AppShell } from '@/components/layout/AppShell';
import { TrackRow } from '@/components/music/TrackRow';

type LibraryTab = 'playlists' | 'liked' | 'recent' | 'backup';

export default function LibraryPage() {
  const {
    playlists,
    likedTracks,
    recentlyPlayed,
    isLiked,
    toggleLike,
    createPlaylist,
    openAddToPlaylistModal,
    exportBackupJson,
    importBackupJson,
  } = useLibrary();
  const player = useOptionalPlayer();

  const [activeTab, setActiveTab] = useState<LibraryTab>('playlists');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const handleCreatePlaylist = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    createPlaylist(trimmed);
    setNewPlaylistName('');
  };

  const handleExport = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `arctune-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ kind: 'ok', text: 'File backup JSON berhasil diunduh.' });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      importBackupJson(content);
      setBackupMessage({ kind: 'ok', text: 'Library berhasil dipulihkan dari file backup.' });
    } catch (err) {
      setBackupMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file backup.',
      });
    } finally {
      event.target.value = '';
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Library Lokal</h1>
          <p className="mt-1.5 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Playlist, lagu disukai, dan riwayat putar tersimpan di browser perangkat ini tanpa perlu akun.
          </p>

          <div
            role="tablist"
            aria-label="Bagian Library"
            className="mt-5 flex flex-wrap gap-2"
          >
            {[
              { id: 'playlists' as const, label: `Playlist (${playlists.length})`, icon: ListMusic },
              { id: 'liked' as const, label: `Disukai (${likedTracks.length})`, icon: Heart },
              { id: 'recent' as const, label: `Baru Diputar (${recentlyPlayed.length})`, icon: Clock },
              { id: 'backup' as const, label: 'Backup JSON', icon: Download },
            ].map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`m3-spring m3-state-layer inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold border ${
                    selected
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === 'playlists' && (
          <section className="space-y-4" aria-label="Daftar playlist lokal">
            <form
              onSubmit={handleCreatePlaylist}
              className="flex flex-col sm:flex-row gap-3 rounded-[24px] p-4 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
            >
              <label htmlFor="arctune-new-playlist" className="sr-only">
                Nama playlist baru
              </label>
              <input
                id="arctune-new-playlist"
                type="text"
                value={newPlaylistName}
                onChange={(event) => setNewPlaylistName(event.target.value)}
                placeholder="Nama playlist baru..."
                maxLength={60}
                className="min-h-11 flex-1 rounded-full px-4 text-sm bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline)]"
              />
              <button
                type="submit"
                disabled={!newPlaylistName.trim()}
                className="m3-spring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] disabled:opacity-50"
              >
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                Buat Playlist
              </button>
            </form>

            {playlists.length === 0 ? (
              <div
                role="status"
                className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
              >
                <p className="text-sm font-semibold">Belum ada playlist buatanmu.</p>
                <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Buat playlist di atas atau simpan lagu dari halaman Home dan Cari.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="m3-spring flex flex-col justify-between rounded-[24px] p-5 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]"
                  >
                    <div>
                      <h2 className="text-base font-bold truncate">{pl.name}</h2>
                      <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        {pl.tracks.length} lagu
                      </p>
                    </div>
                    <div className="mt-5 flex items-center gap-2">
                      <Link
                        href={`/playlist/${encodeURIComponent(pl.id)}`}
                        className="m3-state-layer flex-1 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
                      >
                        Buka Playlist
                      </Link>
                      {player && pl.tracks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => player.playTrack(pl.tracks[0], pl.tracks)}
                          aria-label={`Putar semua lagu di ${pl.name}`}
                          className="m3-spring flex h-11 w-11 items-center justify-center rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        >
                          <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'liked' && (
          <section className="space-y-3" aria-label="Lagu disukai">
            {likedTracks.length === 0 ? (
              <div
                role="status"
                className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
              >
                <p className="text-sm font-semibold">Belum ada lagu yang disukai.</p>
                <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Tekan tombol hati pada lagu mana pun untuk menyimpannya di sini.
                </p>
              </div>
            ) : (
              likedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={isLiked(track.id)}
                  onPlay={player ? (item) => player.playTrack(item, likedTracks) : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={toggleLike}
                  onAddToPlaylist={openAddToPlaylistModal}
                />
              ))
            )}
          </section>
        )}

        {activeTab === 'recent' && (
          <section className="space-y-3" aria-label="Riwayat baru diputar">
            {recentlyPlayed.length === 0 ? (
              <div
                role="status"
                className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
              >
                <p className="text-sm font-semibold">Belum ada riwayat pemutaran.</p>
                <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Lagu yang kamu putar akan muncul otomatis di sini.
                </p>
              </div>
            ) : (
              recentlyPlayed.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={isLiked(track.id)}
                  onPlay={player ? (item) => player.playTrack(item, recentlyPlayed) : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={toggleLike}
                  onAddToPlaylist={openAddToPlaylistModal}
                />
              ))
            )}
          </section>
        )}

        {activeTab === 'backup' && (
          <section
            aria-label="Backup dan pulihkan library"
            className="rounded-[24px] p-6 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] space-y-4"
          >
            <div>
              <h2 className="text-base font-bold">Export & Import Backup JSON</h2>
              <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Unduh cadangan seluruh playlist & lagu disukai sebelum mengganti browser atau membersihkan cache.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Unduh Backup JSON
              </button>

              <label className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Pulihkan dari File JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportFile(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {backupMessage && (
              <p
                role={backupMessage.kind === 'err' ? 'alert' : 'status'}
                className={`rounded-2xl p-3 text-xs font-semibold ${
                  backupMessage.kind === 'err'
                    ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
                    : 'bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]'
                }`}
              >
                {backupMessage.text}
              </p>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
