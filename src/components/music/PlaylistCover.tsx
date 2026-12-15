'use client';

import { useState } from 'react';
import { useOptionalTheme } from '@/context/ThemeContext';

type PlaylistCoverSize = 'xs' | 'sm' | 'md' | 'lg';

const MARK_SIZE_CLASSES: Record<PlaylistCoverSize, string> = {
  xs: 'h-[78%] w-[78%]',
  sm: 'h-[64%] w-[64%]',
  md: 'h-[52%] w-[52%]',
  lg: 'h-[48%] w-[48%]',
};

/** Theme-adaptive ArcTune "A" logo mark rendered from the official black/white SVG assets. */
export function ArcTuneLetterMark({
  className = 'h-12 w-12',
  alt = '',
}: {
  className?: string;
  alt?: string;
}) {
  const theme = useOptionalTheme();
  const mode = theme?.settings.mode ?? 'light';
  const src = mode === 'dark' ? '/brand/arctune-mark-dark.svg' : '/brand/arctune-mark-light.svg';

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={225}
      height={187}
      draggable={false}
      aria-hidden={alt ? undefined : true}
      className={`object-contain select-none ${className}`}
    />
  );
}

interface PlaylistCoverProps {
  coverUrl?: string;
  name: string;
  size?: PlaylistCoverSize;
  className?: string;
  decorative?: boolean;
}

/** Playlist artwork renderer showing the user's custom cover or the theme-adaptive ArcTune "A" SVG placeholder. */
export function PlaylistCover({
  coverUrl,
  name,
  size = 'md',
  className = '',
  decorative = false,
}: PlaylistCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(coverUrl && failedUrl !== coverUrl);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[var(--arc-surface-secondary)] to-[var(--arc-surface-inset)] ${className}`}
      data-cover-state={showImage ? 'custom' : 'placeholder'}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={decorative ? '' : name}
          draggable={false}
          onError={() => setFailedUrl(coverUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <ArcTuneLetterMark
            className={MARK_SIZE_CLASSES[size]}
            alt={decorative ? '' : name}
          />
        </span>
      )}
    </div>
  );
}
