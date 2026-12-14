'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Music2, X } from 'lucide-react';
import type { Track } from '@/types/music';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import {
  deriveCardColorsFromSeed,
  fetchTrackSeed,
  getCachedTrackSeed,
} from '@/lib/theme/cardPaletteCache';
import {
  buildTrackCredits,
  findActiveLyricIndex,
  type LyricsPayload,
} from '@/lib/music/lyrics';

interface LyricsCardProps {
  track: Track;
  currentTimeSec: number;
  onSeekTo?: (seconds: number) => void;
}

const lyricsClientCache = new Map<string, LyricsPayload>();

/** Cover-tinted Lyrics preview + expandable synced lyrics modal + Credits card with artist Follow toggle. */
export function LyricsCard({ track, currentTimeSec, onSeekTo }: LyricsCardProps) {
  const { effectiveSeedColor } = useTheme();
  const library = useOptionalLibrary();
  const { t } = useOptionalLanguage();

  const [fetchedLyrics, setFetchedLyrics] = useState<{
    key: string;
    data: LyricsPayload;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showAllCredits, setShowAllCredits] = useState(false);
  const [fetchedSeed, setFetchedSeed] = useState<{
    trackId: string;
    hex: string | null;
  }>(() => ({
    trackId: track.id,
    hex: getCachedTrackSeed(track.id),
  }));
  const activeModalLineRef = useRef<HTMLButtonElement | null>(null);

  const syncSeed = getCachedTrackSeed(track.id);
  const coverSeed =
    fetchedSeed.trackId === track.id ? fetchedSeed.hex ?? syncSeed : syncSeed;

  useEffect(() => {
    if (getCachedTrackSeed(track.id)) return;
    let cancelled = false;
    void fetchTrackSeed(track.id).then((resolved) => {
      if (!cancelled && resolved) {
        setFetchedSeed({ trackId: track.id, hex: resolved });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [track.id]);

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

    fetch(`/api/music/lyrics?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: LyricsPayload } | null) => {
        if (cancelled) return;
        const resolved: LyricsPayload =
          json?.ok && json.data
            ? {
                trackTitle:
                  typeof json.data.trackTitle === 'string' ? json.data.trackTitle : track.title,
                artist:
                  typeof json.data.artist === 'string'
                    ? json.data.artist
                    : track.channelTitle,
                synced: Boolean(
                  json.data.synced && Array.isArray(json.data.lines) && json.data.lines.length > 0,
                ),
                lines: Array.isArray(json.data.lines) ? json.data.lines : [],
                plainLines: Array.isArray(json.data.plainLines) ? json.data.plainLines : [],
                source: json.data.source === 'lrclib' ? 'lrclib' : 'none',
              }
            : {
                trackTitle: track.title,
                artist: track.channelTitle,
                synced: false,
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

  const activeLineIdx = useMemo(() => {
    const lines = Array.isArray(lyrics?.lines) ? lyrics.lines : [];
    if (!lyrics?.synced || lines.length === 0) return -1;
    return findActiveLyricIndex(lines, currentTimeSec);
  }, [lyrics, currentTimeSec]);

  useEffect(() => {
    if (!expanded) return;
    activeModalLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [expanded, activeLineIdx]);

  const surface = useMemo(
    () => deriveCardColorsFromSeed(coverSeed ?? effectiveSeedColor),
    [coverSeed, effectiveSeedColor],
  );

  const credits = useMemo(
    () => buildTrackCredits(track.title, track.channelTitle),
    [track.title, track.channelTitle],
  );
  const visibleCredits = showAllCredits ? credits.entries : credits.entries.slice(0, 2);

  const previewLines = useMemo(() => {
    if (!lyrics || lyrics.source === 'none') return [];
    const lines = Array.isArray(lyrics.lines) ? lyrics.lines : [];
    const plainLines = Array.isArray(lyrics.plainLines) ? lyrics.plainLines : [];
    if (lyrics.synced && lines.length > 0) {
      const start = Math.max(0, activeLineIdx);
      return lines.slice(start, start + 3).map((line, offset) => ({
        key: `${line.timeSec}-${start + offset}`,
        text: line.text,
        timeSec: line.timeSec,
        isCurrent: offset === 0,
      }));
    }
    return plainLines.slice(0, 3).map((text, idx) => ({
      key: `${idx}-${text.slice(0, 12)}`,
      text,
      timeSec: undefined as number | undefined,
      isCurrent: idx === 0,
    }));
  }, [lyrics, activeLineIdx]);

  const hasExpandableLyrics = Boolean(
    lyrics &&
      lyrics.source !== 'none' &&
      ((Array.isArray(lyrics.lines) && lyrics.lines.length > 0) ||
        (Array.isArray(lyrics.plainLines) && lyrics.plainLines.length > 0)),
  );

  return (
    <div className="space-y-3" data-testid="now-playing-extras">
      {/* Cover-tinted Lyrics Preview Card */}
      <section
        aria-label={t.queue.lyricsPreviewTitle}
        data-testid="lyrics-preview-card"
        className="relative overflow-hidden rounded-2xl border p-3.5 text-white [box-shadow:var(--arc-shadow-card)] transition-colors duration-300"
        style={{
          backgroundColor: surface.bg,
          borderColor: surface.border,
          backgroundImage:
            'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.22) 100%)',
        }}
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Music2 className="h-3.5 w-3.5 shrink-0 text-white/80" aria-hidden="true" />
            <h3 className="text-xs font-bold tracking-wide text-white/95 truncate">
              {t.queue.lyricsPreviewTitle}
            </h3>
          </div>
          {hasExpandableLyrics && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label={t.queue.lyricsExpand}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-white/90 hover:bg-black/40 transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-xs font-medium text-white/75 animate-pulse">{t.queue.lyricsLoading}</p>
        ) : previewLines.length > 0 ? (
          <div className="space-y-1.5">
            {previewLines.map((line) => (
              <p
                key={line.key}
                onClick={line.timeSec !== undefined && onSeekTo ? () => onSeekTo(line.timeSec!) : undefined}
                className={`text-sm leading-snug transition-all duration-200 ${
                  line.timeSec !== undefined && onSeekTo ? 'cursor-pointer hover:text-white' : ''
                } ${
                  line.isCurrent
                    ? 'font-bold text-white'
                    : 'font-semibold text-white/58'
                }`}
              >
                {line.text}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-white/70">{t.queue.lyricsUnavailable}</p>
        )}
      </section>

      {/* Credits Card with Follow Artist */}
      <section
        aria-label={t.queue.creditsTitle}
        data-testid="credits-card"
        className="rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]/55 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold tracking-wide text-[var(--md-sys-color-on-surface)]">
            {t.queue.creditsTitle}
          </h3>
          {credits.entries.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAllCredits((prev) => !prev)}
              className="text-[11px] font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              {showAllCredits ? t.queue.showLess : t.queue.showAll}
            </button>
          )}
        </div>

        <ul className="space-y-2.5">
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

      {/* Full Synced Lyrics Overlay Modal */}
      {expanded && hasExpandableLyrics && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.queue.lyricsPreviewTitle}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          onClick={() => setExpanded(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[82vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] border text-white shadow-2xl"
            style={{
              backgroundColor: surface.bg,
              borderColor: surface.border,
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.32) 100%)',
            }}
          >
            <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{track.title}</p>
                <p className="truncate text-xs text-white/75">{credits.mainArtist}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label={t.queue.lyricsCollapse}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/45"
                >
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label={t.queue.closeQueueView}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/45"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto arc-scrollbar px-5 py-5 space-y-2.5">
              {lyrics?.synced && lyrics.lines.length > 0
                ? lyrics.lines.map((line, idx) => {
                    const isActive = idx === activeLineIdx;
                    return (
                      <button
                        key={`${line.timeSec}-${idx}`}
                        ref={isActive ? activeModalLineRef : undefined}
                        type="button"
                        onClick={() => onSeekTo?.(line.timeSec)}
                        className={`block w-full text-left text-base sm:text-lg leading-snug transition-colors ${
                          isActive
                            ? 'font-bold text-white'
                            : idx < activeLineIdx
                              ? 'font-semibold text-white/45 hover:text-white/80'
                              : 'font-semibold text-white/65 hover:text-white'
                        }`}
                      >
                        {line.text}
                      </button>
                    );
                  })
                : lyrics?.plainLines.map((line, idx) => (
                    <p key={idx} className="text-base leading-relaxed font-semibold text-white/90">
                      {line}
                    </p>
                  ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
