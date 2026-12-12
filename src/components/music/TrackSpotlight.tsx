'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Track } from '@/types/music';

interface TrackSpotlightProps {
  tracks: readonly Track[];
  activeTrackId?: string;
  isPlaying?: boolean;
  onPlay?: (track: Track) => void;
}

/**
 * Presentation-only layered cover spotlight showcasing up to 5 real chart tracks
 * with WCAG-compliant scrim contrast, Play/Pause control, and keyboard-accessible focus buttons.
 */
export function TrackSpotlight({
  tracks,
  activeTrackId,
  isPlaying = false,
  onPlay,
}: TrackSpotlightProps) {
  const featured = tracks.slice(0, 5);
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (featured.length === 0) return null;

  const safeIndex = selectedIndex < featured.length ? selectedIndex : 0;
  const centerTrack = featured[safeIndex];
  const centerActive = activeTrackId === centerTrack.id;
  const centerPlaying = Boolean(centerActive && isPlaying);

  const leftFar = featured.length >= 5 ? featured[(safeIndex - 2 + featured.length) % featured.length] : null;
  const leftNear = featured.length >= 3 ? featured[(safeIndex - 1 + featured.length) % featured.length] : null;
  const rightNear = featured.length >= 2 ? featured[(safeIndex + 1) % featured.length] : null;
  const rightFar = featured.length >= 5 ? featured[(safeIndex + 2) % featured.length] : null;

  const stepPrev = () => setSelectedIndex((safeIndex - 1 + featured.length) % featured.length);
  const stepNext = () => setSelectedIndex((safeIndex + 1) % featured.length);

  return (
    <div className="relative flex items-center justify-center py-2 overflow-hidden">
      <div className="relative flex items-center justify-center w-full max-w-4xl h-[240px] sm:h-[276px]">
        {/* Far-left layer */}
        {leftFar && (
          <button
            type="button"
            onClick={() => setSelectedIndex((safeIndex - 2 + featured.length) % featured.length)}
            aria-label={`Lihat sorotan ${leftFar.title}`}
            className="hidden md:block absolute left-4 lg:left-8 z-0 h-[176px] w-[176px] overflow-hidden rounded-[20px] border border-[var(--arc-border-subtle)] opacity-45 hover:opacity-70 transition-all duration-300"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={leftFar.thumbnailUrl}
              alt=""
              width={320}
              height={180}
              className="h-full w-full object-cover scale-[1.36]"
            />
            <span className="absolute inset-0 bg-black/40" aria-hidden="true" />
          </button>
        )}

        {/* Near-left layer */}
        {leftNear && (
          <button
            type="button"
            onClick={stepPrev}
            aria-label={`Lihat sorotan ${leftNear.title}`}
            className="hidden sm:block absolute left-8 md:left-24 lg:left-28 z-10 h-[214px] w-[214px] overflow-hidden rounded-[22px] border border-[var(--arc-border-subtle)] opacity-75 hover:opacity-95 transition-all duration-300 shadow-lg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={leftNear.thumbnailUrl}
              alt=""
              width={320}
              height={180}
              className="h-full w-full object-cover scale-[1.36]"
            />
            <span className="absolute inset-0 bg-black/35" aria-hidden="true" />
          </button>
        )}

        {/* Subtle accent aura behind active center card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-52 w-52 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--md-sys-color-primary)' }}
        />

        {/* Center active showcase card */}
        <div className="relative z-20 h-[236px] w-[236px] sm:h-[268px] sm:w-[276px] overflow-hidden rounded-[26px] border border-white/15 bg-[var(--md-sys-color-surface-container-lowest)] shadow-[0_24px_56px_-18px_rgba(0,0,0,0.85)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={centerTrack.thumbnailUrl}
            alt={centerTrack.title}
            width={480}
            height={270}
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-cover scale-[1.36] transition-transform duration-500"
          />

          <div
            className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/65 to-black/15"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm sm:text-base font-bold leading-snug text-white">
                {centerTrack.title}
              </p>
              <p className="mt-1 truncate text-xs text-white/85">{centerTrack.channelTitle}</p>
            </div>

            {onPlay && (
              <button
                type="button"
                onClick={() => onPlay(centerTrack)}
                aria-label={
                  centerPlaying ? `Jeda sorotan ${centerTrack.title}` : `Putar sorotan ${centerTrack.title}`
                }
                aria-pressed={centerPlaying}
                data-playing={centerPlaying ? 'true' : 'false'}
                className="m3-play-morph flex h-12 w-12 shrink-0 items-center justify-center shadow-lg active:scale-95"
                style={{
                  backgroundColor: 'var(--md-sys-color-primary)',
                  color: 'var(--md-sys-color-on-primary)',
                }}
              >
                {centerPlaying ? (
                  <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Near-right layer */}
        {rightNear && (
          <button
            type="button"
            onClick={stepNext}
            aria-label={`Lihat sorotan ${rightNear.title}`}
            className="hidden sm:block absolute right-8 md:right-24 lg:right-28 z-10 h-[214px] w-[214px] overflow-hidden rounded-[22px] border border-[var(--arc-border-subtle)] opacity-75 hover:opacity-95 transition-all duration-300 shadow-lg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={rightNear.thumbnailUrl}
              alt=""
              width={320}
              height={180}
              className="h-full w-full object-cover scale-[1.36]"
            />
            <span className="absolute inset-0 bg-black/35" aria-hidden="true" />
          </button>
        )}

        {/* Far-right layer */}
        {rightFar && (
          <button
            type="button"
            onClick={() => setSelectedIndex((safeIndex + 2) % featured.length)}
            aria-label={`Lihat sorotan ${rightFar.title}`}
            className="hidden md:block absolute right-4 lg:right-8 z-0 h-[176px] w-[176px] overflow-hidden rounded-[20px] border border-[var(--arc-border-subtle)] opacity-45 hover:opacity-70 transition-all duration-300"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={rightFar.thumbnailUrl}
              alt=""
              width={320}
              height={180}
              className="h-full w-full object-cover scale-[1.36]"
            />
            <span className="absolute inset-0 bg-black/40" aria-hidden="true" />
          </button>
        )}

        {/* Step Controls for small/keyboard navigation */}
        {featured.length > 1 && (
          <>
            <button
              type="button"
              onClick={stepPrev}
              aria-label="Sorotan sebelumnya"
              className="m3-state-layer absolute top-1/2 -translate-y-1/2 left-0 sm:left-2 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--arc-card-elevated)]/95 border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] shadow-md"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={stepNext}
              aria-label="Sorotan berikutnya"
              className="m3-state-layer absolute top-1/2 -translate-y-1/2 right-0 sm:right-2 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--arc-card-elevated)]/95 border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] shadow-md"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
