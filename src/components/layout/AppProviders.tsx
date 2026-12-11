'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from '@/context/ThemeContext';
import { LibraryProvider, useLibrary } from '@/context/LibraryContext';
import { PlayerProvider } from '@/context/PlayerContext';

function PlayerWithLibraryHistory({ children }: { children: ReactNode }) {
  const { recordPlay } = useLibrary();
  return <PlayerProvider onTrackStarted={recordPlay}>{children}</PlayerProvider>;
}

/** Global client providers wrapping Material You theming, local library, and YouTube playback state. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LibraryProvider>
        <PlayerWithLibraryHistory>{children}</PlayerWithLibraryHistory>
      </LibraryProvider>
    </ThemeProvider>
  );
}
