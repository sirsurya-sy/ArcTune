'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from '@/context/ThemeContext';
import { LibraryProvider, useLibrary } from '@/context/LibraryContext';
import { PlayerProvider } from '@/context/PlayerContext';
import { AppShell } from '@/components/layout/AppShell';

function PlayerWithLibraryAndShell({ children }: { children: ReactNode }) {
  const { recordPlay } = useLibrary();
  return (
    <PlayerProvider onTrackStarted={recordPlay}>
      <AppShell>{children}</AppShell>
    </PlayerProvider>
  );
}

/** Global client providers wrapping Material You theming, local library, playback state, and persistent AppShell. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LibraryProvider>
        <PlayerWithLibraryAndShell>{children}</PlayerWithLibraryAndShell>
      </LibraryProvider>
    </ThemeProvider>
  );
}
