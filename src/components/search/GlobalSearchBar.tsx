'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link2, Loader2, Search, X } from 'lucide-react';
import type { Track } from '@/types/music';
import { extractYouTubePlaylistId, extractYouTubeVideoId } from '@/lib/youtube/parsers';
import { buildRecommendedQueueTracks, filterAndRankSearchTracks } from '@/lib/music/recommendations';
import { RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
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
  };
}

/** Header search bar providing accurate live instant preview results as the user types without leaving the current page. */
export function GlobalSearchBar({ className }: { className?: string }) {
  const { t } = useOptionalLanguage();
  const { allPoolTracks } = useCatalog();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [resolvedQuery, setResolvedQuery] = useState('');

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

  const localInstantMatches = useMemo(() => {
    if (trimmed.length < 2 || urlKind) return [];
    return filterAndRankSearchTracks(trimmed, allPoolTracks, 8);
  }, [trimmed, urlKind, allPoolTracks]);

  const previewTracks = useMemo(() => {
    if (trimmed.length < 2) return [];
    if (resolvedQuery === trimmed && remoteTracks.length > 0) {
      return remoteTracks;
    }
    if (resolvedQuery === trimmed && remoteTracks.length === 0 && !loading) {
      return [];
    }
    return localInstantMatches;
  }, [trimmed, resolvedQuery, remoteTracks, loading, localInstantMatches]);

  const fetchSearch = useCallback(async (keyword: string) => {
    const clean = keyword.trim();
    if (clean.length < 2) {
      abortRef.current?.abort();
      setRemoteTracks([]);
      setResolvedQuery('');
      setError(null);
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const currentReqId = ++reqIdRef.current;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(clean)}`, {
        signal: controller.signal,
      });
      const json = (await response.json()) as
        | SearchResponse
        | { ok: false; error?: { code?: string; message?: string } };

      if (currentReqId !== reqIdRef.current) return;

      if (!response.ok || !json.ok) {
        const message = !json.ok && json.error?.message ? json.error.message : t.search.genericError;
        throw new Error(message);
      }

      setRemoteTracks(json.data.tracks);
      setResolvedQuery(clean);
    } catch (err) {
      if (currentReqId !== reqIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setRemoteTracks([]);
      setResolvedQuery(clean);
      setError(err instanceof Error ? err.message : t.search.genericError);
    } finally {
      if (currentReqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [t.search.genericError]);

  useEffect(() => {
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      return;
    }

    const delay = urlKind ? 180 : 300;
    const timer = window.setTimeout(() => {
      void fetchSearch(trimmed);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [trimmed, urlKind, fetchSearch]);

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

    // Seed Up Next immediately with non-duplicate mood/genre matches, then enrich asynchronously from API.
    const candidatePool = [...allPoolTracks, ...RELATED_MOOD_POOL, ...remoteTracks];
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsOpen(true);
    void fetchSearch(trimmed);
  };

  const showDropdown = isOpen && trimmed.length >= 2;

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
            setQuery(val);
            if (val.trim().length < 2) {
              abortRef.current?.abort();
              setRemoteTracks([]);
              setResolvedQuery('');
              setError(null);
              setLoading(false);
              setIsOpen(false);
            } else {
              setIsOpen(true);
            }
          }}
          placeholder={t.header.searchPlaceholder}
          aria-label={t.header.searchLabel}
          className={`min-h-11 w-full rounded-full pl-11 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-subtle)] focus:border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)] transition-colors duration-150 ${
            urlKind ? 'pr-36' : query ? 'pr-12' : 'pr-4'
          }`}
        />

        <div className="absolute right-2 flex items-center gap-1">
          {urlKind && (
            <button
              type="submit"
              className="hidden sm:inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              {t.search.loadUrlAction}
            </button>
          )}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setRemoteTracks([]);
                setResolvedQuery('');
                setError(null);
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
                    : t.search.resultsHeader}
            </span>
            <div className="flex items-center gap-2">
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--arc-accent-text)]" aria-hidden="true" />}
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
            {error ? (
              <div
                role="alert"
                className="rounded-2xl p-4 text-center text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
              >
                {error}
              </div>
            ) : loading && previewTracks.length === 0 ? (
              <div className="space-y-2 p-1" role="status" aria-busy="true">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 rounded-2xl bg-[var(--arc-surface-inset)] animate-pulse border border-[var(--arc-border-subtle)]"
                  />
                ))}
              </div>
            ) : previewTracks.length === 0 ? (
              <div role="status" className="py-6 px-4 text-center space-y-1">
                <p className="text-xs font-semibold">{t.search.noMatches}</p>
                <p className="text-[11px] text-[var(--arc-text-muted)]">{t.search.tryAnotherKeyword}</p>
              </div>
            ) : (
              previewTracks.map((track) => (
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
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
