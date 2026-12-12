'use client';

import { useState } from 'react';

type PlaylistCoverSize = 'xs' | 'sm' | 'md' | 'lg';

const MARK_SIZE_CLASSES: Record<PlaylistCoverSize, string> = {
  xs: 'h-[78%] w-[78%]',
  sm: 'h-[62%] w-[62%]',
  md: 'h-[50%] w-[50%]',
  lg: 'h-[46%] w-[46%]',
};

/** Adaptive ArcTune "A" lettermark vector matching the brand wordmark across Light and Dark modes. */
export function ArcTuneLetterMark({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.5 25.2C10.4 19.6 13.1 13.8 15.8 6.8C18.5 13.8 21.4 19.6 25.5 25.2C22.4 23.2 20.1 22.8 18.6 23.2C18.5 19.1 16.5 15.6 13.2 14.8C11.1 17.6 9.3 21.2 6.5 25.2Z"
        fill="currentColor"
      />
      <path
        d="M15.8 16.2V22.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <ellipse
        cx="14.2"
        cy="23.2"
        rx="2.3"
        ry="1.8"
        transform="rotate(-18 14.2 23.2)"
        fill="currentColor"
      />
    </svg>
  );
}

interface PlaylistCoverProps {
  coverUrl?: string;
  name: string;
  size?: PlaylistCoverSize;
  className?: string;
  decorative?: boolean;
}

/** Playlist artwork renderer showing the user's custom cover or the theme-adaptive ArcTune "A" placeholder. */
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
      className={`relative overflow-hidden bg-gradient-to-br from-[var(--arc-surface-secondary)] to-[var(--arc-surface-inset)] text-[var(--md-sys-color-on-surface)] ${className}`}
      data-cover-state={showImage ? 'custom' : 'placeholder'}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={decorative ? '' : name}
          onError={() => setFailedUrl(coverUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center"
          role={decorative ? undefined : 'img'}
          aria-hidden={decorative ? true : undefined}
          aria-label={decorative ? undefined : name}
        >
          <ArcTuneLetterMark className={MARK_SIZE_CLASSES[size]} />
        </span>
      )}
    </div>
  );
}
