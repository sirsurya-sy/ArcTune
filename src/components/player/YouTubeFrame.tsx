'use client';

import { useCallback } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface YouTubeFrameProps {
  className?: string;
}

/** Visible dual-deck YouTube IFrame container enforcing >=200x200px minimum policy size with artwork backdrop. */
export function YouTubeFrame({ className = '' }: YouTubeFrameProps) {
  const { attachDeckHost, activeDeck, currentTrack } = usePlayer();
  const { t } = useOptionalLanguage();

  const attachDeck0 = useCallback(
    (el: HTMLElement | null) => {
      attachDeckHost(0, el);
    },
    [attachDeckHost],
  );

  const attachDeck1 = useCallback(
    (el: HTMLElement | null) => {
      attachDeckHost(1, el);
    },
    [attachDeckHost],
  );

  return (
    <div
      data-testid="youtube-player-frame-container"
      className={`glisse-squircle relative overflow-hidden rounded-2xl bg-[var(--arc-media-backdrop)] min-w-[200px] min-h-[200px] ${className}`}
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
      <div
        ref={attachDeck0}
        data-testid="youtube-deck-0"
        aria-hidden={activeDeck !== 0 ? true : undefined}
        className={`absolute inset-0 h-full w-full min-w-[200px] min-h-[200px] transition-opacity duration-700 ${
          activeDeck === 0 ? 'z-10 opacity-100' : 'z-[5] opacity-0 pointer-events-none'
        }`}
      />
      <div
        ref={attachDeck1}
        data-testid="youtube-deck-1"
        aria-hidden={activeDeck !== 1 ? true : undefined}
        className={`absolute inset-0 h-full w-full min-w-[200px] min-h-[200px] transition-opacity duration-700 ${
          activeDeck === 1 ? 'z-10 opacity-100' : 'z-[5] opacity-0 pointer-events-none'
        }`}
      />
      {!currentTrack && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 text-center text-xs text-white/80">
          {t.player.selectTrackPrompt}
        </div>
      )}
    </div>
  );
}
