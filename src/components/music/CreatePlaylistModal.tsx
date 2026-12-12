'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { FolderPlus, ImagePlus, X } from 'lucide-react';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { PlaylistCoverModal } from '@/components/music/PlaylistCoverModal';

interface CreatePlaylistModalProps {
  isOpen: boolean;
  onCreate: (name: string, coverUrl?: string) => void;
  onClose: () => void;
}

/** Modal dialog for creating a new playlist with a custom name and optional cover artwork. */
export function CreatePlaylistModal({ isOpen, onCreate, onClose }: CreatePlaylistModalProps) {
  if (!isOpen) return null;
  return <CreatePlaylistModalContent onCreate={onCreate} onClose={onClose} />;
}

function CreatePlaylistModalContent({
  onCreate,
  onClose,
}: {
  onCreate: (name: string, coverUrl?: string) => void;
  onClose: () => void;
}) {
  const { t } = useOptionalLanguage();
  const headingId = useId();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | undefined>(undefined);
  const [isCoverModalOpen, setIsCoverModalOpen] = useState(false);

  useEffect(() => {
    if (isCoverModalOpen) return;
    inputRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isCoverModalOpen, onClose]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed, coverUrl);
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
        className="arc-modal-enter w-full max-w-md rounded-[24px] p-6 border bg-[var(--arc-surface-elevated)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-elevated)] space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              <FolderPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id={headingId} className="text-lg font-bold truncate">
              {t.createPlaylistModal.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.createPlaylistModal.closeAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsCoverModalOpen(true)}
              aria-label={t.library.newPlaylistCoverButton}
              title={t.library.newPlaylistCoverButton}
              className="m3-spring relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[18px] border border-[var(--arc-border-strong)] hover:border-[var(--arc-accent-border)] overflow-hidden"
            >
              <PlaylistCover
                coverUrl={coverUrl}
                name={name.trim() || t.library.newPlaylistCoverButton}
                size="md"
                decorative
                className="h-full w-full"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--arc-surface-elevated)]/90 border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
              </span>
            </button>

            <div className="flex-1 min-w-0 space-y-1.5">
              <label htmlFor={inputId} className="block text-xs font-semibold">
                {t.library.newPlaylistLabel}
              </label>
              <input
                ref={inputRef}
                id={inputId}
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t.library.newPlaylistPlaceholder}
                maxLength={60}
                className="min-h-11 w-full rounded-full px-4 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--arc-border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="m3-spring m3-state-layer inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
            >
              {t.createPlaylistModal.cancel}
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="m3-spring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] disabled:bg-[var(--arc-surface-secondary)] disabled:text-[var(--arc-text-muted)] disabled:border disabled:border-[var(--arc-border-subtle)]"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              {t.library.createPlaylist}
            </button>
          </div>
        </form>
      </div>

      <PlaylistCoverModal
        isOpen={isCoverModalOpen}
        isNewPlaylist
        playlistName={name}
        currentCoverUrl={coverUrl}
        onSave={(nextCoverUrl) => {
          setCoverUrl(nextCoverUrl);
          return true;
        }}
        onClose={() => setIsCoverModalOpen(false)}
      />
    </div>
  );
}
