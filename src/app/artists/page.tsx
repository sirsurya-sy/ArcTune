'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, Play, Search, Users } from 'lucide-react';
import { groupTracksByArtist, useCatalog } from '@/context/CatalogContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';

export default function ArtistsPage() {
  const { t } = useOptionalLanguage();
  const { allPoolTracks } = useCatalog();
  const library = useOptionalLibrary();
  const player = useOptionalPlayer();

  const [artistFilter, setArtistFilter] = useState('');
  const [selectedArtistKey, setSelectedArtistKey] = useState<string | null>(null);

  const artists = useMemo(() => {
    const combined = [
      ...allPoolTracks,
      ...(library?.likedTracks ?? []),
      ...(library?.recentlyPlayed ?? []),
    ];
    return groupTracksByArtist(combined);
  }, [allPoolTracks, library]);

  const filteredArtists = useMemo(() => {
    const term = artistFilter.trim().toLowerCase();
    if (!term) return artists;
    return artists.filter((artist) => artist.name.toLowerCase().includes(term));
  }, [artists, artistFilter]);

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

        <section className="rounded-[24px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] m3-surface-transition flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[var(--arc-border-subtle)] bg-[var(--arc-surface-secondary)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedArtist.coverUrl}
                alt={selectedArtist.name}
                width={128}
                height={128}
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

          {player && selectedArtist.tracks.length > 0 && (
            <button
              type="button"
              onClick={() => player.playTrack(selectedArtist.tracks[0], selectedArtist.tracks)}
              className="m3-spring inline-flex shrink-0 whitespace-nowrap self-start sm:self-auto min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t.artists.playArtist}
            </button>
          )}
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
                  ? (item) =>
                      player.currentTrack?.id === item.id
                        ? player.togglePlayPause()
                        : player.playTrack(item, selectedArtist.tracks)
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
    <div className="space-y-6">
      <section className="rounded-[24px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] m3-surface-transition space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[var(--arc-accent-text)]" aria-hidden="true" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.artists.title}</h1>
          </div>
          <p className="text-xs sm:text-sm text-[var(--arc-text-secondary)]">{t.artists.subtitle}</p>
        </div>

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
            className="min-h-11 w-full rounded-full pl-11 pr-4 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-subtle)] focus:border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--arc-text-muted)]"
          />
        </div>
      </section>

      {filteredArtists.length === 0 ? (
        <div
          role="status"
          className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
        >
          <p className="text-sm font-semibold">{t.artists.emptyTitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-3.5 sm:gap-4">
          {filteredArtists.map((artist) => (
            <button
              key={artist.key}
              type="button"
              onClick={() => setSelectedArtistKey(artist.key)}
              className="arc-card-hover group flex items-center gap-3.5 rounded-[20px] p-3 text-left bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-[var(--arc-surface-secondary)] border border-[var(--arc-border-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={artist.coverUrl}
                  alt=""
                  width={112}
                  height={112}
                  className="arc-card-img h-full w-full object-cover scale-[1.36]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{artist.name}</p>
                <p className="mt-0.5 text-xs text-[var(--arc-text-secondary)]">
                  {t.artists.songCount(artist.tracks.length)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
