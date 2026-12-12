import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GlobalSearchBar } from '@/components/search/GlobalSearchBar';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';

describe('GlobalSearchBar live preview', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('displays instant search results as the user types without pressing Enter', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          cached: false,
          source: 'youtube-api',
          data: {
            query: 'Blinding Lights',
            apiKeyConfigured: true,
            mode: 'search',
            tracks: [
              {
                id: '4NRXx6U8ABQ',
                title: 'The Weeknd - Blinding Lights',
                channelTitle: 'TheWeekndVEVO',
                thumbnailUrl: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg',
                durationSec: 202,
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );

    render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /Search songs, artists/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Blinding Lights' } });

    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/youtube/search?q=Blinding%20Lights',
          expect.anything(),
        );
        expect(screen.getByText('The Weeknd - Blinding Lights')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );
  });

  it('detects a pasted YouTube URL and resolves track metadata via oEmbed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          cached: false,
          source: 'oembed',
          data: {
            query: 'https://youtu.be/FGBhQbmPwH8',
            apiKeyConfigured: false,
            mode: 'url-video',
            tracks: [
              {
                id: 'FGBhQbmPwH8',
                title: 'Daft Punk - One More Time',
                channelTitle: 'Daft Punk',
                thumbnailUrl: 'https://i.ytimg.com/vi/FGBhQbmPwH8/hqdefault.jpg',
                durationSec: 320,
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );

    render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /Search songs, artists/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'https://youtu.be/FGBhQbmPwH8' } });

    expect(screen.getByText(/YouTube video link ready to load/i)).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText('Daft Punk - One More Time')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );
    expect(screen.getByText('5:20')).toBeInTheDocument();
  });

  it('shows an error alert when search fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: 'YOUTUBE_QUOTA_EXCEEDED',
            message: 'Daily quota reached.',
          },
        }),
        { status: 429 },
      ),
    );

    render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /Search songs, artists/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'coldplay' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Daily quota reached/i);
    });
  });
});
