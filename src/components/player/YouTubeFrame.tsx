'use client';

import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface YouTubeFrameProps {
  className?: string;
}

/** Visible official YouTube IFrame container enforcing the >=200x200px minimum policy size with artwork continuity backdrop. */
export function YouTubeFrame({ className = '' }: YouTubeFrameProps) {
  const { attachPlayerHost, currentTrack } = usePlayer();
  const { t } = useOptionalLanguage();

  return (
    <div
      data-testid="youtube-player-frame-container"
      className={`relative overflow-hidden rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] min-w-[200px] min-h-[200px] ${className}`}
    >
      {currentTrack && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentTrack.thumbnailUrl}
            alt=""
            width={320}
            height={180}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 opacity-45"
          />
          <div className="pointer-events-none absolute inset-0 bg-black/50" aria-hidden="true" />
        </>
      )}
      <div ref={attachPlayerHost} className="relative z-10 h-full w-full min-w-[200px] min-h-[200px]" />
      {!currentTrack && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 text-center text-xs text-white/80">
          {t.player.selectTrackPrompt}
        </div>
      )}
    </div>
  );
}
