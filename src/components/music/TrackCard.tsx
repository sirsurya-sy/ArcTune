'use client';

import { useEffect, useState } from 'react';
import type { Track } from '@/types/music';
import { useOptionalLanguage } from '@/context/LanguageContext';
import {
  deriveCardColorsFromSeed,
  fetchTrackSeed,
  getCachedTrackSeed,
} from '@/lib/theme/cardPaletteCache';

interface TrackCardProps {
  track: Track;
  isActive?: boolean;
  isPlaying?: boolean;
  priority?: boolean;
  onPlay?: (track: Track) => void;
}

/** Minimalist cover-adapted track card matching the artwork's palette without overlay clutter. */
export function TrackCard({
  track,
  isActive = false,
  isPlaying = false,
  priority = false,
  onPlay,
}: TrackCardProps) {
  const { t } = useOptionalLanguage();
  const [resolvedSeed, setResolvedSeed] = useState<{ trackId: string; hex: string | null }>(() => ({
    trackId: track.id,
    hex: getCachedTrackSeed(track.id),
  }));

  const seedHex =
    resolvedSeed.trackId === track.id ? resolvedSeed.hex : getCachedTrackSeed(track.id);

  useEffect(() => {
    if (getCachedTrackSeed(track.id)) return;
    let cancelled = false;
    void fetchTrackSeed(track.id).then((hex) => {
      if (!cancelled && hex) {
        setResolvedSeed({ trackId: track.id, hex });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [track.id]);

  const cardColors = deriveCardColorsFromSeed(seedHex);

  return (
    <article
      className={`arc-card-hover glisse-squircle glisse-sheen group rounded-[20px] p-2.5 border transition-[background-color,border-color,box-shadow,transform] duration-300 ${
        isActive
          ? 'ring-2 ring-[var(--md-sys-color-primary)] ring-offset-2 ring-offset-[var(--arc-shell)]'
          : ''
      }`}
      style={{
        backgroundColor: cardColors.bg,
        borderColor: isActive ? 'var(--md-sys-color-primary)' : cardColors.border,
        color: '#FFFFFF',
      }}
    >
      <button
        type="button"
        onClick={onPlay ? () => onPlay(track) : undefined}
        aria-label={
          isActive && isPlaying ? t.track.pause(track.title) : t.track.play(track.title)
        }
        aria-pressed={isActive ? true : undefined}
        className="flex h-full w-full flex-col items-center text-center focus-visible:outline-none"
      >
        <div className="glisse-squircle relative aspect-square w-full overflow-hidden rounded-[14px] bg-black/25">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={track.thumbnailUrl}
            alt={track.title}
            width={480}
            height={270}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            className="arc-card-img h-full w-full object-cover scale-[1.36]"
          />
        </div>

        <div className="mt-2.5 w-full min-w-0 px-1 pb-0.5">
          <h3 className="truncate text-[13px] font-bold leading-snug text-white">
            {track.title}
          </h3>
          <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">
            {track.channelTitle}
          </p>
        </div>
      </button>
    </article>
  );
}
