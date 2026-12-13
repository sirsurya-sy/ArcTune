'use client';

import type { CSSProperties } from 'react';
import { ListX, Play, Trash2 } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { formatDuration } from '@/lib/youtube/parsers';

/** Interactive Up Next queue list supporting direct jump, removal, and animated playback indicator. */
export function QueuePanel() {
  const { t } = useOptionalLanguage();
  const {
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    playQueueIndex,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  const effectiveVolume = isMuted ? 0 : Math.max(0, Math.min(100, volume));
  const isAudiblyPlaying = isPlaying && !isBuffering && effectiveVolume > 0;
  const eqEnergy = effectiveVolume === 0 ? 0.25 : 0.42 + (effectiveVolume / 100) * 0.58;

  if (queue.length === 0) {
    return (
      <div
        role="status"
        className="py-3 px-2 text-center text-xs text-[var(--arc-text-secondary)] leading-relaxed"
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
              className={`flex items-center gap-2 rounded-2xl p-1.5 border [box-shadow:var(--arc-shadow-card)] transition-colors ${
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
                {active && (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]">
                    {isPlaying ? (
                      <span
                        data-testid="queue-equalizer"
                        data-eq-state={isAudiblyPlaying ? 'active' : isBuffering ? 'buffering' : 'muted'}
                        className="arc-eq inline-flex items-end gap-[2.5px] h-3.5"
                        style={{ '--eq-energy': String(eqEnergy) } as CSSProperties}
                        aria-hidden="true"
                      >
                        <span className="arc-eq-bar arc-eq-bar-1 w-[2.5px] h-full bg-current rounded-full" />
                        <span className="arc-eq-bar arc-eq-bar-2 w-[2.5px] h-full bg-current rounded-full" />
                        <span className="arc-eq-bar arc-eq-bar-3 w-[2.5px] h-full bg-current rounded-full" />
                      </span>
                    ) : (
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    )}
                  </span>
                )}
                <span className={`min-w-0 flex-1 ${active ? '' : 'px-1'}`}>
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
