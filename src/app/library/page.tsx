'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import { Download, FolderPlus, Heart, ImagePlus, ListMusic, Play, Upload } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { PlaylistCoverModal } from '@/components/music/PlaylistCoverModal';

type LibraryTab = 'playlists' | 'liked' | 'backup';
type CoverEditorTarget = { kind: 'new' } | { kind: 'existing'; playlistId: string };

export default function LibraryPage() {
  const { t } = useOptionalLanguage();
  const {
    playlists,
    likedTracks,
    isLiked,
    toggleLike,
    createPlaylist,
    updatePlaylistCover,
    openAddToPlaylistModal,
    exportBackupJson,
    importBackupJson,
  } = useLibrary();
  const player = useOptionalPlayer();

  const [activeTab, setActiveTab] = useState<LibraryTab>('playlists');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistCover, setNewPlaylistCover] = useState<string | undefined>(undefined);
  const [coverEditorTarget, setCoverEditorTarget] = useState<CoverEditorTarget | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const handleCreatePlaylist = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    createPlaylist(trimmed, undefined, [], newPlaylistCover);
    setNewPlaylistName('');
    setNewPlaylistCover(undefined);
  };

  const editingExistingPlaylist =
    coverEditorTarget?.kind === 'existing'
      ? playlists.find((pl) => pl.id === coverEditorTarget.playlistId) ?? null
      : null;

  const handleExport = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `arctune-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ kind: 'ok', text: t.library.backupDownloadedMsg });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      importBackupJson(content);
      setBackupMessage({ kind: 'ok', text: t.library.backupRestoredMsg });
    } catch (err) {
      setBackupMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : t.library.backupReadError,
      });
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[24px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] m3-surface-transition">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.library.title}</h1>

        <div
          role="tablist"
          aria-label={t.library.tabListAria}
          className="mt-5 flex flex-wrap gap-2"
        >
          {[
            { id: 'playlists' as const, label: t.library.tabs.playlists(playlists.length), icon: ListMusic },
            { id: 'liked' as const, label: t.library.tabs.liked(likedTracks.length), icon: Heart },
            { id: 'backup' as const, label: t.library.tabs.backup, icon: Download },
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
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                    : 'bg-[var(--arc-surface-secondary)] text-[var(--arc-text-secondary)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-surface-secondary-hover)] hover:text-[var(--md-sys-color-on-surface)]'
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
        <section className="space-y-4" aria-label={t.library.tabs.playlists(playlists.length)}>
          <form
            onSubmit={handleCreatePlaylist}
            className="flex flex-col sm:flex-row gap-3 rounded-[22px] p-4 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)]"
          >
            <div className="flex flex-1 items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setCoverEditorTarget({ kind: 'new' })}
                aria-label={t.library.newPlaylistCoverButton}
                title={t.library.newPlaylistCoverButton}
                className="m3-spring relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--arc-border-strong)] hover:border-[var(--arc-accent-border)] overflow-hidden"
              >
                <PlaylistCover
                  coverUrl={newPlaylistCover}
                  name={newPlaylistName.trim() || t.library.newPlaylistCoverButton}
                  size="sm"
                  decorative
                  className="h-full w-full"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--arc-surface-elevated)]/90 border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
                >
                  <ImagePlus className="h-2.5 w-2.5" />
                </span>
              </button>

              <label htmlFor="arctune-new-playlist" className="sr-only">
                {t.library.newPlaylistLabel}
              </label>
              <input
                id="arctune-new-playlist"
                type="text"
                value={newPlaylistName}
                onChange={(event) => setNewPlaylistName(event.target.value)}
                placeholder={t.library.newPlaylistPlaceholder}
                maxLength={60}
                className="min-h-11 flex-1 min-w-0 rounded-full px-4 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
              />
            </div>
            <button
              type="submit"
              disabled={!newPlaylistName.trim()}
              className="m3-spring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] disabled:bg-[var(--arc-surface-secondary)] disabled:text-[var(--arc-text-muted)] disabled:border disabled:border-[var(--arc-border-subtle)]"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              {t.library.createPlaylist}
            </button>
          </form>

          {playlists.length === 0 ? (
            <div
              role="status"
              className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
            >
              <p className="text-sm font-semibold">{t.library.emptyPlaylists}</p>
              <p className="mt-1 text-xs text-[var(--arc-text-muted)]">
                {t.library.emptyPlaylistsHint}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4">
              {playlists.map((pl) => {
                const playlistHref = `/playlist/${encodeURIComponent(pl.id)}`;
                return (
                  <article
                    key={pl.id}
                    className="arc-card-hover group flex flex-col justify-between rounded-[22px] p-3 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]"
                  >
                    <div>
                      <div className="relative aspect-square overflow-hidden rounded-[16px] border border-[var(--arc-border-subtle)]">
                        <Link
                          href={playlistHref}
                          aria-label={pl.name}
                          className="block h-full w-full"
                        >
                          <PlaylistCover
                            coverUrl={pl.coverUrl}
                            name={pl.name}
                            size="lg"
                            decorative
                            className="h-full w-full"
                          />
                        </Link>
                        {player && pl.tracks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => player.playTrack(pl.tracks[0], pl.tracks)}
                            aria-label={t.library.playPlaylist(pl.name)}
                            className="m3-spring absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-[22px] bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm active:scale-[0.97]"
                          >
                            <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="mt-3 px-1">
                        <h2 className="text-base font-bold truncate">{pl.name}</h2>
                        <p className="mt-0.5 text-xs text-[var(--arc-text-secondary)]">
                          {t.library.songsCount(pl.tracks.length)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <Link
                        href={playlistHref}
                        className="m3-state-layer flex-1 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--arc-nav-active)] hover:bg-[var(--arc-nav-active-hover)] border border-[var(--arc-accent-border)] text-[var(--md-sys-color-on-surface)]"
                      >
                        {t.library.openPlaylist}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setCoverEditorTarget({ kind: 'existing', playlistId: pl.id })
                        }
                        aria-label={t.library.changeCoverAria(pl.name)}
                        title={t.library.changeCover}
                        className="m3-spring m3-state-layer flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] active:scale-[0.96]"
                      >
                        <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'liked' && (
        <section className="space-y-2.5" aria-label={t.library.tabs.liked(likedTracks.length)}>
          {likedTracks.length === 0 ? (
            <div
              role="status"
              className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
            >
              <p className="text-sm font-semibold">{t.library.emptyLiked}</p>
              <p className="mt-1 text-xs text-[var(--arc-text-muted)]">{t.library.emptyLikedHint}</p>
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

      {activeTab === 'backup' && (
        <section
          aria-label={t.library.tabs.backup}
          className="rounded-[22px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] space-y-4"
        >
          <div>
            <h2 className="text-base font-bold">{t.library.backupExportTitle}</h2>
            <p className="mt-1 text-xs text-[var(--arc-text-secondary)]">
              {t.library.backupExportHint}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t.library.backupDownload}
            </button>

            <label className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] cursor-pointer active:scale-[0.98]">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{t.library.backupChooseFile}</span>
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

      <PlaylistCoverModal
        isOpen={Boolean(
          coverEditorTarget &&
            (coverEditorTarget.kind === 'new' || editingExistingPlaylist !== null),
        )}
        isNewPlaylist={coverEditorTarget?.kind === 'new'}
        playlistName={
          coverEditorTarget?.kind === 'new'
            ? newPlaylistName
            : (editingExistingPlaylist?.name ?? '')
        }
        currentCoverUrl={
          coverEditorTarget?.kind === 'new'
            ? newPlaylistCover
            : editingExistingPlaylist?.coverUrl
        }
        onSave={(nextCoverUrl) => {
          if (coverEditorTarget?.kind === 'new') {
            setNewPlaylistCover(nextCoverUrl);
            return true;
          }
          if (editingExistingPlaylist) {
            return updatePlaylistCover(editingExistingPlaylist.id, nextCoverUrl);
          }
          return true;
        }}
        onClose={() => setCoverEditorTarget(null)}
      />
    </div>
  );
}
