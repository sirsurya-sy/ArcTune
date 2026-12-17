'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  Compass,
  Heart,
  Minimize2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Track } from '@/types/music';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useOptionalTheme } from '@/context/ThemeContext';
import { WavyProgressSlider } from '@/components/player/WavyProgressSlider';
import { SleepTimerControl } from '@/components/player/SleepTimerControl';
import { formatPlayerClock } from '@/lib/youtube/parsers';
import {
  animateScrollLyricToCenter,
  buildDisplayLyricLines,
  buildTrackCredits,
  findActiveLyricIndex,
  findActiveWordIndex,
  type LyricsPayload,
} from '@/lib/music/lyrics';
import {
  extractClientArtworkAmbient,
  fetchTrackAmbient,
  getCachedTrackAmbient,
  type AmbientTriad,
} from '@/lib/theme/cardPaletteCache';
import { deriveAmbientTriadFromSeed } from '@/lib/theme/extractImageSeed';
import { DEFAULT_SEED_COLOR } from '@/lib/theme/m3Theme';
import { prefersReducedMotion } from '@/lib/motion/glisseSpring';

interface FullscreenLyricsModalProps {
  open: boolean;
  onClose: () => void;
  track: Track;
  lyrics: LyricsPayload | null;
  loading: boolean;
}

/** Full-viewport theme-adaptive Lyrics & Immersive Player view synced in real time to active audio playback. */
export function FullscreenLyricsModal({
  open,
  onClose,
  track,
  lyrics,
  loading,
}: FullscreenLyricsModalProps) {
  const {
    isPlaying,
    currentTimeSec,
    getLivePlaybackTimeSec,
    durationSec,
    volume,
    isMuted,
    shuffle,
    repeat,
    togglePlayPause,
    next,
    prev,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();
  const library = useOptionalLibrary();
  const theme = useOptionalTheme();
  const { t } = useOptionalLanguage();

  const [rafTime, setRafTime] = useState<{ trackId: string; timeSec: number } | null>(null);
  const [scrollOverride, setScrollOverride] = useState<{ trackId: string; away: boolean } | null>(
    null,
  );
  const [fetchedAmbient, setFetchedAmbient] = useState<{
    trackId: string;
    colors: AmbientTriad;
  } | null>(null);

  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const manualPauseUntilRef = useRef(0);

  const syncMode = lyrics?.syncMode ?? (lyrics?.synced ? 'line' : 'plain');
  const lines = useMemo(
    () => (Array.isArray(lyrics?.lines) ? lyrics.lines : []),
    [lyrics],
  );
  const displayLines = useMemo(
    () => (syncMode !== 'plain' ? buildDisplayLyricLines(lines, durationSec) : []),
    [lines, syncMode, durationSec],
  );
  const plainLines = useMemo(
    () => (Array.isArray(lyrics?.plainLines) ? lyrics.plainLines : []),
    [lyrics],
  );

  // Sync live clock smoothly on every animation frame while open & playing, anchored strictly to actual player time.
  useEffect(() => {
    if (!open || !isPlaying || syncMode === 'plain') return;

    let rafId = 0;
    const tick = () => {
      const realPos = getLivePlaybackTimeSec();
      setRafTime({ trackId: track.id, timeSec: realPos });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, isPlaying, syncMode, track?.id, getLivePlaybackTimeSec]);

  // Support Escape key cleanly to exit fullscreen lyrics.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const effectiveTimeSec =
    isPlaying &&
    syncMode !== 'plain' &&
    rafTime &&
    rafTime.trackId === track.id &&
    Math.abs(rafTime.timeSec - currentTimeSec) < 0.75
      ? rafTime.timeSec
      : currentTimeSec;
  const userScrolledAway = scrollOverride?.trackId === track.id && scrollOverride.away;
  const activeLineIdx = useMemo(() => {
    if (syncMode === 'plain' || displayLines.length === 0) return -1;
    return findActiveLyricIndex(displayLines, effectiveTimeSec);
  }, [syncMode, displayLines, effectiveTimeSec]);

  // Smoothly glide active LRC line into vertical center inside lyrics scroll viewport whenever vocal or instrumental line advances.
  useEffect(() => {
    if (!open || activeLineIdx < 0 || syncMode === 'plain') return;
    if (Date.now() < manualPauseUntilRef.current) return;

    const container = lyricsScrollRef.current;
    const activeEl = lineRefs.current[activeLineIdx];
    if (!container || !activeEl) return;

    return animateScrollLyricToCenter(container, activeEl, prefersReducedMotion(), 580);
  }, [open, activeLineIdx, syncMode, track.id]);

  // Resolve 3-color dynamic ambient palette from the playing cover artwork cleanly without static fallback flicker.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetchTrackAmbient(track.id).then(async (colors) => {
      if (cancelled) return;
      if (colors) {
        setFetchedAmbient({ trackId: track.id, colors });
        return;
      }
      const clientColors = await extractClientArtworkAmbient(track.id, track.thumbnailUrl);
      if (!cancelled && clientColors) {
        setFetchedAmbient({ trackId: track.id, colors: clientColors });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, track.id, track.thumbnailUrl]);

  // Reset manual scroll lock timer on track change without triggering synchronous state cascades.
  useEffect(() => {
    manualPauseUntilRef.current = 0;
  }, [track.id]);

  if (!open || typeof document === 'undefined') return null;

  const fallbackSeed = theme?.effectiveSeedColor ?? DEFAULT_SEED_COLOR;
  const cachedAmbient = getCachedTrackAmbient(track.id);
  const ambientColors: AmbientTriad =
    (fetchedAmbient?.trackId === track.id ? fetchedAmbient.colors : null) ??
    cachedAmbient ??
    deriveAmbientTriadFromSeed(fallbackSeed);

  const credits = buildTrackCredits(track.title, track.channelTitle);
  const maxSeek = durationSec > 0 ? durationSec : Math.max(100, Math.ceil(effectiveTimeSec));
  const clampedSeek = Math.min(effectiveTimeSec, maxSeek);
  const wavyProgress = theme?.settings.wavyProgressEnabled ?? true;
  const volumePercent = isMuted ? 0 : Math.min(100, Math.max(0, volume));
  const liked = library?.isLiked(track.id) ?? false;

  const markManualScroll = () => {
    if (syncMode === 'plain' || displayLines.length === 0) return;
    manualPauseUntilRef.current = Date.now() + 4500;
    setScrollOverride({ trackId: track.id, away: true });
  };

  const handleRecenter = () => {
    manualPauseUntilRef.current = 0;
    setScrollOverride(null);
    const container = lyricsScrollRef.current;
    const activeEl = activeLineIdx >= 0 ? lineRefs.current[activeLineIdx] : null;
    if (container && activeEl) {
      animateScrollLyricToCenter(container, activeEl, prefersReducedMotion(), 520);
    }
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.queue.lyricsFullscreenAria}
      data-testid="fullscreen-lyrics-view"
      className="arc-fullscreen-ambient-stage fixed inset-0 z-[120] flex h-dvh w-screen flex-col overflow-hidden"
      style={
        {
          backgroundColor: 'var(--arc-lyrics-fullscreen-bg)',
          color: 'var(--arc-lyrics-ink)',
          '--arc-ambient-c1': ambientColors[0],
          '--arc-ambient-c2': ambientColors[1],
          '--arc-ambient-c3': ambientColors[2],
        } as CSSProperties
      }
    >
      {/* Dynamic soft blurred organic color diffusion from active album artwork */}
      <div
        aria-hidden="true"
        data-testid="fullscreen-ambient-backdrop"
        data-ambient-palette={ambientColors.join(',')}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div className="arc-ambient-diffusion-canvas">
          <div className="arc-ambient-orb arc-ambient-orb-1" />
          <div className="arc-ambient-orb arc-ambient-orb-2" />
          <div className="arc-ambient-orb arc-ambient-orb-3" />
          <div className="arc-ambient-orb arc-ambient-orb-4" />
        </div>
        <div className="arc-ambient-scrim absolute inset-0" />
      </div>

      {/* Main Split Stage (headerless layout with collapse button aligned to cover top) */}
      <div className="relative z-10 min-h-0 flex-1 flex items-center justify-center w-full px-4 sm:px-8 py-6 sm:py-8 overflow-hidden">
        <div className="relative w-full max-w-6xl h-full lg:h-auto max-h-full grid grid-cols-1 grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[minmax(280px,380px)_1fr] gap-4 lg:gap-10 items-start">
          <button
            type="button"
            data-testid="fullscreen-lyrics-close"
            onClick={onClose}
            aria-label={t.queue.lyricsCollapse}
            title={t.queue.lyricsCollapse}
            className="m3-spring absolute top-0 right-0 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--arc-lyrics-border)]/70 bg-[var(--arc-card)]/65 backdrop-blur-md text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]/85"
          >
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Left Player Console */}
          <section className="flex flex-col items-center lg:items-stretch justify-start gap-4 lg:gap-5 shrink-0">
          <div className="flex flex-row lg:flex-col items-center lg:items-stretch gap-4 w-full max-w-md lg:max-w-none pr-12 lg:pr-0">
            <div className="relative h-24 w-24 sm:h-32 sm:w-32 lg:h-auto lg:w-full lg:aspect-square shrink-0 overflow-hidden rounded-[22px] lg:rounded-[26px] border border-[var(--arc-lyrics-border)]/35 shadow-none bg-[var(--arc-card)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={track.thumbnailUrl}
                alt={track.title}
                width={480}
                height={480}
                draggable={false}
                className="h-full w-full object-cover scale-[1.35]"
              />
            </div>

            <div className="flex flex-1 min-w-0 items-start justify-between gap-2 pt-1">
              <div className="min-w-0 flex-1 space-y-0.5">
                <h1 className="line-clamp-2 text-base sm:text-xl font-bold leading-snug">
                  {credits.songName || track.title}
                </h1>
                <p className="truncate text-xs sm:text-sm font-medium text-[var(--arc-lyrics-ink-muted)]">
                  {credits.mainArtist}
                </p>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {library && (
                  <button
                    type="button"
                    onClick={() => library.toggleLike(track)}
                    aria-label={liked ? t.track.unlike(track.title) : t.track.like(track.title)}
                    aria-pressed={liked}
                    className={`m3-spring inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                      liked
                        ? 'text-[var(--md-sys-color-primary)]'
                        : 'text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
                  </button>
                )}
                {library && (
                  <button
                    type="button"
                    onClick={() => library.openAddToPlaylistModal(track)}
                    aria-label={t.track.saveToPlaylist(track.title)}
                    className="m3-spring inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Seek Bar + Timestamps */}
          <div className="w-full max-w-md lg:max-w-none space-y-1.5">
            <WavyProgressSlider
              min={0}
              max={maxSeek}
              value={clampedSeek}
              isPlaying={isPlaying}
              wavy={wavyProgress}
              ariaLabel={t.player.seekLabel}
              onChange={(nextVal) => {
                manualPauseUntilRef.current = 0;
                setScrollOverride(null);
                seekTo(nextVal);
                setRafTime({ trackId: track.id, timeSec: nextVal });
              }}
            />
            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--arc-lyrics-ink-muted)]">
              <span>{formatPlayerClock(clampedSeek)}</span>
              <span>{formatPlayerClock(durationSec)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div
            data-testid="fullscreen-transport-row"
            className="mx-auto flex items-center justify-center gap-3 sm:gap-4 w-full max-w-[288px]"
          >
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={t.player.shuffleLabel}
              aria-pressed={shuffle}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                shuffle
                  ? 'text-[var(--arc-accent-text)] bg-[var(--md-sys-color-primary-container)]'
                  : 'text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)]'
              }`}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={prev}
              aria-label={t.player.prevTrack}
              className="m3-spring inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--arc-lyrics-ink)] hover:bg-[var(--arc-surface-secondary)]/60"
            >
              <SkipBack className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? t.player.pause : t.player.play}
              aria-pressed={isPlaying}
              data-playing={isPlaying ? 'true' : 'false'}
              className="m3-play-morph flex h-14 w-14 items-center justify-center active:scale-[0.96]"
              style={{
                backgroundColor: 'var(--md-sys-color-primary)',
                color: 'var(--md-sys-color-on-primary)',
              }}
            >
              {isPlaying ? (
                <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-6 w-6 fill-current translate-x-0.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={next}
              aria-label={t.player.nextTrack}
              className="m3-spring inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--arc-lyrics-ink)] hover:bg-[var(--arc-surface-secondary)]/60"
            >
              <SkipForward className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={t.player.repeatLabel(repeat)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                repeat !== 'off'
                  ? 'text-[var(--arc-accent-text)] bg-[var(--md-sys-color-primary-container)]'
                  : 'text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)]'
              }`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Repeat className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Volume & Sleep Timer Row */}
          <div
            data-testid="fullscreen-volume-timer-row"
            className="mx-auto flex items-center justify-center gap-3 w-full max-w-[288px] pt-1"
          >
            <div className="hidden sm:flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted || volume === 0 ? t.player.unmuteLabel : t.player.muteLabel}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--arc-lyrics-ink-muted)] hover:text-[var(--arc-lyrics-ink)]"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <div className="relative flex-1 flex items-center h-6">
                <div className="h-1 w-full rounded-full bg-[var(--arc-lyrics-border)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${volumePercent}%`,
                      backgroundColor: 'var(--md-sys-color-primary)',
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volumePercent}
                  aria-label={t.player.volumeLabel}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="absolute inset-0 w-full cursor-pointer opacity-0"
                />
              </div>
            </div>

            <SleepTimerControl variant="fullscreen" />
          </div>
        </section>

        {/* Right Immersive Scrolling Lyrics Viewport */}
        <section className="relative min-h-0 h-full lg:h-[min(calc(100dvh-4rem),660px)] flex flex-col overflow-hidden">
          <div
            ref={lyricsScrollRef}
            onWheel={markManualScroll}
            onTouchMove={markManualScroll}
            data-testid="fullscreen-lyrics-scroll"
            className="relative min-h-0 flex-1 overflow-y-auto arc-scrollbar pl-2 pr-12 sm:pl-6 sm:pr-14 lg:pl-8 lg:pr-16 py-[22vh] space-y-4 sm:space-y-5"
          >
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <p className="text-base font-medium text-[var(--arc-lyrics-ink-muted)] animate-pulse">
                  {t.queue.lyricsLoading}
                </p>
              </div>
            ) : syncMode !== 'plain' && displayLines.length > 0 ? (
              displayLines.map((line, idx) => {
                const isActive = idx === activeLineIdx;
                const isPast = idx < activeLineIdx;
                const distance = activeLineIdx >= 0 ? Math.abs(idx - activeLineIdx) : 1;
                const activeWordIdx =
                  isActive && syncMode === 'word' && Array.isArray(line.words)
                    ? findActiveWordIndex(line.words, effectiveTimeSec)
                    : -1;

                const inactiveScale = distance <= 1 ? 'scale-[0.87]' : 'scale-[0.83]';
                const inactiveOpacity = isPast
                  ? distance <= 1
                    ? 'opacity-48 hover:opacity-80'
                    : 'opacity-34 hover:opacity-75'
                  : distance <= 1
                    ? 'opacity-68 hover:opacity-92'
                    : 'opacity-50 hover:opacity-85';
                const inactiveBlur = distance >= 2 ? 'blur-[0.45px] hover:blur-none' : 'blur-0';

                return (
                  <button
                    key={`${line.timeSec}-${line.isInstrumental ? 'inst' : 'voc'}-${idx}`}
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    type="button"
                    data-active-lyric={isActive ? 'true' : 'false'}
                    data-instrumental={line.isInstrumental ? 'true' : 'false'}
                    onClick={() => {
                      manualPauseUntilRef.current = 0;
                      setScrollOverride(null);
                      seekTo(line.timeSec);
                      setRafTime({ trackId: track.id, timeSec: line.timeSec });
                    }}
                    className={`arc-lyric-line block w-full text-left rounded-2xl px-3 py-1.5 text-[22px] sm:text-[26px] lg:text-[31px] font-bold leading-snug origin-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] ${
                      isActive
                        ? 'opacity-100 scale-100 blur-0'
                        : `${inactiveOpacity} ${inactiveScale} ${inactiveBlur}`
                    }`}
                    style={{
                      color: 'var(--arc-lyrics-ink)',
                      backgroundColor: 'transparent',
                    }}
                  >
                    {line.isInstrumental ? (
                      <span
                        aria-label="Instrumental"
                        className={`inline-flex items-center gap-2 tracking-wide ${
                          isActive ? 'arc-instrumental-note-active' : 'opacity-85'
                        }`}
                      >
                        <span aria-hidden="true">♪</span>
                      </span>
                    ) : isActive && syncMode === 'word' && Array.isArray(line.words) ? (
                      <span>
                        {line.words.map((word, wIdx) => {
                          const spokenOrActive = wIdx <= activeWordIdx;
                          return (
                            <Fragment key={`${word.timeSec}-${wIdx}`}>
                              <span
                                data-word-active={wIdx === activeWordIdx ? 'true' : 'false'}
                                className="transition-[color,opacity] duration-200 ease-out"
                                style={{
                                  color: spokenOrActive
                                    ? 'var(--arc-lyrics-ink)'
                                    : 'var(--arc-lyrics-ink-muted)',
                                  opacity: spokenOrActive ? 1 : 0.65,
                                }}
                              >
                                {word.text}
                              </span>
                              {wIdx < line.words!.length - 1 ? ' ' : null}
                            </Fragment>
                          );
                        })}
                      </span>
                    ) : (
                      line.text
                    )}
                  </button>
                );
              })
            ) : plainLines.length > 0 ? (
              <div className="space-y-4 py-4">
                {plainLines.map((line, idx) => (
                  <p
                    key={idx}
                    className="text-lg sm:text-2xl font-semibold leading-relaxed"
                    style={{ color: 'var(--arc-lyrics-ink)', opacity: 0.9 }}
                  >
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-center text-base font-medium text-[var(--arc-lyrics-ink-muted)]">
                  {t.queue.lyricsUnavailable}
                </p>
              </div>
            )}
          </div>

          {userScrolledAway && syncMode !== 'plain' && displayLines.length > 0 && (
            <button
              type="button"
              onClick={handleRecenter}
              className="m3-spring absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
              style={{
                backgroundColor: 'var(--md-sys-color-primary)',
                color: 'var(--md-sys-color-on-primary)',
              }}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.queue.lyricsSyncToCurrent}</span>
            </button>
          )}
        </section>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
