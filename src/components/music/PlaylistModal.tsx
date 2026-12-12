'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, FolderPlus, ImagePlus, X } from 'lucide-react';
import type { Track } from '@/types/music';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { PlaylistCoverModal } from '@/components/music/PlaylistCoverModal';

interface PlaylistModalProps {
  track: Track | null;
  onClose: () => void;
}

/** Dialog to add or remove a track across playlists or create a new one. */
export function PlaylistModal({ track, onClose }: PlaylistModalProps) {
  if (!track) return null;
  return <PlaylistModalContent key={track.id} track={track} onClose={onClose} />;
}

function PlaylistModalContent({
  track,
  onClose,
}: {
  track: Track;
  onClose: () => void;
}) {
  const { t } = useOptionalLanguage();
  const { playlists, createPlaylist, addTrackToPlaylist, removeTrackFromPlaylist } = useLibrary();
  const [newName, setNewName] = useState('');
  const [newCoverUrl, setNewCoverUrl] = useState<string | undefined>(undefined);
  const [isCoverModalOpen, setIsCoverModalOpen] = useState(false);
  const headingId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isCoverModalOpen) return;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isCoverModalOpen, onClose]);

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    createPlaylist(trimmed, undefined, [track], newCoverUrl);
    setNewName('');
    setNewCoverUrl(undefined);
    onClose();
  };

  return (
    <div
      className="arc-backdrop-enter fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="arc-modal-enter w-full max-w-md rounded-[24px] p-6 border bg-[var(--arc-surface-elevated)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-elevated)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={headingId} className="text-lg font-bold">
              {t.playlistModal.title}
            </h2>
            <p className="truncate text-xs text-[var(--arc-text-secondary)] mt-0.5">
              {track.title}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.playlistModal.closeAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 max-h-60 overflow-y-auto overscroll-contain arc-scrollbar space-y-2">
          {playlists.length === 0 ? (
            <p className="rounded-2xl p-4 text-xs text-center bg-[var(--arc-surface-inset)] text-[var(--arc-text-secondary)]">
              {t.playlistModal.empty}
            </p>
          ) : (
            playlists.map((pl) => {
              const contains = pl.tracks.some((item) => item.id === track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  aria-pressed={contains}
                  onClick={() =>
                    contains
                      ? removeTrackFromPlaylist(pl.id, track.id)
                      : addTrackToPlaylist(pl.id, track)
                  }
                  className={`m3-spring w-full flex items-center justify-between gap-3 rounded-2xl p-3 text-left border ${
                    contains
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--arc-accent-border)]'
                      : 'bg-[var(--arc-surface-inset)] border-[var(--arc-border-subtle)] hover:border-[var(--arc-border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlaylistCover
                      coverUrl={pl.coverUrl}
                      name={pl.name}
                      size="sm"
                      decorative
                      className="h-10 w-10 shrink-0 rounded-xl border border-[var(--arc-border-subtle)]"
                    />
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{pl.name}</span>
                      <span className="block text-xs opacity-75">
                        {t.library.songsCount(pl.tracks.length)}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      contains
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'border border-[var(--arc-border-strong)]'
                    }`}
                  >
                    {contains && <Check className="h-4 w-4" aria-hidden="true" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <form onSubmit={handleCreate} className="mt-5 pt-4 border-t border-[var(--arc-border-subtle)] space-y-2.5">
          <label htmlFor="arctune-quick-playlist-name" className="block text-xs font-semibold">
            {t.playlistModal.newPlaylistLabel}
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsCoverModalOpen(true)}
              aria-label={t.playlistModal.chooseCoverAria}
              title={t.playlistModal.chooseCoverAria}
              className="m3-spring relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--arc-border-strong)] hover:border-[var(--arc-accent-border)] overflow-hidden"
            >
              <PlaylistCover
                coverUrl={newCoverUrl}
                name={newName.trim() || t.playlistModal.chooseCoverAria}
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
            <input
              id="arctune-quick-playlist-name"
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={t.playlistModal.newPlaylistPlaceholder}
              maxLength={60}
              className="min-h-11 flex-1 min-w-0 rounded-full px-4 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)]"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="m3-spring inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98] disabled:bg-[var(--arc-surface-secondary)] disabled:text-[var(--arc-text-muted)] disabled:border disabled:border-[var(--arc-border-subtle)]"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              {t.playlistModal.create}
            </button>
          </div>
        </form>
      </div>

      <PlaylistCoverModal
        isOpen={isCoverModalOpen}
        isNewPlaylist
        playlistName={newName}
        currentCoverUrl={newCoverUrl}
        onSave={(nextCoverUrl) => {
          setNewCoverUrl(nextCoverUrl);
          return true;
        }}
        onClose={() => setIsCoverModalOpen(false)}
      />
    </div>
  );
}
