import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SearchPage from '@/app/search/page';
import { ThemeProvider } from '@/context/ThemeContext';

vi.mock('next/navigation', () => ({
  usePathname: () => '/search',
}));

describe('SearchPage vertical slice', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects a pasted YouTube URL and renders resolved track results', async () => {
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
      <ThemeProvider>
        <SearchPage />
      </ThemeProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /cari lagu atau tempel url youtube/i });
    fireEvent.change(input, { target: { value: 'https://youtu.be/FGBhQbmPwH8' } });

    expect(screen.getByText(/Tautan video YouTube siap dimuat/i)).toBeInTheDocument();

    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByText('Daft Punk - One More Time')).toBeInTheDocument();
    });
    expect(screen.getByText('5:20')).toBeInTheDocument();
  });

  it('shows an informative error state when search API fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: 'YOUTUBE_QUOTA_EXCEEDED',
            message: 'Kuota harian YouTube penuh.',
          },
        }),
        { status: 429 },
      ),
    );

    render(
      <ThemeProvider>
        <SearchPage />
      </ThemeProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /cari lagu atau tempel url youtube/i });
    fireEvent.change(input, { target: { value: 'coldplay' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Kuota harian YouTube penuh/i);
    });
  });
});
