'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Download, ImagePlus, Pencil, Play, Share2, Trash2 } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';
import { PlaylistShareSheet } from '@/components/music/PlaylistShareSheet';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { PlaylistCoverModal } from '@/components/music/PlaylistCoverModal';
import { BackupModal } from '@/components/music/BackupModal';

export default function PlaylistDetailPage() {
  const { t } = useOptionalLanguage();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const playlistId = decodeURIComponent(params.id ?? '');

  const {
    playlists,
    isLiked,
    toggleLike,
    renamePlaylist,
    updatePlaylistCover,
    deletePlaylist,
    removeTrackFromPlaylist,
  } = useLibrary();
  const player = useOptionalPlayer();

  const playlist = playlists.find((pl) => pl.id === playlistId);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);

  if (!playlist) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
        <div className="max-w-sm space-y-4 px-4">
          <h1 className="text-xl font-bold">{t.playlistDetail.notFoundTitle}</h1>
          <p className="text-sm text-[var(--arc-text-muted)]">{t.playlistDetail.notFoundBody}</p>
          <Link
            href="/library"
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.playlistDetail.backToLibrary}
          </Link>
        </div>
      </div>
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
    <div className="flex flex-1 flex-col space-y-6">
      <Link
        href="/library"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t.playlistDetail.backToLibrary}
      </Link>

      <section className="@container space-y-4">
        {isRenaming ? (
          <form onSubmit={handleRenameSubmit} className="flex flex-wrap items-center gap-2">
            <label htmlFor="rename-playlist-input" className="sr-only">
              {t.playlistDetail.newNameLabel}
            </label>
            <input
              id="rename-playlist-input"
              type="text"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              maxLength={60}
              className="min-h-11 flex-1 min-w-[200px] rounded-full px-4 text-base font-bold bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)]"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {t.playlistDetail.save}
            </button>
          </form>
        ) : (
          <div className="flex flex-col @[840px]:flex-row @[840px]:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <PlaylistCover
                coverUrl={playlist.coverUrl}
                name={playlist.name}
                size="md"
                className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-[18px] border border-[var(--arc-border-subtle)]"
              />
              <div className="min-w-0">
                <h1 className="truncate text-2xl sm:text-3xl font-bold tracking-tight">
                  {playlist.name}
                </h1>
                <p className="mt-1 text-xs text-[var(--arc-text-secondary)]">
                  {t.library.songsCount(playlist.tracks.length)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {player && playlist.tracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => player.playTrack(playlist.tracks[0], playlist.tracks)}
                  className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {t.playlistDetail.playAll}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsCoverOpen(true)}
                aria-label={t.playlistDetail.changeCoverAria(playlist.name)}
                className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)]"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {t.playlistDetail.changeCover}
              </button>
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                disabled={playlist.tracks.length === 0}
                aria-label={t.playlistDetail.shareAria}
                className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] disabled:opacity-50"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.playlistDetail.share}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(playlist.name);
                  setIsRenaming(true);
                }}
                aria-label={t.playlistDetail.renameAria}
                className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                {t.playlistDetail.rename}
              </button>
              <div className="inline-flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsBackupOpen(true)}
                  aria-label={t.playlistDetail.backupAria}
                  className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.playlistDetail.backup}
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label={t.playlistDetail.deleteAria}
                    className="m3-state-layer inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.playlistDetail.delete}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDeletePlaylist}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]"
                  >
                    {t.playlistDetail.confirmDelete}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {playlist.tracks.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center py-8 text-center"
        >
          <div className="max-w-sm space-y-3 px-4">
            <p className="text-sm font-semibold">{t.playlistDetail.emptyTitle}</p>
            <p className="text-xs leading-relaxed text-[var(--arc-text-muted)]">
              {t.playlistDetail.emptyHint}
            </p>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              {t.playlistDetail.browseHome}
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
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
                aria-label={t.playlistDetail.removeTrackAria(track.title, playlist.name)}
                className="m3-state-layer flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-border-strong)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <PlaylistShareSheet
        playlist={isShareOpen ? playlist : null}
        onClose={() => setIsShareOpen(false)}
      />

      <PlaylistCoverModal
        isOpen={isCoverOpen}
        playlistName={playlist.name}
        currentCoverUrl={playlist.coverUrl}
        onSave={(nextCoverUrl) => updatePlaylistCover(playlist.id, nextCoverUrl)}
        onClose={() => setIsCoverOpen(false)}
      />

      <BackupModal isOpen={isBackupOpen} onClose={() => setIsBackupOpen(false)} />
    </div>
  );
}
