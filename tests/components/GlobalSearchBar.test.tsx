import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalSearchBar } from '@/components/search/GlobalSearchBar';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { saveCachedSearchTracks } from '@/lib/search/searchCache';

describe('GlobalSearchBar quota-saving search & autocomplete', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('uses zero-quota iTunes suggestions while typing and calls YouTube search only on submit, then serves repeats from localStorage cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/music/suggest')) {
        return new Response(
          JSON.stringify({
            ok: true,
            suggestions: [
              {
                key: 'itunes:1',
                title: 'Daft Punk - Instant Crush',
                trackName: 'Instant Crush',
                artist: 'Daft Punk',
                thumbnailUrl: 'https://is1-ssl.mzstatic.com/image/thumb/sample/300x300bb.jpg',
                durationSec: 337,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.startsWith('/api/youtube/search')) {
        return new Response(
          JSON.stringify({
            ok: true,
            cached: false,
            source: 'youtube-api',
            data: {
              query: 'Instant Crush',
              apiKeyConfigured: true,
              mode: 'search',
              tracks: [
                {
                  id: 'a5uQMwRMHcs',
                  title: 'Daft Punk - Instant Crush (Video)',
                  channelTitle: 'DaftPunkVEVO',
                  thumbnailUrl: 'https://i.ytimg.com/vi/a5uQMwRMHcs/hqdefault.jpg',
                  durationSec: 339,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const { container } = render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /Search song/i });
    expect(input).toHaveAttribute('placeholder', 'Search song..');
    expect(screen.getByRole('button', { name: 'Search songs' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Search$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Load Link$/i })).not.toBeInTheDocument();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Instant Crush' } });
    expect(screen.getByRole('button', { name: 'Clear search query' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search songs' })).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/youtube/i);

    // Typing fetches /api/music/suggest (0 YouTube units), NOT /api/youtube/search
    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/music/suggest?q=Instant%20Crush',
          expect.anything(),
        );
        expect(screen.getByText('Free Suggestions')).toBeInTheDocument();
        expect(screen.getByText('Instant Crush')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/youtube/search'))).toBe(false);

    // Explicit submit triggers /api/youtube/search once and persists to localStorage
    fireEvent.submit(input.closest('form')!);
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/youtube/search?q=Instant%20Crush',
        expect.anything(),
      );
      expect(screen.getByText('Daft Punk - Instant Crush (Video)')).toBeInTheDocument();
    });

    // Submitting the same normalized query again uses localStorage cache (no second /api/youtube/search call)
    const ytCallsBefore = fetchSpy.mock.calls.filter(([u]) =>
      String(u).includes('/api/youtube/search'),
    ).length;
    fireEvent.change(input, { target: { value: '  instant crush ' } });
    fireEvent.submit(input.closest('form')!);
    const ytCallsAfter = fetchSpy.mock.calls.filter(([u]) =>
      String(u).includes('/api/youtube/search'),
    ).length;
    expect(ytCallsAfter).toBe(ytCallsBefore);
  });

  it('detects a pasted YouTube URL and resolves track metadata via oEmbed automatically', async () => {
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

    const { container } = render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const input = screen.getByRole('searchbox', { name: /Search song/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'https://youtu.be/FGBhQbmPwH8' } });

    expect(screen.getByText(/Song link ready to load/i)).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/youtube/i);

    await waitFor(
      () => {
        expect(screen.getByText('Daft Punk - One More Time')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );
    expect(screen.getByText('5:20')).toBeInTheDocument();
  });

  it('keeps free suggestions visible and offers an external search link when search quota is exceeded', async () => {
    saveCachedSearchTracks('other query', [
      {
        id: 'K4DyBUG242c',
        title: 'Cartoon, Jéja - On & On (feat. Daniel Levi)',
        channelTitle: 'NoCopyrightSounds',
        thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
        durationSec: 208,
      },
    ]);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/music/suggest')) {
        return new Response(
          JSON.stringify({
            ok: true,
            suggestions: [
              {
                key: 'itunes:2',
                title: 'Coldplay - Yellow',
                trackName: 'Yellow',
                artist: 'Coldplay',
                thumbnailUrl: '',
                durationSec: 266,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: 'YOUTUBE_QUOTA_EXCEEDED',
            message: 'Daily quota reached.',
          },
        }),
        { status: 429 },
      );
    });

    render(
      <LanguageProvider>
        <ThemeProvider>
          <GlobalSearchBar />
        </ThemeProvider>
      </LanguageProvider>,
    );

    const quotaInput = screen.getByRole('searchbox', { name: /Search song/i });
    fireEvent.focus(quotaInput);
    fireEvent.change(quotaInput, { target: { value: 'coldplay yellow' } });

    await waitFor(() => {
      expect(screen.getByText('Yellow')).toBeInTheDocument();
    });

    fireEvent.submit(quotaInput.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Daily quota reached/i);
    });
    expect(screen.getByRole('link', { name: /Open external search/i })).toHaveAttribute(
      'href',
      expect.stringContaining('youtube.com/results?search_query='),
    );
    expect(screen.getByText('Yellow')).toBeInTheDocument();
  });
});
