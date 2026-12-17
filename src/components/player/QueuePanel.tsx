'use client';

import { useState } from 'react';
import { ChevronRight, Play, Trash2, X } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
import { isSameUnderlyingSong } from '@/lib/music/recommendations';

interface QueuePanelProps {
  onClose?: () => void;
}

/** Compact "Next in queue" card showing strictly 1 distinct upcoming song plus an "Open queue" button. */
export function NextInQueueCard({ onOpenQueue }: { onOpenQueue: () => void }) {
  const { queue, currentIndex, currentTrack, playQueueIndex } = usePlayer();
  const { t } = useOptionalLanguage();

  let nextIndex = -1;
  const startIdx = currentIndex >= 0 ? currentIndex + 1 : 0;
  for (let i = startIdx; i < queue.length; i += 1) {
    const candidate = queue[i];
    if (!candidate) continue;
    if (currentTrack && (candidate.id === currentTrack.id || isSameUnderlyingSong(candidate, currentTrack))) {
      continue;
    }
    nextIndex = i;
    break;
  }
  const nextTrack = nextIndex >= 0 ? queue[nextIndex] ?? null : null;

  return (
    <section
      aria-label={t.queue.nextInQueueTitle}
      data-testid="next-in-queue-preview"
      className="shrink-0 rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]/55 p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold tracking-wide text-[var(--md-sys-color-on-surface)]">
          {t.queue.nextInQueueTitle}
        </h3>
        <button
          type="button"
          onClick={onOpenQueue}
          data-testid="open-queue-button"
          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
        >
          <span>{t.queue.openQueue}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {nextTrack ? (
        <button
          type="button"
          onClick={() => playQueueIndex(nextIndex)}
          className="flex w-full items-center gap-2.5 rounded-xl p-1 text-left transition-colors hover:bg-[var(--arc-surface-secondary)]"
          aria-label={t.queue.playFromQueue(nextTrack.title)}
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[var(--arc-surface-secondary)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={nextTrack.thumbnailUrl}
              alt={nextTrack.title}
              width={72}
              height={72}
              draggable={false}
              className="h-full w-full object-cover scale-[1.28]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              {nextTrack.title}
            </p>
            <p className="truncate text-[11px] text-[var(--arc-text-secondary)]">
              {nextTrack.channelTitle}
            </p>
          </div>
        </button>
      ) : (
        <p className="text-xs leading-relaxed text-[var(--arc-text-secondary)]">{t.queue.empty}</p>
      )}
    </section>
  );
}

/** Tabbed Queue & Recently Played panel: active track uses a highlight container while upcoming & history tracks remain clean and containerless. */
export function QueuePanel({ onClose }: QueuePanelProps = {}) {
  const {
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    playTrack,
    playQueueIndex,
    removeFromQueue,
    clearUpcomingQueue,
  } = usePlayer();
  const library = useOptionalLibrary();
  const { t } = useOptionalLanguage();
  const [activeTab, setActiveTab] = useState<'queue' | 'recent'>('queue');

  const effectiveVolume = isMuted ? 0 : volume;
  const isAudiblyPlaying = isPlaying && !isBuffering && effectiveVolume > 0;
  const recentlyPlayed = library?.recentlyPlayed ?? [];

  return (
    <div className="flex flex-col min-h-0 flex-1 space-y-3" data-testid="queue-panel-expanded">
      <div className="flex items-center justify-between gap-2">
        <SlidingSegmentedGroup
          activeKey={activeTab}
          role="tablist"
          ariaLabel={t.queue.openQueue}
          className="inline-flex min-w-0 items-center rounded-full p-0.5 bg-[var(--arc-surface-secondary)] border border-[var(--arc-border-strong)]"
          pillClassName="rounded-full bg-[var(--md-sys-color-primary)] [box-shadow:var(--arc-shadow-control)]"
        >
          <button
            type="button"
            role="tab"
            data-segment-id="queue"
            aria-selected={activeTab === 'queue'}
            onClick={() => setActiveTab('queue')}
            className={`relative z-10 inline-flex items-center justify-center leading-none whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              activeTab === 'queue'
                ? 'text-[var(--md-sys-color-on-primary)]'
                : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            {t.queue.tabQueue}
          </button>
          <button
            type="button"
            role="tab"
            data-segment-id="recent"
            aria-selected={activeTab === 'recent'}
            onClick={() => setActiveTab('recent')}
            className={`relative z-10 inline-flex items-center justify-center leading-none whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              activeTab === 'recent'
                ? 'text-[var(--md-sys-color-on-primary)]'
                : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            {t.queue.tabRecentlyPlayed}
          </button>
        </SlidingSegmentedGroup>

        {onClose && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.queue.closeQueueView}
              className="m3-state-layer inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {activeTab === 'queue' ? (
        queue.length === 0 ? (
          <p className="py-4 px-2 text-center text-xs text-[var(--arc-text-secondary)] leading-relaxed">
            {t.queue.empty}
          </p>
        ) : (
          <ul
            className="space-y-1.5 overflow-y-auto arc-scrollbar pr-1 flex-1"
            aria-label={t.queue.listAria}
          >
            {queue.map((track, idx) => {
              // Keep Queue focused strictly on Now playing + Next up (history lives under Recently played).
              if (currentIndex >= 0 && idx < currentIndex) {
                return null;
              }
              const active = idx === currentIndex;
              const isFirstUpcoming =
                (currentIndex >= 0 && idx === currentIndex + 1) ||
                (currentIndex < 0 && idx === 0);
              return (
                <li
                  key={`${track.id}-${idx}`}
                  data-active-queue-item={active ? 'true' : 'false'}
                  className="space-y-1"
                >
                  {active && (
                    <p className="px-1 pt-0.5 text-[11px] font-semibold text-[var(--arc-text-secondary)]">
                      {t.queue.nowPlayingSection}
                    </p>
                  )}
                  {isFirstUpcoming && (
                    <div className="flex items-center justify-between gap-2 px-1 pt-2">
                      <p className="text-[11px] font-semibold text-[var(--arc-text-secondary)]">
                        {t.queue.nextUpSection}
                      </p>
                      <button
                        type="button"
                        data-testid="clear-upcoming-queue-button"
                        onClick={clearUpcomingQueue}
                        aria-label={t.queue.clearUpcomingAria}
                        title={t.queue.clearUpcomingAria}
                        className="text-[11px] font-semibold text-[var(--arc-accent-text)] hover:opacity-80 transition-opacity cursor-pointer"
                      >
                        {t.queue.clearUpcomingLabel}
                      </button>
                    </div>
                  )}
                  <div
                    className={`group flex items-center gap-2 transition-colors ${
                      active
                        ? 'rounded-2xl p-1.5 border bg-[var(--md-sys-color-primary-container)] border-[var(--arc-accent-border)] [box-shadow:var(--arc-shadow-card)] text-[var(--md-sys-color-on-primary-container)]'
                        : 'rounded-xl px-1.5 py-1 border-0 bg-transparent shadow-none hover:bg-[var(--arc-surface-secondary)]/55 text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playQueueIndex(idx)}
                      aria-label={t.queue.playFromQueue(track.title)}
                      className="flex flex-1 min-w-0 items-center gap-2.5 text-left rounded-xl p-0.5"
                    >
                      {active ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]">
                          {isPlaying ? (
                            <span
                              data-testid="queue-equalizer"
                              data-eq-state={
                                isAudiblyPlaying
                                  ? 'active'
                                  : isBuffering
                                    ? 'buffering'
                                    : 'muted'
                              }
                              className="arc-eq inline-flex items-end gap-[2.5px] h-3.5"
                              style={{ '--eq-energy': (effectiveVolume / 100).toFixed(2) } as React.CSSProperties}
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
                      ) : (
                        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-[var(--arc-surface-secondary)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={track.thumbnailUrl}
                            alt={track.title}
                            width={64}
                            height={64}
                            draggable={false}
                            className="h-full w-full object-cover scale-[1.28]"
                          />
                        </div>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{track.title}</span>
                        <span className="block truncate text-[11px] text-[var(--arc-text-secondary)]">
                          {track.channelTitle}
                        </span>
                      </span>
                    </button>

                    {!active && (
                      <button
                        type="button"
                        onClick={() => removeFromQueue(idx)}
                        aria-label={t.queue.removeFromQueue(track.title)}
                        className="m3-state-layer flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--arc-text-muted)] opacity-70 hover:opacity-100 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : recentlyPlayed.length === 0 ? (
        <p className="py-4 px-2 text-center text-xs text-[var(--arc-text-secondary)] leading-relaxed">
          {t.queue.recentlyPlayedEmpty}
        </p>
      ) : (
        <ul
          className="space-y-1.5 overflow-y-auto arc-scrollbar pr-1 flex-1"
          aria-label={t.queue.tabRecentlyPlayed}
        >
          {recentlyPlayed.map((track) => (
            <li key={track.id}>
              <button
                type="button"
                onClick={() => playTrack(track, recentlyPlayed)}
                className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 border-0 bg-transparent shadow-none text-left transition-colors hover:bg-[var(--arc-surface-secondary)]/55"
                aria-label={t.track.play(track.title)}
              >
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-[var(--arc-surface-secondary)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={track.thumbnailUrl}
                    alt={track.title}
                    width={64}
                    height={64}
                    draggable={false}
                    className="h-full w-full object-cover scale-[1.28]"
                  />
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                    {track.title}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--arc-text-secondary)]">
                    {track.channelTitle}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
