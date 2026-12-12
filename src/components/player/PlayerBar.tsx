'use client';

import { useEffect } from 'react';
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
import { formatPlayerClock } from '@/lib/youtube/parsers';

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

/** Floating Material You playback bar with shape-morphing controls, seek bar, volume, and keyboard shortcuts. */
export function PlayerBar({ isSheetOpen, onOpenSheet }: PlayerBarProps) {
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

  const maxSeek = durationSec > 0 ? durationSec : Math.max(100, Math.ceil(currentTimeSec));

  return (
    <>
      {notice && (
        <div
          role="status"
          className="fixed right-4 left-4 sm:left-auto sm:max-w-md bottom-40 lg:bottom-24 z-50 flex items-start justify-between gap-3 rounded-2xl p-3.5 shadow-xl border bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]"
        >
          <div className="space-y-1 text-xs">
            <p className="font-semibold">{notice.message}</p>
            {notice.youtubeUrl && (
              <a
                href={notice.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline text-[var(--md-sys-color-primary)]"
              >
                <span>Buka di YouTube</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Tutup notifikasi pemutar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {currentTrack && (
        <section
          aria-label="Kontrol pemutar musik"
          className="fixed inset-x-0 bottom-[62px] lg:bottom-0 z-30 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-high)]/95 backdrop-blur-md px-3 py-2.5 sm:px-5 m3-surface-transition"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            {/* Active Track Info */}
            <div className="flex min-w-0 flex-1 lg:flex-none lg:w-72 items-center gap-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--md-sys-color-surface-container-lowest)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentTrack.thumbnailUrl}
                  alt={currentTrack.title}
                  width={96}
                  height={96}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{currentTrack.title}</p>
                <p className="truncate text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {isBuffering ? 'Memuat stream YouTube...' : currentTrack.channelTitle}
                </p>
              </div>
            </div>

            {/* Center Playback Controls & Seek Bar */}
            <div className="flex flex-col items-center gap-1.5 lg:flex-1 lg:max-w-xl">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Acak antrean"
                  aria-pressed={shuffle}
                  className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer ${
                    shuffle
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                >
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={prev}
                  aria-label="Lagu sebelumnya"
                  className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] active:scale-90"
                >
                  <SkipBack className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
                  aria-pressed={isPlaying}
                  data-playing={isPlaying ? 'true' : 'false'}
                  className="m3-play-morph flex h-12 w-12 items-center justify-center shadow-md active:scale-95"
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
                  aria-label="Lagu berikutnya"
                  className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] active:scale-90"
                >
                  <SkipForward className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Mode ulangi: ${repeat}`}
                  className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer ${
                    repeat !== 'off'
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Repeat className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="hidden lg:flex w-full items-center gap-2.5">
                <span className="w-11 text-right font-mono text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {formatPlayerClock(currentTimeSec)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={maxSeek}
                  value={Math.min(currentTimeSec, maxSeek)}
                  onChange={(event) => seekTo(Number(event.target.value))}
                  aria-label="Geser posisi lagu"
                  className="h-1.5 flex-1 cursor-pointer accent-[var(--md-sys-color-primary)]"
                />
                <span className="w-11 font-mono text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {durationSec > 0 ? formatPlayerClock(durationSec) : '--:--'}
                </span>
              </div>
            </div>

            {/* Volume (Desktop) + Expand Sheet (Mobile/Tablet) */}
            <div className="flex items-center justify-end gap-2 lg:w-56">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Bunyikan suara' : 'Bisukan suara'}
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full m3-state-layer text-[var(--md-sys-color-on-surface-variant)]"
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
                value={isMuted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Atur volume"
                className="hidden md:block w-24 h-1.5 cursor-pointer accent-[var(--md-sys-color-primary)]"
              />

              {!isSheetOpen && (
                <button
                  type="button"
                  onClick={onOpenSheet}
                  aria-label="Buka panel antrean dan video"
                  className="xl:hidden m3-state-layer flex h-11 w-11 items-center justify-center rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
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
