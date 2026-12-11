import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/page';
import { ThemeProvider } from '@/context/ThemeContext';
import { CURATED_GLOBAL_TRACKS, CURATED_SHELVES } from '@/lib/youtube/seeds';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('ArcTune Home discover page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the Global Discover heading and loads tracks', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          cached: false,
          source: 'curated-fallback',
          data: {
            region: 'US',
            tracks: CURATED_GLOBAL_TRACKS.slice(0, 3),
            shelves: CURATED_SHELVES.slice(0, 1),
            apiKeyConfigured: false,
          },
        }),
        { status: 200 },
      ),
    );

    render(
      <ThemeProvider>
        <HomePage />
      </ThemeProvider>,
    );

    expect(screen.getByRole('heading', { name: /Temukan Musik Global/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText(CURATED_GLOBAL_TRACKS[0].title).length).toBeGreaterThanOrEqual(1);
    });
  });
});
