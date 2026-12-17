'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Loader2, Play, Search } from 'lucide-react';
import { groupTracksByArtist, useCatalog } from '@/context/CatalogContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';
import { CoverMediaCard } from '@/components/music/CoverMediaCard';
import { buildApiUrl } from '@/lib/api/config';
import type { Track } from '@/types/music';

const artistFetchCache = new Map<string, Track[]>();

export default function ArtistsPage() {
  const { t } = useOptionalLanguage();
  const { allPoolTracks } = useCatalog();
  const library = useOptionalLibrary();
  const player = useOptionalPlayer();

  const [artistFilter, setArtistFilter] = useState('');
  const [selectedArtistKey, setSelectedArtistKey] = useState<string | null>(null);
  const [remoteResult, setRemoteResult] = useState<{ key: string; tracks: Track[] }>({
    key: '',
    tracks: [],
  });
  const [searchingKey, setSearchingKey] = useState<string | null>(null);

  const activeSearchKey = artistFilter.trim().toLowerCase();
  const remoteArtistTracks = useMemo(() => {
    if (activeSearchKey.length < 2) return [];
    const cachedForActiveKey = artistFetchCache.get(activeSearchKey);
    if (cachedForActiveKey) return cachedForActiveKey;
    return remoteResult.key === activeSearchKey ? remoteResult.tracks : [];
  }, [activeSearchKey, remoteResult]);

  const searchingArtists =
    activeSearchKey.length >= 2 &&
    !artistFetchCache.has(activeSearchKey) &&
    searchingKey === activeSearchKey;

  useEffect(() => {
    const trimmed = artistFilter.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length < 2 || artistFetchCache.has(key)) {
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(async () => {
      setSearchingKey(key);
      try {
        const res = await fetch(
          buildApiUrl(`/api/youtube/search?q=${encodeURIComponent(trimmed)}&mode=artist`),
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok: boolean;
          data?: { tracks?: Track[]; apiKeyConfigured?: boolean };
        };
        let found = json.ok && Array.isArray(json.data?.tracks) ? json.data.tracks : [];
        if (found.length === 0 && json.data?.apiKeyConfigured === false) {
          const suggestRes = await fetch(
            buildApiUrl(`/api/music/suggest?q=${encodeURIComponent(trimmed)}`),
            { signal: controller.signal },
          );
          if (suggestRes.ok) {
            const suggestJson = (await suggestRes.json()) as {
              ok?: boolean;
              suggestions?: Array<{
                key: string;
                title: string;
                artist: string;
                thumbnailUrl: string;
                durationSec: number;
              }>;
            };
            if (suggestJson.ok && Array.isArray(suggestJson.suggestions)) {
              found = suggestJson.suggestions.map((s) => ({
                id: `suggest:${s.key}`,
                title: s.title,
                channelTitle: s.artist,
                thumbnailUrl: s.thumbnailUrl,
                durationSec: s.durationSec,
              }));
            }
          }
        }
        artistFetchCache.set(key, found);
        setRemoteResult({ key, tracks: found });
      } catch {
        // Keep local matches if network/abort fails cleanly.
      } finally {
        if (!controller.signal.aborted) {
          setSearchingKey((curr) => (curr === key ? null : curr));
        }
      }
    }, 280);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [artistFilter]);

  const artists = useMemo(() => {
    const combined = [
      ...allPoolTracks,
      ...(library?.likedTracks ?? []),
      ...(library?.recentlyPlayed ?? []),
      ...remoteArtistTracks,
    ];
    return groupTracksByArtist(combined);
  }, [allPoolTracks, library, remoteArtistTracks]);

  const filteredArtists = useMemo(() => {
    const term = artistFilter.trim().toLowerCase();
    if (!term) return artists;
    return artists.filter(
      (artist) =>
        artist.name.toLowerCase().includes(term) ||
        artist.tracks.some((track) => track.title.toLowerCase().includes(term)),
    );
  }, [artists, artistFilter]);

  const handlePlayArtistTrack = async (track: Track, contextList: readonly Track[]) => {
    if (!player) return;
    if (!track.id.startsWith('suggest:')) {
      if (player.currentTrack?.id === track.id) {
        player.togglePlayPause();
      } else {
        player.playTrack(track, contextList.filter((item) => !item.id.startsWith('suggest:')));
      }
      return;
    }

    try {
      const res = await fetch(buildApiUrl(`/api/youtube/search?q=${encodeURIComponent(track.title)}`));
      if (!res.ok) return;
      const json = (await res.json()) as { ok?: boolean; data?: { tracks?: Track[] } };
      if (json.ok && json.data?.tracks && json.data.tracks.length > 0) {
        player.playTrack(json.data.tracks[0], json.data.tracks);
      }
    } catch {
      // Ignore transient playback resolution errors.
    }
  };

  const selectedArtist = useMemo(
    () => (selectedArtistKey ? artists.find((a) => a.key === selectedArtistKey) ?? null : null),
    [artists, selectedArtistKey],
  );

  if (selectedArtist) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedArtistKey(null)}
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.artists.backToAllArtists}
        </button>

        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedArtist.coverUrl}
                alt={selectedArtist.name}
                width={128}
                height={128}
                draggable={false}
                className="h-full w-full object-cover scale-[1.35]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-2xl sm:text-3xl font-bold tracking-tight">
                {selectedArtist.name}
              </h1>
              <p className="mt-1 text-xs text-[var(--arc-text-secondary)]">
                {t.artists.songCount(selectedArtist.tracks.length)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            {library && (
              <button
                type="button"
                data-testid="artist-follow-button"
                aria-pressed={library.isFollowingArtist(selectedArtist.name)}
                onClick={() => library.toggleFollowArtist(selectedArtist.name)}
                className={`m3-spring inline-flex shrink-0 whitespace-nowrap min-h-11 items-center rounded-full border px-4 text-xs font-bold transition-colors ${
                  library.isFollowingArtist(selectedArtist.name)
                    ? 'border-[var(--arc-accent-border)] bg-[var(--md-sys-color-primary-container)] text-[var(--arc-accent-text)]'
                    : 'border-[var(--arc-border-strong)] bg-transparent text-[var(--md-sys-color-on-surface)] hover:bg-[var(--arc-surface-secondary)]'
                }`}
              >
                {library.isFollowingArtist(selectedArtist.name)
                  ? t.artists.following
                  : t.artists.follow}
              </button>
            )}
            {player && selectedArtist.tracks.length > 0 && (
              <button
                type="button"
                onClick={() => void handlePlayArtistTrack(selectedArtist.tracks[0], selectedArtist.tracks)}
                className="m3-spring inline-flex shrink-0 whitespace-nowrap min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                {t.artists.playArtist}
              </button>
            )}
          </div>
        </section>

        <section aria-label={t.artists.tracksByArtist} className="space-y-2.5">
          {selectedArtist.tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isActive={player?.currentTrack?.id === track.id}
              isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
              isLiked={library?.isLiked(track.id) ?? false}
              onPlay={
                player
                  ? (item) => void handlePlayArtistTrack(item, selectedArtist.tracks)
                  : undefined
              }
              onAddToQueue={player ? player.addToQueue : undefined}
              onToggleLike={library ? library.toggleLike : undefined}
              onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
            />
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <section className="space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.artists.title}</h1>

        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--arc-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={artistFilter}
            onChange={(event) => setArtistFilter(event.target.value)}
            placeholder={t.artists.searchArtistPlaceholder}
            aria-label={t.artists.searchArtistPlaceholder}
            className="min-h-11 w-full rounded-full pl-11 pr-10 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-strong)] hover:border-[var(--arc-text-secondary)] focus:border-[var(--md-sys-color-primary)] focus:outline-none [box-shadow:var(--arc-shadow-control)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
          />
          {searchingArtists && (
            <Loader2
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-[var(--arc-accent-text)]"
              aria-hidden="true"
            />
          )}
        </div>
      </section>

      {filteredArtists.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center py-8 text-center"
        >
          <p className="text-sm font-semibold">{t.artists.emptyTitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
          {filteredArtists.map((artist, idx) => (
            <CoverMediaCard
              key={artist.key}
              title={artist.name}
              subtitle={t.artists.songCount(artist.tracks.length)}
              imageUrl={artist.coverUrl}
              imageAlt={artist.name}
              seedTrackId={artist.tracks[0]?.id}
              priority={idx < 2}
              ariaLabel={artist.name}
              onClick={() => setSelectedArtistKey(artist.key)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
