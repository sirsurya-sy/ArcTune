'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Modal dialog for downloading a JSON library backup or restoring playlists and liked songs from a file. */
export function BackupModal({ isOpen, onClose }: BackupModalProps) {
  if (!isOpen) return null;
  return <BackupModalContent onClose={onClose} />;
}

function BackupModalContent({ onClose }: { onClose: () => void }) {
  const { t } = useOptionalLanguage();
  const { exportBackupJson, importBackupJson } = useLibrary();
  const headingId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );

  useEffect(() => {
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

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
              <Download className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id={headingId} className="text-lg font-bold truncate">
              {t.backupModal.title}
            </h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.backupModal.closeAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-bold">{t.library.backupExportTitle}</h3>
          <p className="text-xs text-[var(--arc-text-secondary)]">{t.library.backupExportHint}</p>
          <button
            type="button"
            onClick={handleExport}
            className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.library.backupDownload}
          </button>
        </div>

        <div className="space-y-2 pt-4 border-t border-[var(--arc-border-subtle)]">
          <h3 className="text-sm font-bold">{t.library.backupImportTitle}</h3>
          <p className="text-xs text-[var(--arc-text-secondary)]">{t.library.backupImportHint}</p>
          <label className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] cursor-pointer active:scale-[0.98]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{t.library.backupChooseFile}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => void handleImportFile(event)}
              className="sr-only"
            />
          </label>
        </div>

        {backupMessage && (
          <p
            role={backupMessage.kind === 'err' ? 'alert' : 'status'}
            className={`rounded-2xl p-3 text-center text-xs font-semibold ${
              backupMessage.kind === 'err'
                ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
                : 'bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]'
            }`}
          >
            {backupMessage.text}
          </p>
        )}
      </div>
    </div>
  );
}
