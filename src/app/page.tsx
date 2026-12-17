'use client';

import { useMemo, useState } from 'react';
import { Globe, RefreshCw } from 'lucide-react';
import type { RegionCode, Track } from '@/types/music';
import { SELECTOR_MARKETS } from '@/lib/youtube/markets';
import { TrackCard } from '@/components/music/TrackCard';
import { TrackSpotlight } from '@/components/music/TrackSpotlight';
import { HomeDiscoverySections } from '@/components/music/HomeDiscoverySections';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
import { groupChannelsInOrder, useCatalog } from '@/context/CatalogContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import {
  buildDailySpotlightTracks,
  buildFollowingFeedTracks,
  buildMadeForYouMixes,
  buildNewMusicFridayTracks,
  buildPersonalRecommendations,
  buildTopChartsList,
  getDailyWibDateKey,
} from '@/lib/music/homeDiscovery';

/** Home discovery page featuring Global/Indonesia Top Charts, Editorial Friday releases, Made for You, Following feed, Upcoming countdowns, and personal recommendations. */
export default function HomePage() {
  const { region, setRegion, updatedDate, tracks, allPoolTracks, loading, error, retry } = useCatalog();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();
  const { t } = useOptionalLanguage();
  const [showAllCharts, setShowAllCharts] = useState(false);

  const handlePlayTrack = (track: Track, list?: readonly Track[]) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
    } else {
      player.playTrack(track, list);
    }
  };

  const dailyKey = updatedDate ?? getDailyWibDateKey();

  const topCharts = useMemo(
    () => buildTopChartsList(tracks, allPoolTracks, region, dailyKey),
    [tracks, allPoolTracks, region, dailyKey],
  );
  const visibleCharts = showAllCharts ? topCharts : topCharts.slice(0, 10);

  const spotlightTracks = useMemo(
    () => buildDailySpotlightTracks(topCharts, allPoolTracks, region, dailyKey),
    [topCharts, allPoolTracks, region, dailyKey],
  );
  const spotlightPlayQueue = useMemo(() => {
    const spotlightIds = new Set(spotlightTracks.map((item) => item.id));
    return [...spotlightTracks, ...topCharts.filter((item) => !spotlightIds.has(item.id))];
  }, [spotlightTracks, topCharts]);

  const topMarketArtists = useMemo(
    () => groupChannelsInOrder(topCharts.length > 0 ? topCharts : allPoolTracks).slice(0, 6),
    [topCharts, allPoolTracks],
  );

  const newMusicFriday = useMemo(
    () => buildNewMusicFridayTracks(tracks, allPoolTracks, dailyKey),
    [tracks, allPoolTracks, dailyKey],
  );

  const madeForYou = useMemo(
    () =>
      buildMadeForYouMixes(
        allPoolTracks,
        library?.likedTracks ?? [],
        library?.recentlyPlayed ?? [],
        library?.followedArtists ?? [],
        t,
      ),
    [allPoolTracks, library?.likedTracks, library?.recentlyPlayed, library?.followedArtists, t],
  );

  const followingFeedTracks = useMemo(
    () => buildFollowingFeedTracks(allPoolTracks, library?.followedArtists ?? []),
    [allPoolTracks, library?.followedArtists],
  );

  const personalRecs = useMemo(
    () =>
      buildPersonalRecommendations(
        allPoolTracks,
        library?.likedTracks ?? [],
        library?.recentlyPlayed ?? [],
        t,
        dailyKey,
      ),
    [allPoolTracks, library?.likedTracks, library?.recentlyPlayed, t, dailyKey],
  );

  const marketOptions = SELECTOR_MARKETS.map((market) => ({
    code: market.code as RegionCode,
    label: t.home.markets?.[market.code] ?? market.label,
  }));

  return (
    <div className="space-y-9 pb-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t.home.headingGlobal}
          </h1>

          <SlidingSegmentedGroup
            activeKey={region}
            orientation="horizontal"
            role="group"
            ariaLabel={t.home.regionGroupLabel}
            className="inline-flex flex-wrap items-center rounded-full p-1 bg-[var(--arc-surface-secondary)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-control)]"
            pillClassName="rounded-full bg-[var(--md-sys-color-primary)] [box-shadow:var(--arc-shadow-control)]"
          >
            {marketOptions.map((item) => {
              const active = region === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  data-segment-id={item.code}
                  aria-pressed={active}
                  onClick={() => setRegion(item.code)}
                  className={`relative z-10 inline-flex min-h-9 items-center justify-center leading-none gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-[var(--md-sys-color-on-primary)]'
                      : 'text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </SlidingSegmentedGroup>
        </div>

        {!loading && !error && spotlightTracks.length > 0 && (
          <TrackSpotlight
            key={region}
            tracks={spotlightTracks}
            activeTrackId={player?.currentTrack?.id}
            isPlaying={Boolean(player?.isPlaying)}
            onPlay={player ? (item) => handlePlayTrack(item, spotlightPlayQueue) : undefined}
          />
        )}
      </section>

      {/* 1. My Wave (YouTube mostPopular music trends for active market) */}
      <section aria-labelledby="discover-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="discover-heading" className="text-lg sm:text-xl font-bold tracking-tight">
            {t.home.chartHeadingGlobal}
          </h2>
          {!loading && !error && topCharts.length > 10 && (
            <button
              type="button"
              data-testid="view-all-tracks-button"
              onClick={() => setShowAllCharts((prev) => !prev)}
              className="m3-spring inline-flex items-center px-1 py-1 text-xs font-semibold text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              {showAllCharts ? t.queue.showLess : `${t.home.viewAllTracks} (${topCharts.length})`}
            </button>
          )}
        </div>

        {loading ? (
          <div
            aria-label={t.home.loadingTracks}
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4"
          >
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[22px] p-2.5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] animate-pulse"
              >
                <div className="aspect-square w-full rounded-[15px] bg-[var(--arc-surface-secondary)]" />
                <div className="mt-2.5 space-y-1.5 px-1">
                  <div className="h-3.5 w-3/4 rounded-full bg-[var(--arc-surface-secondary)]" />
                  <div className="h-3 w-1/2 rounded-full bg-[var(--arc-surface-secondary)]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[22px] p-6 bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] flex flex-col items-center justify-center text-center gap-4"
          >
            <div>
              <p className="text-sm font-bold">{t.home.loadErrorTitle}</p>
              <p className="text-xs opacity-90 mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={retry}
              className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-bold bg-[var(--md-sys-color-on-error-container)] text-[var(--md-sys-color-error-container)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.home.reloadButton}
            </button>
          </div>
        ) : (
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4"
            data-testid="charts-grid"
          >
            {visibleCharts.map((track, idx) => (
              <TrackCard
                key={track.id}
                track={track}
                priority={idx < 2}
                isActive={player?.currentTrack?.id === track.id}
                isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                onPlay={player ? (item) => handlePlayTrack(item, topCharts) : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {!loading && !error && (
        <HomeDiscoverySections
          allPoolTracks={allPoolTracks}
          newMusicFriday={newMusicFriday}
          madeForYou={madeForYou}
          followingFeedTracks={followingFeedTracks}
          topMarketArtists={topMarketArtists}
          personalRecs={personalRecs}
          activeTrackId={player?.currentTrack?.id}
          isPlaying={Boolean(player?.isPlaying)}
          onPlayTrack={player ? handlePlayTrack : undefined}
        />
      )}
    </div>
  );
}
