'use client';

import { useMemo, useState } from 'react';
import { Globe, RefreshCw } from 'lucide-react';
import type { RegionCode, Track } from '@/types/music';
import { TrackCard } from '@/components/music/TrackCard';
import { TrackSpotlight } from '@/components/music/TrackSpotlight';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { useCatalog } from '@/context/CatalogContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

const ALL_CATEGORIES_ID = '__ALL__';

export default function HomePage() {
  const { t } = useOptionalLanguage();
  const { region, setRegion, tracks, shelves, categories, loading, error, retry } = useCatalog();
  const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORIES_ID);
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const regionOptions: readonly { code: RegionCode; label: string }[] = [
    { code: 'US', label: t.home.regionGlobal },
    { code: 'ID', label: t.home.regionIndonesia },
  ];

  const handlePlayTrack = (track: Track, list: readonly Track[]) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
    } else {
      player.playTrack(track, list);
    }
  };

  const shelfTrackPool = useMemo(() => {
    const byId = new Map<string, Track>();
    for (const track of tracks) {
      byId.set(track.id, track);
    }
    for (const shelf of shelves) {
      for (const track of shelf.tracks) {
        if (!byId.has(track.id)) {
          byId.set(track.id, track);
        }
      }
    }
    return Array.from(byId.values());
  }, [tracks, shelves]);

  const categoryTabs = useMemo(
    () => [ALL_CATEGORIES_ID, ...categories],
    [categories],
  );

  const visibleTracks = useMemo(() => {
    if (activeCategory === ALL_CATEGORIES_ID) return tracks;
    const matchedFromMain = tracks.filter((track) => track.category === activeCategory);
    if (matchedFromMain.length > 0) return matchedFromMain;
    return shelfTrackPool.filter((track) => track.category === activeCategory);
  }, [tracks, shelfTrackPool, activeCategory]);

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {region === 'US' ? t.home.headingGlobal : t.home.headingIndonesia}
        </h1>

        <div
          className="inline-flex self-start sm:self-auto rounded-full p-1 bg-[var(--arc-input-bg)] border border-[var(--arc-border-subtle)]"
          role="group"
          aria-label={t.home.regionGroupLabel}
        >
          {regionOptions.map((item) => {
            const active = region === item.code;
            return (
              <button
                key={item.code}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveCategory(ALL_CATEGORIES_ID);
                  setRegion(item.code);
                }}
                className={`m3-spring flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold active:scale-[0.98] ${
                  active
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {!loading && !error && tracks.length > 0 && (
        <TrackSpotlight
          tracks={tracks}
          activeTrackId={player?.currentTrack?.id}
          isPlaying={Boolean(player?.isPlaying)}
          onPlay={player ? (item) => handlePlayTrack(item, tracks) : undefined}
        />
      )}

      {categoryTabs.length > 1 && (
        <section aria-labelledby="categories-heading" className="space-y-3">
          <h2 id="categories-heading" className="text-base sm:text-lg font-bold tracking-tight">
            {t.home.categoriesHeading}
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.home.filterGroupLabel}>
            {categoryTabs.map((category) => {
              const selected = activeCategory === category;
              const label = category === ALL_CATEGORIES_ID ? t.home.categoryAll : category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCategory(category)}
                  className={`m3-spring m3-state-layer min-h-10 rounded-full px-4 py-1.5 text-xs font-semibold border active:scale-[0.98] ${
                    selected
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                      : 'bg-[var(--arc-card)] text-[var(--arc-text-secondary)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-border-strong)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="discover-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="discover-heading" className="text-lg sm:text-xl font-bold tracking-tight">
            {region === 'US' ? t.home.chartHeadingGlobal : t.home.chartHeadingIndonesia}
          </h2>
        </div>

        {loading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label={t.home.loadingTracks}
            className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[22px] p-2.5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] animate-pulse"
              >
                <div className="aspect-square rounded-[16px] bg-[var(--arc-surface-secondary)]" />
                <div className="mt-3 h-4 w-4/5 rounded bg-[var(--arc-surface-secondary)]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-[var(--arc-surface-secondary)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[22px] p-6 bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-bold">{t.home.loadErrorTitle}</p>
              <p className="text-xs opacity-90 mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={retry}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t.home.reloadButton}
            </button>
          </div>
        ) : visibleTracks.length === 0 ? (
          <div
            role="status"
            className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
          >
            <p className="text-sm font-semibold">{t.home.emptyCategory}</p>
            <button
              type="button"
              onClick={() => setActiveCategory(ALL_CATEGORIES_ID)}
              className="mt-3 inline-flex min-h-11 items-center rounded-full px-5 py-2 text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
            >
              {t.home.viewAllTracks}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {visibleTracks.map((track, idx) => (
              <TrackCard
                key={track.id}
                track={track}
                priority={idx === 0}
                isActive={player?.currentTrack?.id === track.id}
                isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                isLiked={library?.isLiked(track.id) ?? false}
                onPlay={player ? (item) => handlePlayTrack(item, visibleTracks) : undefined}
                onAddToQueue={player ? player.addToQueue : undefined}
                onToggleLike={library ? library.toggleLike : undefined}
                onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {!loading && !error && shelves.length > 0 && activeCategory === ALL_CATEGORIES_ID && (
        <div className="space-y-8 pt-2">
          {shelves.map((shelf, shelfIdx) => {
            const localizedShelf = t.shelves[shelf.id];
            return (
              <ScrollReveal key={shelf.id} delayMs={Math.min(shelfIdx, 2) * 45}>
                <section className="space-y-3.5">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">
                      {localizedShelf?.title ?? shelf.title}
                    </h2>
                    <p className="text-xs text-[var(--arc-text-muted)]">
                      {localizedShelf?.subtitle ?? shelf.subtitle}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                    {shelf.tracks.map((track) => (
                      <TrackCard
                        key={`${shelf.id}-${track.id}`}
                        track={track}
                        isActive={player?.currentTrack?.id === track.id}
                        isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                        isLiked={library?.isLiked(track.id) ?? false}
                        onPlay={player ? (item) => handlePlayTrack(item, shelf.tracks) : undefined}
                        onAddToQueue={player ? player.addToQueue : undefined}
                        onToggleLike={library ? library.toggleLike : undefined}
                        onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                      />
                    ))}
                  </div>
                </section>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {!loading && library && library.recentlyPlayed.length > 0 && activeCategory === ALL_CATEGORIES_ID && (
        <ScrollReveal>
          <section className="space-y-3.5 pt-2" aria-label={t.home.recentlyPlayedHeading}>
            <div>
              <h2 className="text-lg font-bold tracking-tight">{t.home.recentlyPlayedHeading}</h2>
              <p className="text-xs text-[var(--arc-text-muted)]">
                {t.home.recentlyPlayedSubtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {library.recentlyPlayed.slice(0, 4).map((track) => (
                <TrackCard
                  key={`recent-${track.id}`}
                  track={track}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={library.isLiked(track.id)}
                  onPlay={player ? (item) => handlePlayTrack(item, library.recentlyPlayed) : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={library.toggleLike}
                  onAddToPlaylist={library.openAddToPlaylistModal}
                />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}
    </div>
  );
}
