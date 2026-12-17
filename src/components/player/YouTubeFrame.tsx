'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { formatPlayerClock } from '@/lib/youtube/parsers';

interface YouTubeFrameProps {
  className?: string;
  fullscreenButtonClassName?: string;
}

/** Visible dual-deck YouTube IFrame container enforcing >=200x200px size with clean custom overlay & theme-colored seek bar. */
export function YouTubeFrame({
  className = '',
  fullscreenButtonClassName = 'inline-flex',
}: YouTubeFrameProps) {
  const {
    attachDeckHost,
    activeDeck,
    currentTrack,
    isPlaying,
    isBuffering,
    currentTimeSec,
    durationSec,
    togglePlayPause,
    seekTo,
  } = usePlayer();
  const { t } = useOptionalLanguage();

  const containerRef = useRef<HTMLDivElement>(null);
  const idleTimerRef = useRef<number | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [controlsAwake, setControlsAwake] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const attachDeck0 = useCallback(
    (el: HTMLElement | null) => {
      attachDeckHost(0, el);
    },
    [attachDeckHost],
  );

  const attachDeck1 = useCallback(
    (el: HTMLElement | null) => {
      attachDeckHost(1, el);
    },
    [attachDeckHost],
  );

  useEffect(() => {
    const handleFsChange = () => {
      const activeFsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(activeFsEl && activeFsEl === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, []);

  const bumpControlsVisibility = useCallback(() => {
    setControlsAwake(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      idleTimerRef.current = null;
      setControlsAwake(false);
    }, 2200);
  }, []);

  const handleToggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement === container) {
        await document.exitFullscreen?.();
      } else if (typeof container.requestFullscreen === 'function') {
        await container.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen permission rejections in embedded contexts.
    }
  };

  const maxSeek = durationSec > 0 ? durationSec : Math.max(100, Math.ceil(currentTimeSec));
  const clampedSeek = Math.min(currentTimeSec, maxSeek);
  const progressPct = maxSeek > 0 ? Math.min(100, Math.max(0, (clampedSeek / maxSeek) * 100)) : 0;
  const hideVideoFrame = !isPlaying || isBuffering;
  const overlayVisible = Boolean(currentTrack && (!isPlaying || isHovered || controlsAwake));

  return (
    <div
      ref={containerRef}
      data-testid="youtube-player-frame-container"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      onPointerEnter={() => {
        setIsHovered(true);
        bumpControlsVisibility();
      }}
      onPointerMove={bumpControlsVisibility}
      onPointerLeave={() => {
        setIsHovered(false);
      }}
      className={`group relative overflow-hidden rounded-2xl bg-[var(--arc-media-backdrop)] min-w-[200px] min-h-[200px] fullscreen:rounded-none fullscreen:w-screen fullscreen:h-screen fullscreen:bg-black ${className}`}
    >
      {currentTrack && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentTrack.thumbnailUrl}
            alt=""
            width={320}
            height={180}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 opacity-45"
          />
          <div className="pointer-events-none absolute inset-0 bg-black/45" aria-hidden="true" />
        </>
      )}

      <div
        ref={attachDeck0}
        data-testid="youtube-deck-0"
        aria-hidden={activeDeck !== 0 ? true : undefined}
        className={`arc-yt-deck pointer-events-none absolute inset-0 overflow-hidden h-full w-full min-w-[200px] min-h-[200px] transition-opacity duration-700 ${
          activeDeck === 0 ? 'z-10 opacity-100' : 'z-[5] opacity-0'
        }`}
      />
      <div
        ref={attachDeck1}
        data-testid="youtube-deck-1"
        aria-hidden={activeDeck !== 1 ? true : undefined}
        className={`arc-yt-deck pointer-events-none absolute inset-0 overflow-hidden h-full w-full min-w-[200px] min-h-[200px] transition-opacity duration-700 ${
          activeDeck === 1 ? 'z-10 opacity-100' : 'z-[5] opacity-0'
        }`}
      />

      {currentTrack && (
        <div
          data-testid="video-paused-cover-shield"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[15] bg-[var(--arc-media-backdrop)] ${
            hideVideoFrame ? 'opacity-100 transition-none' : 'opacity-0 transition-opacity duration-300'
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentTrack.thumbnailUrl}
            alt=""
            width={320}
            height={180}
            draggable={false}
            className="h-full w-full object-cover scale-[1.34]"
          />
          <div className="absolute inset-0 bg-black/35" />
        </div>
      )}

      {!currentTrack && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 text-center text-xs text-white/80">
          {t.player.selectTrackPrompt}
        </div>
      )}

      {currentTrack && (
        <div
          data-testid="video-custom-overlay"
          className={`absolute inset-0 z-20 transition-opacity duration-200 ${
            overlayVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Backdrop toggle hit surface: keeps YouTube internal hover title, speaker, share & More Videos unreachable */}
          <div
            aria-hidden="true"
            onClick={() => {
              bumpControlsVisibility();
              togglePlayPause();
            }}
            className="absolute inset-0 cursor-pointer bg-gradient-to-t from-black/80 via-black/15 to-transparent"
          />

          <button
            type="button"
            onClick={() => {
              bumpControlsVisibility();
              togglePlayPause();
            }}
            aria-label={isPlaying ? t.player.videoPause : t.player.videoPlay}
            className={`absolute inset-0 m-auto z-10 flex items-center justify-center rounded-full bg-black/65 text-white border border-white/25 transition-transform hover:scale-105 hover:bg-black/80 active:scale-95 ${
              isFullscreen ? 'h-14 w-14' : 'h-11 w-11'
            }`}
          >
            {isPlaying ? (
              <Pause className={isFullscreen ? 'h-6 w-6 fill-current' : 'h-5 w-5 fill-current'} aria-hidden="true" />
            ) : (
              <Play className={`${isFullscreen ? 'h-6 w-6' : 'h-5 w-5'} fill-current translate-x-0.5`} aria-hidden="true" />
            )}
          </button>

          <div
            onClick={(event) => event.stopPropagation()}
            className={`absolute inset-x-0 bottom-0 z-20 flex items-center gap-2.5 ${
              isFullscreen ? 'px-5 pb-4 pt-2' : 'px-3 pb-2.5 pt-1.5'
            }`}
          >
            <span className="shrink-0 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-white/95">
              {formatPlayerClock(clampedSeek)} / {durationSec > 0 ? formatPlayerClock(durationSec) : '--:--'}
            </span>

            <div className="relative flex flex-1 items-center h-5 group/seek">
              <div className="h-1 group-hover/seek:h-1.5 w-full rounded-full bg-white/30 overflow-hidden transition-[height] duration-150">
                <div
                  data-testid="video-progress-fill"
                  className="h-full rounded-full"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: 'var(--md-sys-color-primary)',
                  }}
                />
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full transition-transform scale-90 group-hover/seek:scale-110"
                style={{
                  left: `${progressPct}%`,
                  backgroundColor: 'var(--md-sys-color-primary)',
                }}
              />
              <input
                type="range"
                min={0}
                max={maxSeek}
                value={clampedSeek}
                onChange={(event) => {
                  bumpControlsVisibility();
                  seekTo(Number(event.target.value));
                }}
                aria-label={t.player.videoSeekLabel}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? t.player.exitFullscreen : t.player.enterFullscreen}
              className={`${fullscreenButtonClassName} h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/90 hover:bg-white/15 hover:text-white transition-colors`}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
