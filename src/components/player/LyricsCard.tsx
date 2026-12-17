'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Music2 } from 'lucide-react';
import type { Track } from '@/types/music';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { FullscreenLyricsModal } from '@/components/player/FullscreenLyricsModal';
import {
  animateScrollLyricToCenter,
  buildDisplayLyricLines,
  buildTrackCredits,
  findActiveLyricIndex,
  findActiveWordIndex,
  type LyricsPayload,
} from '@/lib/music/lyrics';
import { buildApiUrl } from '@/lib/api/config';
import { prefersReducedMotion } from '@/lib/motion/glisseSpring';

interface LyricsCardProps {
  track: Track;
  currentTimeSec: number;
  onSeekTo?: (seconds: number) => void;
}

const lyricsClientCache = new Map<string, LyricsPayload>();

/** Unified theme-matched, fixed-height Lyrics Preview card + Fullscreen Lyrics launcher + Credits card. */
export function LyricsCard({ track, currentTimeSec, onSeekTo }: LyricsCardProps) {
  const player = useOptionalPlayer();
  const isPlaying = player?.isPlaying ?? false;
  const library = useOptionalLibrary();
  const { t } = useOptionalLanguage();

  const [fetchedLyrics, setFetchedLyrics] = useState<{
    key: string;
    data: LyricsPayload;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showAllCredits, setShowAllCredits] = useState(false);
  const [rafPreviewTime, setRafPreviewTime] = useState<{ trackId: string; timeSec: number } | null>(
    null,
  );

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const previewLineRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const lyricsCacheKey = `${track.id}::${track.title}`;
  const cachedLyrics = lyricsClientCache.get(lyricsCacheKey);
  const lyrics =
    cachedLyrics ?? (fetchedLyrics?.key === lyricsCacheKey ? fetchedLyrics.data : null);
  const loading = !cachedLyrics && fetchedLyrics?.key !== lyricsCacheKey;

  useEffect(() => {
    if (lyricsClientCache.has(lyricsCacheKey)) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const params = new URLSearchParams({
      title: track.title,
      channel: track.channelTitle,
      duration: String(Math.round(track.durationSec || 0)),
    });

    fetch(buildApiUrl(`/api/music/lyrics?${params.toString()}`), { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: LyricsPayload } | null) => {
        if (cancelled) return;
        const lines = Array.isArray(json?.data?.lines) ? json.data.lines : [];
        const plainLines = Array.isArray(json?.data?.plainLines) ? json.data.plainLines : [];
        const synced = Boolean(json?.data?.synced && lines.length > 0);
        const resolved: LyricsPayload =
          json?.ok && json.data
            ? {
                trackTitle:
                  typeof json.data.trackTitle === 'string' ? json.data.trackTitle : track.title,
                artist:
                  typeof json.data.artist === 'string'
                    ? json.data.artist
                    : track.channelTitle,
                synced,
                syncMode:
                  json.data.syncMode ??
                  (lines.some((l) => Array.isArray(l.words) && l.words.length > 0)
                    ? 'word'
                    : synced
                      ? 'line'
                      : 'plain'),
                lines,
                plainLines,
                source: json.data.source === 'lrclib' ? 'lrclib' : 'none',
              }
            : {
                trackTitle: track.title,
                artist: track.channelTitle,
                synced: false,
                syncMode: 'plain',
                lines: [],
                plainLines: [],
                source: 'none',
              };
        lyricsClientCache.set(lyricsCacheKey, resolved);
        setFetchedLyrics({ key: lyricsCacheKey, data: resolved });
      })
      .catch(() => {
        if (cancelled) return;
        setFetchedLyrics({
          key: lyricsCacheKey,
          data: {
            trackTitle: track.title,
            artist: track.channelTitle,
            synced: false,
            syncMode: 'plain',
            lines: [],
            plainLines: [],
            source: 'none',
          },
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [lyricsCacheKey, track.title, track.channelTitle, track.durationSec]);

  const syncedLines = useMemo(
    () => (Array.isArray(lyrics?.lines) ? lyrics.lines : []),
    [lyrics],
  );
  const trackDurationSec = player?.durationSec || track.durationSec || 0;
  const displaySyncedLines = useMemo(
    () => (syncedLines.length > 0 ? buildDisplayLyricLines(syncedLines, trackDurationSec) : []),
    [syncedLines, trackDurationSec],
  );
  const plainLines = useMemo(
    () => (Array.isArray(lyrics?.plainLines) ? lyrics.plainLines : []),
    [lyrics],
  );
  const isSynced = Boolean(lyrics?.synced && displaySyncedLines.length > 0);

  // Maintain responsive preview clock synced to live player audio when playing & not expanded.
  useEffect(() => {
    if (expanded || !isPlaying || !isSynced) return;

    let rafId = 0;
    const tick = () => {
      if (player) {
        setRafPreviewTime({ trackId: track.id, timeSec: player.getLivePlaybackTimeSec() });
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [expanded, isPlaying, isSynced, track.id, player]);

  const activeTime =
    !expanded &&
    isPlaying &&
    isSynced &&
    rafPreviewTime &&
    rafPreviewTime.trackId === track.id &&
    Math.abs(rafPreviewTime.timeSec - currentTimeSec) < 0.75
      ? rafPreviewTime.timeSec
      : currentTimeSec;
  const syncMode = lyrics?.syncMode ?? (isSynced ? 'line' : 'plain');
  const activeLineIdx = useMemo(() => {
    if (!isSynced) return -1;
    return findActiveLyricIndex(displaySyncedLines, activeTime);
  }, [isSynced, displaySyncedLines, activeTime]);

  // Reset preview scroll top immediately when switching tracks so prior scroll position never carries over.
  useEffect(() => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
  }, [track.id]);

  // Smoothly glide the active LRC line into vertical center inside the preview viewport.
  useEffect(() => {
    if (!isSynced || activeLineIdx < 0) return;
    const container = previewScrollRef.current;
    const activeEl = previewLineRefs.current[activeLineIdx];
    if (!container || !activeEl) return;
    return animateScrollLyricToCenter(container, activeEl, prefersReducedMotion(), 520);
  }, [isSynced, activeLineIdx, track.id]);

  const credits = useMemo(
    () => buildTrackCredits(track.title, track.channelTitle),
    [track.title, track.channelTitle],
  );
  const visibleCredits = showAllCredits ? credits.entries : credits.entries.slice(0, 1);

  return (
    <div className="contents" data-testid="now-playing-extras">
      {/* Expanded-flex, content-invariant Lyrics Preview Card with smooth LRC scrolling */}
      <section
        aria-label={t.queue.lyricsPreviewTitle}
        data-testid="lyrics-preview-card"
        className="relative flex flex-1 min-h-[168px] flex-col overflow-hidden rounded-2xl border p-3.5 [box-shadow:var(--arc-shadow-card)] transition-[background-color,border-color,color] duration-300"
        style={{
          backgroundColor: 'var(--arc-lyrics-bg)',
          borderColor: 'var(--arc-lyrics-border)',
          color: 'var(--arc-lyrics-ink)',
        }}
      >
        <div className="mb-1.5 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Music2
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: 'var(--arc-accent-text)' }}
              aria-hidden="true"
            />
            <h3 className="text-xs font-bold tracking-wide truncate">
              {t.queue.lyricsPreviewTitle}
            </h3>
          </div>

          <button
            type="button"
            data-testid="expand-lyrics-button"
            onClick={() => setExpanded(true)}
            aria-label={t.queue.lyricsExpand}
            title={t.queue.lyricsExpand}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--arc-lyrics-border)] bg-[var(--arc-card)]/80 text-[var(--arc-lyrics-ink)] hover:bg-[var(--arc-surface-secondary)] transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          ref={previewScrollRef}
          data-testid="lyrics-preview-body"
          className="relative min-h-0 flex-1 overflow-y-auto arc-scrollbar pr-1 py-4 space-y-2.5"
          style={
            isSynced && activeLineIdx > 0
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
                }
              : undefined
          }
        >
          {loading ? (
            <div className="flex h-full items-center">
              <p
                className="text-xs font-medium animate-pulse"
                style={{ color: 'var(--arc-lyrics-ink-muted)' }}
              >
                {t.queue.lyricsLoading}
              </p>
            </div>
          ) : isSynced ? (
            displaySyncedLines.map((line, idx) => {
              const isCurrent = idx === activeLineIdx;
              const isPast = idx < activeLineIdx;
              const activeWordIdx =
                isCurrent && syncMode === 'word' && Array.isArray(line.words)
                  ? findActiveWordIndex(line.words, activeTime)
                  : -1;
              return (
                <button
                  key={`${line.timeSec}-${line.isInstrumental ? 'inst' : 'voc'}-${idx}`}
                  ref={(el) => {
                    previewLineRefs.current[idx] = el;
                  }}
                  type="button"
                  data-preview-active-lyric={isCurrent ? 'true' : 'false'}
                  data-instrumental={line.isInstrumental ? 'true' : 'false'}
                  onClick={() => onSeekTo?.(line.timeSec)}
                  className={`arc-lyric-line block w-full text-left text-[13.5px] leading-snug px-0.5 py-0.5 origin-left ${
                    isCurrent
                      ? 'font-bold opacity-100 scale-[1.03]'
                      : isPast
                        ? 'font-medium opacity-35 hover:opacity-75 scale-100'
                        : 'font-medium opacity-55 hover:opacity-85 scale-100'
                  }`}
                  style={{
                    color: 'var(--arc-lyrics-ink)',
                    backgroundColor: 'transparent',
                  }}
                >
                  {line.isInstrumental ? (
                    <span
                      aria-label="Instrumental"
                      className={isCurrent ? 'arc-instrumental-note-active inline-block' : 'inline-block opacity-80'}
                    >
                      ♪
                    </span>
                  ) : isCurrent && syncMode === 'word' && Array.isArray(line.words) ? (
                    <span>
                      {line.words.map((word, wIdx) => {
                        const spokenOrActive = wIdx <= activeWordIdx;
                        return (
                          <Fragment key={`${word.timeSec}-${wIdx}`}>
                            <span
                              className="transition-opacity duration-150"
                              style={{ opacity: spokenOrActive ? 1 : 0.48 }}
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
            plainLines.map((line, idx) => (
              <p
                key={`${idx}-${line.slice(0, 12)}`}
                className="text-[13px] font-medium leading-snug opacity-85"
                style={{ color: 'var(--arc-lyrics-ink)' }}
              >
                {line}
              </p>
            ))
          ) : (
            <div className="flex h-full items-center">
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--arc-lyrics-ink-muted)' }}
              >
                {t.queue.lyricsUnavailable}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Credits Card with Follow Artist */}
      <section
        aria-label={t.queue.creditsTitle}
        data-testid="credits-card"
        className="shrink-0 rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]/55 p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold tracking-wide text-[var(--md-sys-color-on-surface)]">
            {t.queue.creditsTitle}
          </h3>
          {credits.entries.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllCredits((prev) => !prev)}
              className="text-[11px] font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              {showAllCredits ? t.queue.showLess : t.queue.showAll}
            </button>
          )}
        </div>

        <ul className="space-y-2">
          {visibleCredits.map((credit) => {
            const isFollowed = library?.isFollowingArtist(credit.name) ?? false;
            return (
              <li
                key={`${credit.name}-${credit.roles}`}
                className="flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                    {credit.name}
                  </p>
                  <p className="truncate text-[11px] text-[var(--arc-text-secondary)]">
                    {credit.roles}
                  </p>
                </div>
                {credit.followable && library && (
                  <button
                    type="button"
                    data-testid="credit-follow-button"
                    aria-pressed={isFollowed}
                    onClick={() => library.toggleFollowArtist(credit.name)}
                    className={`m3-spring shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                      isFollowed
                        ? 'border-[var(--arc-accent-border)] bg-[var(--md-sys-color-primary-container)] text-[var(--arc-accent-text)]'
                        : 'border-[var(--arc-border-strong)] bg-transparent text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]'
                    }`}
                  >
                    {isFollowed ? t.artists.following : t.artists.follow}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <FullscreenLyricsModal
        open={expanded}
        onClose={() => setExpanded(false)}
        track={track}
        lyrics={lyrics}
        loading={loading}
      />
    </div>
  );
}
