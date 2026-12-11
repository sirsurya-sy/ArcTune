'use client';

import { ListX, Play, Trash2 } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { formatDuration } from '@/lib/youtube/parsers';

/** Interactive Up Next queue list supporting direct jump, removal, and clearing. */
export function QueuePanel() {
  const {
    queue,
    currentIndex,
    isPlaying,
    playQueueIndex,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  if (queue.length === 0) {
    return (
      <div
        role="status"
        className="rounded-2xl p-4 text-center text-xs bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]"
      >
        Antrean masih kosong. Pilih lagu atau klik tombol tambah antrean untuk menyusun daftar putar.
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-0 flex-1 space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
          Antrean Putar ({queue.length})
        </span>
        <button
          type="button"
          onClick={clearQueue}
          className="m3-state-layer inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <ListX className="h-3.5 w-3.5" aria-hidden="true" />
          Kosongkan
        </button>
      </div>

      <ul className="space-y-1.5 overflow-y-auto pr-1 flex-1" aria-label="Daftar antrean musik">
        {queue.map((track, idx) => {
          const active = idx === currentIndex;
          return (
            <li
              key={`${track.id}-${idx}`}
              className={`flex items-center gap-2 rounded-2xl p-1.5 border transition-colors ${
                active
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-transparent hover:border-[var(--md-sys-color-outline-variant)]'
              }`}
            >
              <button
                type="button"
                onClick={() => playQueueIndex(idx)}
                aria-label={`Putar ${track.title} dari antrean`}
                className="flex flex-1 min-w-0 items-center gap-2.5 text-left rounded-xl p-1"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--md-sys-color-surface-container-highest)] text-[11px] font-mono">
                  {active && isPlaying ? (
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-0.5 h-3 bg-current animate-pulse rounded-full" />
                      <span className="w-0.5 h-2 bg-current animate-pulse rounded-full" />
                      <span className="w-0.5 h-3 bg-current animate-pulse rounded-full" />
                    </span>
                  ) : active ? (
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{track.title}</span>
                  <span className="block truncate text-[11px] opacity-75">
                    {track.channelTitle}
                    {track.durationSec > 0 ? ` · ${formatDuration(track.durationSec)}` : ''}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => removeFromQueue(idx)}
                aria-label={`Hapus ${track.title} dari antrean`}
                className="m3-state-layer flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-75 hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
