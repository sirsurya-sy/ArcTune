'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Check, ImagePlus, Link2, RotateCcw, Upload, X } from 'lucide-react';
import { useOptionalLanguage } from '@/context/LanguageContext';
import {
  CoverImageError,
  processCoverImageFile,
  validateCoverImageUrl,
} from '@/lib/media/coverImage';
import { PlaylistCover } from '@/components/music/PlaylistCover';

interface PlaylistCoverModalProps {
  isOpen: boolean;
  playlistName: string;
  currentCoverUrl?: string;
  isNewPlaylist?: boolean;
  onSave: (nextCoverUrl: string | undefined) => boolean | void;
  onClose: () => void;
}

/** Modal allowing users to upload a local cover image, apply an image URL, or reset to the ArcTune placeholder. */
export function PlaylistCoverModal(props: PlaylistCoverModalProps) {
  if (!props.isOpen) return null;
  return (
    <PlaylistCoverModalContent
      key={`${props.isNewPlaylist ? 'new' : 'existing'}:${props.playlistName}:${props.currentCoverUrl ?? ''}`}
      {...props}
    />
  );
}

function PlaylistCoverModalContent({
  playlistName,
  currentCoverUrl,
  isNewPlaylist = false,
  onSave,
  onClose,
}: PlaylistCoverModalProps) {
  const { t } = useOptionalLanguage();
  const headingId = useId();
  const urlInputId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  const [draftCoverUrl, setDraftCoverUrl] = useState<string | undefined>(currentCoverUrl);
  const [urlInput, setUrlInput] = useState(() =>
    currentCoverUrl && !currentCoverUrl.startsWith('data:') ? currentCoverUrl : '',
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const dataUrl = await processCoverImageFile(file);
      setDraftCoverUrl(dataUrl);
      setUrlInput('');
    } catch (err) {
      if (err instanceof CoverImageError) {
        if (err.code === 'invalidFile') setErrorMsg(t.playlistCoverModal.invalidFileError);
        else if (err.code === 'fileTooLarge') setErrorMsg(t.playlistCoverModal.fileTooLargeError);
        else setErrorMsg(t.playlistCoverModal.imageDecodeError);
      } else {
        setErrorMsg(t.playlistCoverModal.imageDecodeError);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyUrl = (): string | undefined | false => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg(t.playlistCoverModal.invalidUrlError);
      return false;
    }
    const validated = validateCoverImageUrl(trimmed);
    if (!validated.ok) {
      setErrorMsg(t.playlistCoverModal.invalidUrlError);
      return false;
    }
    setErrorMsg(null);
    setDraftCoverUrl(validated.url);
    setUrlInput(validated.url);
    return validated.url;
  };

  const handleResetToPlaceholder = () => {
    setDraftCoverUrl(undefined);
    setUrlInput('');
    setErrorMsg(null);
  };

  const handleSave = () => {
    if (isProcessing) return;

    let coverToSave = draftCoverUrl;
    const trimmedUrl = urlInput.trim();
    if (trimmedUrl && trimmedUrl !== draftCoverUrl) {
      const applied = handleApplyUrl();
      if (applied === false) return;
      coverToSave = applied;
    }

    const result = onSave(coverToSave);
    if (result === false) {
      setErrorMsg(t.playlistCoverModal.storageQuotaError);
      return;
    }
    onClose();
  };

  const subtitleText = isNewPlaylist
    ? playlistName.trim() || t.playlistCoverModal.subtitleNew
    : playlistName;

  return (
    <div
      className="arc-backdrop-enter fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="arc-modal-enter w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain arc-scrollbar rounded-[24px] p-6 border bg-[var(--arc-surface-elevated)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-elevated)] space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id={headingId} className="text-lg font-bold">
                {t.playlistCoverModal.title}
              </h2>
              <p className="truncate text-xs text-[var(--arc-text-secondary)]">{subtitleText}</p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.playlistCoverModal.closeAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="shrink-0 space-y-1.5 text-center sm:text-left">
            <span className="block text-[11px] font-semibold text-[var(--arc-text-secondary)]">
              {t.playlistCoverModal.previewLabel}
            </span>
            <PlaylistCover
              coverUrl={draftCoverUrl}
              name={playlistName || t.playlistCoverModal.title}
              size="md"
              className="h-28 w-28 sm:h-32 sm:w-32 rounded-[18px] border border-[var(--arc-border-subtle)]"
            />
          </div>

          <div className="flex-1 w-full space-y-2.5">
            <label
              className={`m3-spring m3-state-layer inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-full px-4 text-xs font-bold border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] text-[var(--md-sys-color-on-surface)] ${
                isProcessing ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isProcessing ? t.playlistCoverModal.processing : t.playlistCoverModal.uploadDevice}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={(event) => void handleFileChange(event)}
                disabled={isProcessing}
                className="sr-only"
              />
            </label>

            <p className="text-[11px] leading-relaxed text-[var(--arc-text-muted)]">
              {t.playlistCoverModal.uploadHint}
            </p>

            {draftCoverUrl && (
              <button
                type="button"
                onClick={handleResetToPlaceholder}
                className="m3-spring m3-state-layer inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold border border-[var(--arc-border-subtle)] text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t.playlistCoverModal.removeCover}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[var(--arc-border-subtle)]">
          <div className="flex items-center justify-between">
            <label htmlFor={urlInputId} className="text-xs font-semibold">
              {t.playlistCoverModal.urlLabel}
            </label>
            <span className="text-[11px] text-[var(--arc-text-muted)]">
              {t.playlistCoverModal.orDivider}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Link2
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--arc-text-muted)]"
                aria-hidden="true"
              />
              <input
                id={urlInputId}
                type="url"
                value={urlInput}
                onChange={(event) => {
                  setUrlInput(event.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder={t.playlistCoverModal.urlPlaceholder}
                className="min-h-11 w-full rounded-full pl-10 pr-4 text-xs bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyUrl}
              disabled={!urlInput.trim()}
              className="m3-spring inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] disabled:opacity-50"
            >
              {t.playlistCoverModal.applyUrl}
            </button>
          </div>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-2xl p-3 text-center text-xs font-semibold bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
          >
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--arc-border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="m3-spring m3-state-layer inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
          >
            {t.playlistCoverModal.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isProcessing}
            className="m3-spring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] disabled:opacity-50"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {t.playlistCoverModal.save}
          </button>
        </div>
      </div>
    </div>
  );
}
