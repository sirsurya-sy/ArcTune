'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Link2, Loader2, Play, Search, Sparkles, X } from 'lucide-react';
import type { Track } from '@/types/music';
import type { TrackSuggestion } from '@/lib/music/itunesSuggest';
import {
  extractYouTubePlaylistId,
  extractYouTubeVideoId,
  formatDuration,
} from '@/lib/youtube/parsers';
import {
  buildRecommendedQueueTracks,
  filterAndRankSearchTracks,
  isSameUnderlyingSong,
} from '@/lib/music/recommendations';
import { RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
import {
  getAllCachedSearchTracks,
  getCachedSearchTracks,
  saveCachedSearchTracks,
} from '@/lib/search/searchCache';
import { TrackRow } from '@/components/music/TrackRow';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useCatalog } from '@/context/CatalogContext';

interface SearchResponse {
  ok: true;
  cached: boolean;
  data: {
    query: string;
    tracks: Track[];
    mode: 'search' | 'url-video' | 'url-playlist';
    quotaLimited?: boolean;
  };
}

/** Header search bar using local pool + browser cache + free iTunes suggestions while typing, calling YouTube Search only on explicit submit or URL paste. */
export function GlobalSearchBar({ className }: { className?: string }) {
  const { t } = useOptionalLanguage();
  const { allPoolTracks } = useCatalog();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const youtubeAbortRef = useRef<AbortController | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const youtubeReqIdRef = useRef(0);
  const suggestReqIdRef = useRef(0);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quotaBanner, setQuotaBanner] = useState<string | null>(null);
  const [externalQuery, setExternalQuery] = useState<string | null>(null);
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [resolvedQuery, setResolvedQuery] = useState('');
  const [suggestions, setSuggestions] = useState<TrackSuggestion[]>([]);
  const [suggestionsQuery, setSuggestionsQuery] = useState('');
  const [cacheRev, setCacheRev] = useState(0);

  const trimmed = query.trim();

  const urlKind = useMemo(() => {
    if (!trimmed) return null;
    const videoId = extractYouTubeVideoId(trimmed);
    const playlistId = extractYouTubePlaylistId(trimmed);
    if (playlistId && (!videoId || trimmed.toLowerCase().includes('/playlist'))) {
      return 'playlist' as const;
    }
    if (videoId) {
      return 'video' as const;
    }
    return null;
  }, [trimmed]);

  const localPlayablePool = useMemo(() => {
    void cacheRev;
    const byId = new Map<string, Track>();
    const sources: Track[] = [
      ...allPoolTracks,
      ...(library?.likedTracks ?? []),
      ...(library?.recentlyPlayed ?? []),
      ...(library?.playlists.flatMap((pl) => pl.tracks) ?? []),
      ...getAllCachedSearchTracks(),
    ];
    for (const track of sources) {
      if (!byId.has(track.id)) {
        byId.set(track.id, track);
      }
    }
    return Array.from(byId.values());
  }, [allPoolTracks, library, cacheRev]);

  const cachedQueryTracks = useMemo(() => {
    void cacheRev;
    if (trimmed.length < 2 || urlKind) return null;
    return getCachedSearchTracks(trimmed);
  }, [trimmed, urlKind, cacheRev]);

  const localInstantMatches = useMemo(() => {
    if (trimmed.length < 2 || urlKind) return [];
    return filterAndRankSearchTracks(trimmed, localPlayablePool, 8);
  }, [trimmed, urlKind, localPlayablePool]);

  const activeTracks = useMemo(() => {
    if (trimmed.length < 2) return [];
    if (resolvedQuery === trimmed && remoteTracks.length > 0) {
      return remoteTracks;
    }
    if (cachedQueryTracks && cachedQueryTracks.length > 0) {
      return cachedQueryTracks;
    }
    return localInstantMatches;
  }, [trimmed, resolvedQuery, remoteTracks, cachedQueryTracks, localInstantMatches]);

  const filteredSuggestions = useMemo(() => {
    if (trimmed.length < 2 || urlKind) return [];
    if (suggestionsQuery !== trimmed || suggestions.length === 0) return [];
    return suggestions.filter((item) => {
      const candidate: Track = {
        id: 'suggest0000',
        title: item.title,
        channelTitle: item.artist,
        thumbnailUrl: item.thumbnailUrl,
        durationSec: item.durationSec,
      };
      return !activeTracks.some((track) => isSameUnderlyingSong(track, candidate));
    });
  }, [trimmed, urlKind, suggestionsQuery, suggestions, activeTracks]);

  const fetchYouTubeSearch = useCallback(
    async (keyword: string): Promise<{ tracks: Track[]; quotaExceeded: boolean; failed: boolean }> => {
      const clean = keyword.trim();
      if (clean.length < 2) {
        youtubeAbortRef.current?.abort();
        setRemoteTracks([]);
        setResolvedQuery('');
        setError(null);
        setQuotaBanner(null);
        setExternalQuery(null);
        setLoading(false);
        return { tracks: [], quotaExceeded: false, failed: false };
      }

      youtubeAbortRef.current?.abort();
      const controller = new AbortController();
      youtubeAbortRef.current = controller;
      const currentReqId = ++youtubeReqIdRef.current;

      setLoading(true);
      setError(null);
      setQuotaBanner(null);
      setExternalQuery(null);

      try {
        const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        const json = (await response.json()) as
          | SearchResponse
          | { ok: false; error?: { code?: string; message?: string } };

        if (currentReqId !== youtubeReqIdRef.current) {
          return { tracks: [], quotaExceeded: false, failed: false };
        }

        if (!response.ok || !json.ok) {
          const code = !json.ok ? json.error?.code : undefined;
          const message = !json.ok && json.error?.message ? json.error.message : t.search.genericError;
          if (response.status === 429 || code === 'YOUTUBE_QUOTA_EXCEEDED') {
            setRemoteTracks([]);
            setResolvedQuery(clean);
            setQuotaBanner(message);
            setExternalQuery(clean);
            return { tracks: [], quotaExceeded: true, failed: true };
          }
          throw new Error(message);
        }

        setRemoteTracks(json.data.tracks);
        setResolvedQuery(clean);
        if (json.data.quotaLimited) {
          setQuotaBanner(t.search.quotaFallbackBanner);
          setExternalQuery(clean);
        } else if (json.data.mode === 'search' && json.data.tracks.length > 0) {
          saveCachedSearchTracks(clean, json.data.tracks);
          setCacheRev((rev) => rev + 1);
        }
        return { tracks: json.data.tracks, quotaExceeded: Boolean(json.data.quotaLimited), failed: false };
      } catch (err) {
        if (currentReqId !== youtubeReqIdRef.current) {
          return { tracks: [], quotaExceeded: false, failed: false };
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { tracks: [], quotaExceeded: false, failed: false };
        }
        setRemoteTracks([]);
        setResolvedQuery(clean);
        setError(err instanceof Error ? err.message : t.search.genericError);
        return { tracks: [], quotaExceeded: false, failed: true };
      } finally {
        if (currentReqId === youtubeReqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [t.search.genericError, t.search.quotaFallbackBanner],
  );

  // Auto-resolve pasted YouTube URLs (0 quota units via oEmbed for single videos).
  useEffect(() => {
    if (!urlKind || trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      void fetchYouTubeSearch(trimmed);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [urlKind, trimmed, fetchYouTubeSearch]);

  // Fetch zero-quota free iTunes suggestions while typing text queries.
  useEffect(() => {
    if (urlKind || trimmed.length < 2 || (cachedQueryTracks && cachedQueryTracks.length > 0)) {
      suggestAbortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    suggestAbortRef.current = controller;
    const reqId = ++suggestReqIdRef.current;

    const timer = window.setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await fetch(`/api/music/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok || reqId !== suggestReqIdRef.current) return;
        const json = (await res.json()) as { ok?: boolean; suggestions?: TrackSuggestion[] };
        if (reqId !== suggestReqIdRef.current) return;
        setSuggestions(Array.isArray(json.suggestions) ? json.suggestions : []);
        setSuggestionsQuery(trimmed);
      } catch {
        if (reqId === suggestReqIdRef.current) {
          setSuggestions([]);
          setSuggestionsQuery(trimmed);
        }
      } finally {
        if (reqId === suggestReqIdRef.current) {
          setSuggestLoading(false);
        }
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, urlKind, cachedQueryTracks]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handlePlayFromSearch = async (track: Track) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
      return;
    }

    const candidatePool = [...localPlayablePool, ...RELATED_MOOD_POOL, ...remoteTracks];
    const localRecs = buildRecommendedQueueTracks(track, candidatePool, 12);
    player.playTrack(track, [track, ...localRecs]);
    setIsOpen(false);

    try {
      const params = new URLSearchParams({
        videoId: track.id,
        title: track.title,
        channelTitle: track.channelTitle,
      });
      if (track.category) params.set('category', track.category);
      const res = await fetch(`/api/youtube/recommendations?${params.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as { ok: boolean; data?: { tracks?: Track[] } };
      if (json.ok && json.data?.tracks && json.data.tracks.length > 0) {
        player.replaceUpcoming(track.id, json.data.tracks);
      }
    } catch {
      // Keep local genre/mood queue seamlessly if remote enrichment fails.
    }
  };

  const handleSelectSuggestion = async (suggestion: TrackSuggestion) => {
    const candidateTrack: Track = {
      id: 'suggest0000',
      title: suggestion.title,
      channelTitle: suggestion.artist,
      thumbnailUrl: suggestion.thumbnailUrl,
      durationSec: suggestion.durationSec,
    };

    const existingMatch = localPlayablePool.find((track) =>
      isSameUnderlyingSong(track, candidateTrack),
    );
    if (existingMatch) {
      await handlePlayFromSearch(existingMatch);
      return;
    }

    const resolveQuery = `${suggestion.artist} ${suggestion.trackName}`;
    const cachedForSuggestion = getCachedSearchTracks(resolveQuery);
    if (cachedForSuggestion && cachedForSuggestion.length > 0) {
      await handlePlayFromSearch(cachedForSuggestion[0]);
      return;
    }

    setResolvingKey(suggestion.key);
    try {
      const result = await fetchYouTubeSearch(resolveQuery);
      if (result.tracks.length > 0) {
        saveCachedSearchTracks(resolveQuery, result.tracks);
        if (trimmed.length >= 2) {
          saveCachedSearchTracks(trimmed, result.tracks);
        }
        setCacheRev((rev) => rev + 1);
        await handlePlayFromSearch(result.tracks[0]);
      }
    } finally {
      setResolvingKey(null);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsOpen(true);
    if (trimmed.length < 2) return;

    if (!urlKind && cachedQueryTracks && cachedQueryTracks.length > 0) {
      setRemoteTracks(cachedQueryTracks);
      setResolvedQuery(trimmed);
      setError(null);
      setQuotaBanner(null);
      return;
    }

    void fetchYouTubeSearch(trimmed);
  };

  const isSuggestLoading =
    suggestLoading && !urlKind && trimmed.length >= 2 && !(cachedQueryTracks && cachedQueryTracks.length > 0);
  const showDropdown = isOpen && trimmed.length >= 2;
  const hasPlayableOrSuggested = activeTracks.length > 0 || filteredSuggestions.length > 0;
  const externalSearchHref = externalQuery
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(externalQuery)}`
    : null;

  return (
    <div ref={containerRef} className={className ?? 'relative flex-1 min-w-0 max-w-xl'}>
      <form
        onSubmit={handleSubmit}
        role="search"
        className="relative flex items-center"
      >
        <Search
          className="pointer-events-none absolute left-4 h-4 w-4 text-[var(--arc-text-muted)]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          value={query}
          onFocus={() => {
            if (trimmed.length >= 2) setIsOpen(true);
          }}
          onChange={(event) => {
            const val = event.target.value;
            const nextTrimmed = val.trim();
            setQuery(val);
            setError(null);
            setQuotaBanner(null);
            setExternalQuery(null);
            if (nextTrimmed.length < 2) {
              youtubeAbortRef.current?.abort();
              suggestAbortRef.current?.abort();
              setRemoteTracks([]);
              setResolvedQuery('');
              setSuggestions([]);
              setSuggestionsQuery('');
              setLoading(false);
              setSuggestLoading(false);
              setIsOpen(false);
            } else {
              setIsOpen(true);
            }
          }}
          placeholder={t.header.searchPlaceholder}
          aria-label={t.header.searchLabel}
          className={`min-h-11 w-full rounded-full pl-11 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-subtle)] hover:border-[var(--arc-border-strong)] focus:border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)] transition-colors duration-150 ${
            urlKind ? 'pr-36' : trimmed.length >= 2 ? 'pr-28' : query ? 'pr-12' : 'pr-4'
          }`}
        />

        <div className="absolute right-2 flex items-center gap-1">
          {urlKind ? (
            <button
              type="submit"
              className="hidden sm:inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              {t.search.loadUrlAction}
            </button>
          ) : (
            trimmed.length >= 2 && (
              <button
                type="submit"
                aria-label={t.search.searchActionAria}
                className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              >
                {t.search.searchAction}
              </button>
            )
          )}
          {query && (
            <button
              type="button"
              onClick={() => {
                youtubeAbortRef.current?.abort();
                suggestAbortRef.current?.abort();
                setQuery('');
                setRemoteTracks([]);
                setResolvedQuery('');
                setSuggestions([]);
                setSuggestionsQuery('');
                setError(null);
                setQuotaBanner(null);
                setExternalQuery(null);
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              aria-label={t.header.clearSearch}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {showDropdown && (
        <div
          id="instant-search-preview"
          role="region"
          aria-label={t.search.previewLabel}
          className="arc-modal-enter absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-[22px] border border-[var(--arc-border-strong)] bg-[var(--arc-surface-elevated)] [box-shadow:var(--arc-shadow-elevated)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)]">
            <span className="flex items-center gap-2 text-xs font-semibold text-[var(--arc-text-secondary)]">
              {urlKind && <Link2 className="h-3.5 w-3.5 text-[var(--arc-accent-text)]" aria-hidden="true" />}
              {urlKind === 'playlist'
                ? t.search.urlPlaylistReady
                : urlKind === 'video'
                  ? t.search.urlVideoReady
                  : loading
                    ? t.search.searching
                    : resolvedQuery === trimmed
                      ? t.search.resultsHeader
                      : cachedQueryTracks
                        ? t.search.cachedResultsHeader
                        : activeTracks.length > 0
                          ? t.search.localMatchesHeader
                          : t.search.pressEnterHint}
            </span>
            <div className="flex items-center gap-2">
              {(loading || isSuggestLoading || resolvingKey !== null) && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--arc-accent-text)]" aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={t.search.closePreview}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto overscroll-contain arc-scrollbar p-2.5 space-y-2">
            {quotaBanner && (
              <div
                role="alert"
                className="rounded-2xl p-3 text-center text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] space-y-1.5"
              >
                <p className="font-medium">{quotaBanner}</p>
                {externalSearchHref && (
                  <a
                    href={externalSearchHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 font-bold underline"
                  >
                    <span>{t.search.openYoutubeSearch}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            {error && !hasPlayableOrSuggested ? (
              <div
                role="alert"
                className="rounded-2xl p-4 text-center text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
              >
                {error}
              </div>
            ) : (loading || isSuggestLoading) && !hasPlayableOrSuggested ? (
              <div className="space-y-2 p-1" role="status" aria-busy="true">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 rounded-2xl bg-[var(--arc-surface-inset)] animate-pulse border border-[var(--arc-border-subtle)]"
                  />
                ))}
              </div>
            ) : !hasPlayableOrSuggested && !quotaBanner ? (
              <div role="status" className="py-6 px-4 text-center space-y-1">
                <p className="text-xs font-semibold">{t.search.noMatches}</p>
                <p className="text-[11px] text-[var(--arc-text-muted)]">{t.search.tryAnotherKeyword}</p>
              </div>
            ) : (
              <>
                {activeTracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isActive={player?.currentTrack?.id === track.id}
                    isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                    isLiked={library?.isLiked(track.id) ?? false}
                    onPlay={player ? (item) => void handlePlayFromSearch(item) : undefined}
                    onAddToQueue={player ? player.addToQueue : undefined}
                    onToggleLike={library ? library.toggleLike : undefined}
                    onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                  />
                ))}

                {filteredSuggestions.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <p className="px-2 pt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--arc-text-muted)]">
                      <Sparkles className="h-3 w-3 text-[var(--arc-accent-text)]" aria-hidden="true" />
                      <span>{t.search.suggestionsHeader}</span>
                    </p>
                    {filteredSuggestions.map((item) => {
                      const busy = resolvingKey === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => void handleSelectSuggestion(item)}
                          disabled={resolvingKey !== null}
                          className="m3-spring w-full flex items-center gap-3 rounded-[18px] p-2.5 text-left bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)] disabled:opacity-70"
                        >
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--arc-surface-secondary)] border border-[var(--arc-border-subtle)]">
                            {item.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumbnailUrl}
                                alt={item.title}
                                width={96}
                                height={96}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-xs text-[var(--arc-text-muted)]">
                                ♪
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{item.trackName}</p>
                            <p className="truncate text-xs text-[var(--arc-text-secondary)]">
                              {item.artist}
                              {item.durationSec > 0 ? ` · ${formatDuration(item.durationSec)}` : ''}
                            </p>
                          </div>
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--arc-nav-active)] text-[var(--arc-accent-text)]">
                            {busy ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
