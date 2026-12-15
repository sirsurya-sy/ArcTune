import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/page';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { GlobalSearchBar } from '@/components/search/GlobalSearchBar';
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
            region: 'GLOBAL',
            marketLabel: 'Global (US, UK, JP, KR)',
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
            <GlobalSearchBar />
            <HomePage />
          </CatalogProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Worldwave' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Wave' })).toBeInTheDocument();
    expect(screen.queryByTestId('active-market-origin')).not.toBeInTheDocument();
    expect(screen.queryByText(/YouTube Trends/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Global' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Indonesia' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'United States' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Japan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'South Korea' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'United Kingdom' })).not.toBeInTheDocument();
    expect(screen.getByTestId('search-border-beam')).toBeInTheDocument();
    expect(screen.queryByText(/Putar langsung tangga lagu YouTube/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Global Airplay/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText(CURATED_GLOBAL_TRACKS[0].title).length).toBeGreaterThanOrEqual(1);
    });

    // Spotlight banner must NOT display the top 10 My Wave cards
    const activeBannerImg = document.querySelector('[data-spotlight-active="true"] img');
    const top10Ids = new Set(CURATED_GLOBAL_TRACKS.slice(0, 10).map((item) => item.id));
    const activeBannerTitle = activeBannerImg?.getAttribute('alt') ?? '';
    expect(
      CURATED_GLOBAL_TRACKS.slice(0, 10).some((item) => top10Ids.has(item.id) && item.title === activeBannerTitle),
    ).toBe(false);

    // Containerless View All button & Top Artist cards in Following Feed
    const viewAllBtn = screen.getByTestId('view-all-tracks-button');
    expect(viewAllBtn.className).not.toContain('border-[var(--arc-border-subtle)]');
    expect(screen.getByTestId('following-top-artists-grid')).toBeInTheDocument();

    // Removed 4 subtitle/hint texts & Categories section
    expect(screen.queryByRole('heading', { name: 'Categories' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Focus & Chill' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Countdown pages/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Personalized mixes shaped by your listening taste/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Fresh editorial releases curated every Friday/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Follow artists from Artists or Now Playing/i)).not.toBeInTheDocument();

    // Home shelves omit legacy hardcoded subtitle descriptions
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
