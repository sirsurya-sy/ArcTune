'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, Clock, Play, Sparkles, UserCheck, UserPlus, X } from 'lucide-react';
import type { Track } from '@/types/music';
import { type ArtistSummary } from '@/context/CatalogContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackCard } from '@/components/music/TrackCard';
import { CoverMediaCard } from '@/components/music/CoverMediaCard';
import { TrackRow } from '@/components/music/TrackRow';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import {
  computeReleaseTargetMs,
  formatCountdownParts,
  UPCOMING_RELEASES,
  type MadeForYouMix,
  type PersonalRecommendationShelf,
  type UpcomingRelease,
} from '@/lib/music/homeDiscovery';
import { deriveCardColorsFromSeed, fetchTrackSeed, getCachedTrackSeed } from '@/lib/theme/cardPaletteCache';

interface HomeDiscoveryProps {
  allPoolTracks: readonly Track[];
  newMusicFriday: readonly Track[];
  madeForYou: readonly MadeForYouMix[];
  followingFeedTracks: readonly Track[];
  topMarketArtists?: readonly ArtistSummary[];
  personalRecs: readonly PersonalRecommendationShelf[];
  activeTrackId?: string;
  isPlaying: boolean;
  onPlayTrack?: (track: Track, contextList?: readonly Track[]) => void;
}

function UpcomingReleaseCard({
  release,
  nowMs,
  targetMs,
  presaved,
  onTogglePresave,
  onOpenDetail,
}: {
  release: UpcomingRelease;
  nowMs: number;
  targetMs: number;
  presaved: boolean;
  onTogglePresave: () => void;
  onOpenDetail: () => void;
}) {
  const { t } = useOptionalLanguage();
  const [seed, setSeed] = useState<string | null>(() => getCachedTrackSeed(release.accentSeedTrackId));

  useEffect(() => {
    if (getCachedTrackSeed(release.accentSeedTrackId)) return;
    let cancelled = false;
    void fetchTrackSeed(release.accentSeedTrackId).then((hex) => {
      if (!cancelled && hex) setSeed(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [release.accentSeedTrackId]);

  const colors = deriveCardColorsFromSeed(seed);
  const countdown = formatCountdownParts(targetMs, nowMs);

  return (
    <article
      className="arc-card-hover glisse-sheen flex flex-col justify-between rounded-[20px] border p-3 text-white transition-[transform,border-color,box-shadow]"
      style={{
        backgroundColor: colors.bg,
        borderColor: colors.border,
      }}
      data-testid={`upcoming-card-${release.id}`}
    >
      <button
        type="button"
        onClick={onOpenDetail}
        className="flex flex-col text-left focus-visible:outline-none"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-black/25">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={release.imageUrl}
            alt={release.title}
            width={400}
            height={400}
            draggable={false}
            className="arc-card-img h-full w-full object-cover scale-[1.36]"
          />
        </div>
        <div className="mt-2.5 space-y-0.5 min-w-0">
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-white/70">
            {release.releaseType}
          </span>
          <h3 className="truncate text-[13px] font-bold text-white leading-snug">{release.title}</h3>
          <p className="truncate text-[11px] font-medium text-white/75">{release.artist}</p>
        </div>
      </button>

      <div className="mt-3 pt-2.5 border-t border-white/15 space-y-2">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-white/95 tabular-nums whitespace-nowrap">
          <Clock className="h-3 w-3 shrink-0 text-white/75" aria-hidden="true" />
          <span data-testid={`countdown-${release.id}`}>
            {countdown.days}d {countdown.hours}:{countdown.minutes}:{countdown.seconds}
          </span>
        </div>

        <button
          type="button"
          onClick={onTogglePresave}
          aria-pressed={presaved}
          data-testid={`presave-btn-${release.id}`}
          className={`m3-spring flex w-full shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
            presaved
              ? 'bg-white text-slate-900'
              : 'bg-black/30 text-white hover:bg-black/45 border border-white/25'
          }`}
        >
          {presaved ? (
            <BellRing className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : (
            <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
          )}
          <span>{presaved ? t.home.presaved : t.home.presave}</span>
        </button>
      </div>
    </article>
  );
}

/** Renders the remaining 5 interactive discovery sections on Home below Trending Charts. */
export function HomeDiscoverySections({
  newMusicFriday,
  madeForYou,
  followingFeedTracks,
  topMarketArtists = [],
  personalRecs,
  activeTrackId,
  isPlaying,
  onPlayTrack,
}: HomeDiscoveryProps) {
  const { t } = useOptionalLanguage();
  const library = useOptionalLibrary();

  const [selectedMix, setSelectedMix] = useState<MadeForYouMix | null>(null);
  const [selectedRelease, setSelectedRelease] = useState<UpcomingRelease | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [mountBaseMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const releaseTargets = useMemo(
    () =>
      Object.fromEntries(
        UPCOMING_RELEASES.map((rel) => [rel.id, computeReleaseTargetMs(rel, mountBaseMs)]),
      ),
    [mountBaseMs],
  );

  return (
    <div className="space-y-9">
      {/* 2. New Music Friday */}
      {newMusicFriday.length > 0 && (
        <ScrollReveal>
          <section aria-label={t.home.newMusicFridayTitle} className="space-y-3.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {t.home.newMusicFridayTitle}
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
              {newMusicFriday.slice(0, 6).map((track) => (
                <TrackCard
                  key={`nmf-${track.id}`}
                  track={track}
                  isActive={activeTrackId === track.id}
                  isPlaying={Boolean(isPlaying && activeTrackId === track.id)}
                  onPlay={onPlayTrack ? (item) => onPlayTrack(item, newMusicFriday) : undefined}
                />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* 3. Made for You */}
      {madeForYou.length > 0 && (
        <ScrollReveal>
          <section aria-label={t.home.madeForYouTitle} className="space-y-3.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {t.home.madeForYouTitle}
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
              {madeForYou.map((mix) => (
                <CoverMediaCard
                  key={mix.id}
                  title={mix.title}
                  subtitle={mix.subtitle}
                  imageUrl={mix.coverUrl}
                  imageAlt={mix.title}
                  seedTrackId={mix.seedTrackId}
                  ariaLabel={mix.title}
                  onClick={() => setSelectedMix(mix)}
                />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* 4. Following Feed — Top verified YouTube channels / artist cards */}
      {(topMarketArtists.length > 0 || followingFeedTracks.length > 0) && (
        <ScrollReveal>
          <section aria-label={t.home.followingFeedTitle} className="space-y-3.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {t.home.followingFeedTitle}
            </h2>

            {topMarketArtists.length > 0 && (
              <div
                data-testid="following-top-artists-grid"
                className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4"
              >
                {topMarketArtists.slice(0, 6).map((artist) => {
                  const leadTrack = artist.tracks[0];
                  const isFollowing = library?.isFollowingArtist(artist.name) ?? false;
                  return (
                    <div key={`top-artist-${artist.key}`} className="relative">
                      <CoverMediaCard
                        title={artist.name}
                        subtitle={t.artists.songCount(artist.tracks.length)}
                        imageUrl={artist.coverUrl}
                        imageAlt={artist.name}
                        seedTrackId={leadTrack?.id}
                        ariaLabel={artist.name}
                        onClick={() => {
                          if (onPlayTrack && leadTrack) {
                            onPlayTrack(leadTrack, artist.tracks);
                          }
                        }}
                        footer={
                          library ? (
                            <button
                              type="button"
                              aria-pressed={isFollowing}
                              onClick={() => library.toggleFollowArtist(artist.name)}
                              className={`m3-spring inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                isFollowing
                                  ? 'bg-white text-slate-900'
                                  : 'bg-black/30 text-white hover:bg-black/45 border border-white/25'
                              }`}
                            >
                              {isFollowing ? (
                                <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <UserPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{isFollowing ? t.artists.following : t.artists.follow}</span>
                            </button>
                          ) : undefined
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {followingFeedTracks.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
                {followingFeedTracks.slice(0, 6).map((track) => (
                  <TrackCard
                    key={`follow-${track.id}`}
                    track={track}
                    isActive={activeTrackId === track.id}
                    isPlaying={Boolean(isPlaying && activeTrackId === track.id)}
                    onPlay={onPlayTrack ? (item) => onPlayTrack(item, followingFeedTracks) : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        </ScrollReveal>
      )}

      {/* 5. Upcoming Releases / Countdown Pages */}
      <ScrollReveal>
        <section aria-label={t.home.upcomingReleasesTitle} className="space-y-3.5">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            {t.home.upcomingReleasesTitle}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
            {UPCOMING_RELEASES.map((release) => (
              <UpcomingReleaseCard
                key={release.id}
                release={release}
                nowMs={nowMs}
                targetMs={releaseTargets[release.id] ?? mountBaseMs}
                presaved={library?.isReleasePresaved(release.id) ?? false}
                onTogglePresave={() => library?.togglePresaveRelease(release.id)}
                onOpenDetail={() => setSelectedRelease(release)}
              />
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* 6. Personal Recommendations */}
      {personalRecs.length > 0 && (
        <ScrollReveal>
          <section aria-label={t.home.personalRecsTitle} className="space-y-6">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {t.home.personalRecsTitle}
            </h2>
            {personalRecs.map((shelf) => (
              <div key={shelf.id} className="space-y-3">
                <h3 className="text-sm sm:text-base font-semibold text-[var(--md-sys-color-on-surface)]">
                  {shelf.title}
                </h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
                  {shelf.tracks.map((track) => (
                    <TrackCard
                      key={`${shelf.id}-${track.id}`}
                      track={track}
                      isActive={activeTrackId === track.id}
                      isPlaying={Boolean(isPlaying && activeTrackId === track.id)}
                      onPlay={onPlayTrack ? (item) => onPlayTrack(item, shelf.tracks) : undefined}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        </ScrollReveal>
      )}

      {/* Made for You Mix Detail Modal */}
      {selectedMix && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedMix.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setSelectedMix(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-[var(--arc-border-strong)] bg-[var(--arc-shell)] [box-shadow:var(--arc-shadow-elevated)]"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[var(--arc-border-subtle)] px-5 py-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedMix.coverUrl}
                  alt={selectedMix.title}
                  width={64}
                  height={64}
                  draggable={false}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--arc-accent-text)]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.home.madeForYouTitle}</span>
                  </div>
                  <h3 className="truncate text-lg font-bold">{selectedMix.title}</h3>
                  <p className="truncate text-xs text-[var(--arc-text-secondary)]">
                    {selectedMix.subtitle} · {t.home.tracksCount(selectedMix.tracks.length)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {onPlayTrack && selectedMix.tracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayTrack(selectedMix.tracks[0], selectedMix.tracks)}
                    className="m3-spring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] px-4 text-xs font-bold text-[var(--md-sys-color-on-primary)]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{t.categories.playCategory}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedMix(null)}
                  aria-label={t.queue.closeQueueView}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto arc-scrollbar p-4 space-y-2">
              {selectedMix.tracks.map((track, idx) => (
                <TrackRow
                  key={`mix-row-${track.id}-${idx}`}
                  track={track}
                  index={idx}
                  isActive={activeTrackId === track.id}
                  isPlaying={Boolean(isPlaying && activeTrackId === track.id)}
                  isLiked={library?.isLiked(track.id) ?? false}
                  onPlay={onPlayTrack ? (item) => onPlayTrack(item, selectedMix.tracks) : undefined}
                  onToggleLike={library ? library.toggleLike : undefined}
                  onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Release Countdown Page Modal */}
      {selectedRelease && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedRelease.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setSelectedRelease(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-[26px] border border-[var(--arc-border-strong)] bg-[var(--arc-shell)] p-5 [box-shadow:var(--arc-shadow-elevated)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedRelease.imageUrl}
                  alt={selectedRelease.title}
                  width={80}
                  height={80}
                  draggable={false}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--arc-accent-text)]">
                    {selectedRelease.releaseType}
                  </p>
                  <h3 className="truncate text-lg font-bold">{selectedRelease.title}</h3>
                  <p className="truncate text-xs text-[var(--arc-text-secondary)]">
                    {selectedRelease.artist}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRelease(null)}
                aria-label={t.queue.closeQueueView}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const parts = formatCountdownParts(
                releaseTargets[selectedRelease.id] ?? mountBaseMs,
                nowMs,
              );
              return (
                <div className="grid grid-cols-4 gap-2 text-center rounded-2xl bg-[var(--arc-surface-secondary)] p-3 border border-[var(--arc-border-subtle)]">
                  {[
                    ['DAYS', parts.days],
                    ['HRS', parts.hours],
                    ['MIN', parts.minutes],
                    ['SEC', parts.seconds],
                  ].map(([label, val]) => (
                    <div key={label}>
                      <p className="font-mono text-xl font-bold tabular-nums">{val}</p>
                      <p className="text-[10px] font-semibold tracking-wider text-[var(--arc-text-secondary)]">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="space-y-1.5 overflow-y-auto arc-scrollbar">
              {selectedRelease.tracklist.map((name, idx) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs bg-[var(--arc-surface-secondary)]/55"
                >
                  <span className="font-semibold">
                    {idx + 1}. {name}
                  </span>
                  <span className="text-[11px] text-[var(--arc-text-muted)]">Upcoming</span>
                </div>
              ))}
            </div>

            {library && (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => library.toggleFollowArtist(selectedRelease.artist)}
                  className="m3-spring rounded-full border border-[var(--arc-border-strong)] px-4 py-2 text-xs font-bold hover:bg-[var(--arc-surface-secondary)]"
                >
                  {library.isFollowingArtist(selectedRelease.artist)
                    ? t.artists.following
                    : t.artists.follow}
                </button>
                <button
                  type="button"
                  onClick={() => library.togglePresaveRelease(selectedRelease.id)}
                  className="m3-spring rounded-full bg-[var(--md-sys-color-primary)] px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-primary)]"
                >
                  {library.isReleasePresaved(selectedRelease.id)
                    ? t.home.presaved
                    : t.home.presave}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
