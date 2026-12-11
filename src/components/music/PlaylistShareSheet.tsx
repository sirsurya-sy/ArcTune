'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Share2, X } from 'lucide-react';
import type { Playlist } from '@/types/music';
import { encodeSharedPlaylist } from '@/lib/share/playlistCodec';

interface PlaylistShareSheetProps {
  playlist: Playlist | null;
  onClose: () => void;
}

/** Accessible Material You dialog generating a compressed share link for a local playlist. */
export function PlaylistShareSheet({ playlist, onClose }: PlaylistShareSheetProps) {
  const [copied, setCopied] = useState(false);
  const headingId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!playlist) return;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [playlist, onClose]);

  const encoded = useMemo(() => {
    if (!playlist) return null;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return encodeSharedPlaylist(playlist, origin);
  }, [playlist]);

  if (!playlist || !encoded) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(encoded.shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full max-w-lg rounded-[28px] p-6 border shadow-2xl bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={headingId} className="text-lg font-bold">
                Bagikan Playlist
              </h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                {playlist.name} ({playlist.tracks.length} lagu)
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog bagikan"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container-highest)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
          Siapa pun yang membuka tautan ini bisa langsung memutar semua lagu atau menyimpannya ke Library browser mereka tanpa perlu akun.
        </p>

        {encoded.exceedsSafeLength && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl p-3 text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Panjang URL melebihi 4000 karakter ({encoded.shareUrl.length} karakter) dan bisa terpotong di beberapa aplikasi chat. Gunakan Export Backup JSON di halaman Library untuk playlist sangat besar.
            </span>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="arctune-share-url" className="block text-xs font-semibold">
            Tautan Playlist Terkompresi
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="arctune-share-url"
              type="text"
              readOnly
              value={encoded.shareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-11 flex-1 rounded-full px-4 font-mono text-xs bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline)]"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="m3-spring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Salin Link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
