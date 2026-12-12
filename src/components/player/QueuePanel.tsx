'use client';

import { ListX, Play, Trash2 } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { formatDuration } from '@/lib/youtube/parsers';

/** Interactive Up Next queue list supporting direct jump, removal, and clearing. */
export function QueuePanel() {
  const { t } = useOptionalLanguage();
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
        className="rounded-[20px] p-4 text-center text-xs bg-[var(--arc-card)] text-[var(--arc-text-secondary)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] leading-relaxed"
      >
        {t.queue.empty}
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-0 flex-1 space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold tracking-wide text-[var(--arc-text-secondary)]">
          {t.queue.heading(queue.length)}
        </span>
        <button
          type="button"
          onClick={clearQueue}
          className="m3-state-layer inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <ListX className="h-3.5 w-3.5" aria-hidden="true" />
          {t.queue.clearAll}
        </button>
      </div>

      <ul className="space-y-1.5 overflow-y-auto arc-scrollbar pr-1 flex-1" aria-label={t.queue.listAria}>
        {queue.map((track, idx) => {
          const active = idx === currentIndex;
          return (
            <li
              key={`${track.id}-${idx}`}
              className={`flex items-center gap-2 rounded-2xl p-1.5 border transition-colors ${
                active
                  ? 'bg-[var(--arc-nav-active)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-accent-border)]'
                  : 'bg-[var(--arc-card)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]'
              }`}
            >
              <button
                type="button"
                onClick={() => playQueueIndex(idx)}
                aria-label={t.queue.playFromQueue(track.title)}
                className="flex flex-1 min-w-0 items-center gap-2.5 text-left rounded-xl p-1"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-mono ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--arc-surface-secondary)] text-[var(--arc-text-secondary)]'
                  }`}
                >
                  {active && isPlaying ? (
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-0.5 h-3 bg-current rounded-full" />
                      <span className="w-0.5 h-2 bg-current rounded-full" />
                      <span className="w-0.5 h-3 bg-current rounded-full" />
                    </span>
                  ) : active ? (
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{track.title}</span>
                  <span className="block truncate text-[11px] text-[var(--arc-text-secondary)]">
                    {track.channelTitle}
                    {track.durationSec > 0 ? ` · ${formatDuration(track.durationSec)}` : ''}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => removeFromQueue(idx)}
                aria-label={t.queue.removeFromQueue(track.title)}
                className="m3-state-layer flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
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
