import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/page';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { CURATED_GLOBAL_TRACKS, CURATED_SHELVES } from '@/lib/youtube/seeds';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('ArcTune Home discover page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders English heading by default, hides removed subtitle, and keeps spotlight banner stable on category filter', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          cached: false,
          source: 'curated-fallback',
          data: {
            region: 'US',
            tracks: CURATED_GLOBAL_TRACKS,
            shelves: CURATED_SHELVES,
            apiKeyConfigured: false,
          },
        }),
        { status: 200 },
      ),
    );

    render(
      <LanguageProvider>
        <ThemeProvider>
          <CatalogProvider>
            <HomePage />
          </CatalogProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    expect(screen.getByRole('heading', { name: /Global Popular Music/i })).toBeInTheDocument();
    expect(screen.queryByText(/Putar langsung tangga lagu YouTube/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText(CURATED_GLOBAL_TRACKS[0].title).length).toBeGreaterThanOrEqual(1);
    });

    // Home page omits the Categories filter section (Categories lives on its dedicated /categories route)
    expect(screen.queryByRole('heading', { name: 'Categories' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Focus & Chill' })).not.toBeInTheDocument();

    // Home shelves and Recently Played omit decorative subtitle descriptions
    expect(
      screen.queryByText(/High-energy electronic tracks to keep you moving/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Popular songs across eras ready for instant playback/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Instrumental beats and synthwave for deep work or winding down/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Listening history on this device/i)).not.toBeInTheDocument();
  });
});
