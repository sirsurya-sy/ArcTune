'use client';

import { usePlayer } from '@/context/PlayerContext';

interface YouTubeFrameProps {
  className?: string;
}

/** Visible official YouTube IFrame container enforcing the >=200x200px minimum policy size. */
export function YouTubeFrame({ className = '' }: YouTubeFrameProps) {
  const { attachPlayerHost, currentTrack } = usePlayer();

  return (
    <div
      data-testid="youtube-player-frame-container"
      className={`relative overflow-hidden rounded-2xl bg-black min-w-[200px] min-h-[200px] ${className}`}
    >
      <div ref={attachPlayerHost} className="h-full w-full min-w-[200px] min-h-[200px]" />
      {!currentTrack && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-white/75">
          Pilih lagu untuk memutar lewat player resmi YouTube.
        </div>
      )}
    </div>
  );
}
