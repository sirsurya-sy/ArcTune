'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  deriveCardColorsFromSeed,
  fetchTrackSeed,
  getCachedTrackSeed,
} from '@/lib/theme/cardPaletteCache';

interface CoverMediaCardProps {
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt?: string;
  seedTrackId?: string;
  ariaLabel: string;
  ariaPressed?: boolean;
  isActive?: boolean;
  priority?: boolean;
  onClick?: () => void;
  footer?: ReactNode;
}

/** Shared minimalist cover-tinted vertical square card used by Categories, Home shelves, and Artists. */
export function CoverMediaCard({
  title,
  subtitle,
  imageUrl,
  imageAlt = '',
  seedTrackId,
  ariaLabel,
  ariaPressed,
  isActive = false,
  priority = false,
  onClick,
  footer,
}: CoverMediaCardProps) {
  const [resolvedSeed, setResolvedSeed] = useState<{ trackId: string; hex: string | null }>(() => ({
    trackId: seedTrackId ?? '',
    hex: seedTrackId ? getCachedTrackSeed(seedTrackId) : null,
  }));

  const cachedSeed = seedTrackId ? getCachedTrackSeed(seedTrackId) : null;
  const seedHex =
    seedTrackId && resolvedSeed.trackId === seedTrackId ? resolvedSeed.hex ?? cachedSeed : cachedSeed;

  useEffect(() => {
    if (!seedTrackId || getCachedTrackSeed(seedTrackId)) return;
    let cancelled = false;
    void fetchTrackSeed(seedTrackId).then((hex) => {
      if (!cancelled && hex) {
        setResolvedSeed({ trackId: seedTrackId, hex });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [seedTrackId]);

  const cardColors = deriveCardColorsFromSeed(seedHex);

  return (
    <article
      className={`arc-card-hover glisse-sheen group flex flex-col justify-between rounded-[20px] p-2.5 border transition-[background-color,border-color,box-shadow,transform] duration-300 ${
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
        onClick={onClick}
        aria-label={ariaLabel}
        aria-pressed={ariaPressed}
        className="flex w-full flex-col items-center text-center focus-visible:outline-none"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-black/25">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={imageAlt}
            width={480}
            height={270}
            draggable={false}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            className="arc-card-img h-full w-full object-cover scale-[1.36]"
          />
        </div>

        <div className="mt-2.5 w-full min-w-0 px-1 pb-0.5">
          <h3 className="truncate text-[13px] font-bold leading-snug text-white">{title}</h3>
          <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">{subtitle}</p>
        </div>
      </button>
      {footer ? <div className="mt-2 pt-2 border-t border-white/15">{footer}</div> : null}
    </article>
  );
}
