'use client';

import type { ReactNode } from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LibraryProvider, useLibrary } from '@/context/LibraryContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { PlayerProvider } from '@/context/PlayerContext';
import { UpdateProvider } from '@/context/UpdateContext';
import { AppShell } from '@/components/layout/AppShell';
import { ContentProtectionController } from '@/components/security/ContentProtectionController';

function PlayerWithLibraryAndShell({ children }: { children: ReactNode }) {
  const { recordPlay } = useLibrary();
  return (
    <PlayerProvider onTrackStarted={recordPlay}>
      <AppShell>{children}</AppShell>
    </PlayerProvider>
  );
}

/** Global client providers wrapping i18n, theming, local library, shared catalog, playback state, and shell layout. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <LibraryProvider>
          <CatalogProvider>
            <UpdateProvider>
              <ContentProtectionController />
              <PlayerWithLibraryAndShell>{children}</PlayerWithLibraryAndShell>
            </UpdateProvider>
          </CatalogProvider>
        </LibraryProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
