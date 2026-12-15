'use client';

import { useEffect, type CSSProperties } from 'react';
import {
  ChevronUp,
  ExternalLink,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useOptionalTheme } from '@/context/ThemeContext';
import { formatPlayerClock } from '@/lib/youtube/parsers';
import { WavyProgressSlider } from '@/components/player/WavyProgressSlider';
import { SleepTimerControl } from '@/components/player/SleepTimerControl';

interface PlayerBarProps {
  isSheetOpen: boolean;
  onOpenSheet: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/** Docked Material You playback bar preserving Play/Pause shape-morphing, seek progress, volume, and keyboard shortcuts. */
export function PlayerBar({ isSheetOpen, onOpenSheet }: PlayerBarProps) {
  const { t } = useOptionalLanguage();
  const theme = useOptionalTheme();
  const wavyProgress = theme?.settings.wavyProgressEnabled ?? true;
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTimeSec,
    durationSec,
    volume,
    isMuted,
    shuffle,
    repeat,
    notice,
    togglePlayPause,
    next,
    prev,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    dismissNotice,
  } = usePlayer();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target) || !currentTrack) return;

      if (event.code === 'Space') {
        event.preventDefault();
        togglePlayPause();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        seekTo(Math.min(durationSec || currentTimeSec + 5, currentTimeSec + 5));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        seekTo(Math.max(0, currentTimeSec - 5));
      } else if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        toggleMute();
      } else if (event.shiftKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        next();
      } else if (event.shiftKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        prev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentTrack, currentTimeSec, durationSec, togglePlayPause, seekTo, toggleMute, next, prev]);

  useEffect(() => {
    if (!notice || notice.kind !== 'info') return;
    const timer = window.setTimeout(() => {
      dismissNotice();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [notice, dismissNotice]);

  const maxSeek = durationSec > 0 ? durationSec : Math.max(100, Math.ceil(currentTimeSec));
  const clampedSeek = Math.min(currentTimeSec, maxSeek);
  const seekPercent = maxSeek > 0 ? Math.min(100, Math.max(0, (clampedSeek / maxSeek) * 100)) : 0;
  const volumePercent = isMuted ? 0 : Math.min(100, Math.max(0, volume));

  return (
    <>
      {notice && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[142px] lg:bottom-24 z-50 flex justify-center">
          <div
            role="status"
            className="pointer-events-auto arc-toast-enter glisse-glass-elevated w-full max-w-md flex items-center justify-between gap-3 rounded-2xl p-3.5 border text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-strong)]"
          >
            <div className="flex-1 text-center space-y-1 text-xs pl-8">
              <p className="font-semibold">{notice.message}</p>
              {notice.youtubeUrl && (
                <a
                  href={notice.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  data-protection-allow="new-tab"
                  className="inline-flex items-center justify-center gap-1 font-semibold underline text-[var(--arc-accent-text)]"
                >
                  <span>{t.player.openOnYoutube}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label={t.player.dismissNotice}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {currentTrack && (
        <section
          aria-label={t.player.controlsRegion}
          className="fixed inset-x-0 bottom-[62px] lg:static lg:inset-auto lg:bottom-auto lg:shrink-0 z-30 border-t border-[var(--arc-border-subtle)] glisse-glass px-3 py-2.5 sm:px-5 lg:px-6 lg:py-3 m3-surface-transition"
        >
          <div className="mx-auto flex max-w-full items-center justify-between gap-3 lg:gap-5">
            <div className="flex min-w-0 flex-1 lg:flex-none lg:w-64 xl:w-72 items-center gap-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--arc-border-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentTrack.thumbnailUrl}
                  alt={currentTrack.title}
                  width={96}
                  height={96}
                  draggable={false}
                  className="h-full w-full object-cover scale-[1.34]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold leading-snug">{currentTrack.title}</p>
                <p className="truncate text-xs text-[var(--arc-text-secondary)]">
                  {isBuffering ? t.player.loading : currentTrack.channelTitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 lg:flex-1 lg:gap-5 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={prev}
                  aria-label={t.player.prevTrack}
                  className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] active:scale-[0.95]"
                >
                  <SkipBack className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? t.player.pause : t.player.play}
                  aria-pressed={isPlaying}
                  data-playing={isPlaying ? 'true' : 'false'}
                  className="m3-play-morph flex h-12 w-12 items-center justify-center shadow-sm active:scale-[0.97]"
                  style={{
                    backgroundColor: 'var(--md-sys-color-primary)',
                    color: 'var(--md-sys-color-on-primary)',
                  }}
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={next}
                  aria-label={t.player.nextTrack}
                  className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] active:scale-[0.95]"
                >
                  <SkipForward className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="hidden lg:flex flex-1 items-center gap-3 min-w-0 max-w-2xl">
                <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[var(--arc-text-muted)]">
                  {formatPlayerClock(currentTimeSec)}
                </span>
                <WavyProgressSlider
                  min={0}
                  max={maxSeek}
                  value={clampedSeek}
                  isPlaying={isPlaying}
                  wavy={wavyProgress}
                  ariaLabel={t.player.seekLabel}
                  onChange={(nextVal) => seekTo(nextVal)}
                />
                <span className="w-10 font-mono text-[11px] tabular-nums text-[var(--arc-text-muted)]">
                  {durationSec > 0 ? formatPlayerClock(durationSec) : '--:--'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label={t.player.shuffleLabel}
                aria-pressed={shuffle}
                className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer ${
                  shuffle
                    ? 'bg-[var(--arc-nav-active)] text-[var(--arc-accent-text)]'
                    : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={t.player.repeatLabel(repeat)}
                className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer ${
                  repeat !== 'off'
                    ? 'bg-[var(--arc-nav-active)] text-[var(--arc-accent-text)]'
                    : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {repeat === 'one' ? (
                  <Repeat1 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <SleepTimerControl variant="bar" className="hidden sm:inline-flex" />

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? t.player.unmuteLabel : t.player.muteLabel}
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={100}
                value={volumePercent}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label={t.player.volumeLabel}
                className="hidden md:block w-24 arc-range cursor-pointer"
                style={{ '--range-progress': `${volumePercent}%` } as CSSProperties}
              />

              {!isSheetOpen && (
                <button
                  type="button"
                  onClick={onOpenSheet}
                  aria-label={t.player.openQueuePanel}
                  className="xl:hidden m3-state-layer flex h-11 w-11 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
                >
                  <ListMusic className="h-4 w-4" aria-hidden="true" />
                  <ChevronUp className="sr-only" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
