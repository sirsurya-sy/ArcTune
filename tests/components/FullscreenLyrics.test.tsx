import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/types/music';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { LibraryProvider } from '@/context/LibraryContext';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';

const RADIOHEAD_TRACK: Track = {
  id: 'u5CVsCnxyXg',
  title: 'Radiohead - Let Down (Remastered)',
  channelTitle: 'Radiohead - Topic',
  thumbnailUrl: 'https://i.ytimg.com/vi/u5CVsCnxyXg/hqdefault.jpg',
  durationSec: 299,
};

const WORD_SYNCED_TRACK: Track = {
  id: '3nQNiWdeH2Q',
  title: 'Janji - Heroes Tonight',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
  durationSec: 208,
};

function FullscreenLyricsHarness() {
  const { playTrack, seekTo, currentTrack } = usePlayer();
  const { effectiveSeedColor, setColorSource, setMode, tokens } = useTheme();
  return (
    <div>
      <button type="button" onClick={() => playTrack(RADIOHEAD_TRACK, [RADIOHEAD_TRACK, WORD_SYNCED_TRACK])}>
        Play Track One
      </button>
      <button type="button" onClick={() => playTrack(WORD_SYNCED_TRACK, [RADIOHEAD_TRACK, WORD_SYNCED_TRACK])}>
        Play Track Two
      </button>
      <button type="button" onClick={() => seekTo(14)}>
        Seek 14s
      </button>
      <button type="button" onClick={() => setMode('light')}>
        Enable Light
      </button>
      <button type="button" onClick={() => setColorSource('dynamic')}>
        Enable Follow Cover
      </button>
      <span data-testid="active-song">{currentTrack?.id ?? 'none'}</span>
      <span data-testid="theme-seed">{effectiveSeedColor}</span>
      <span data-testid="theme-lyrics-bg">{tokens.lyricsFullscreenBg}</span>
      <NowPlayingWorkspace />
    </div>
  );
}

describe('FullscreenLyricsModal, vocal timestamp sync, and unified dynamic palette', () => {
  let mockPlayerInstance: Record<string, unknown>;
  let capturedEvents: {
    onReady?: (e: { target: unknown }) => void;
    onStateChange?: (e: { data: number; target: unknown }) => void;
  } = {};

  beforeEach(() => {
    localStorage.clear();
    capturedEvents = {};
    mockPlayerInstance = {
      loadVideoById: vi.fn(),
      cueVideoById: vi.fn(),
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      stopVideo: vi.fn(),
      seekTo: vi.fn(),
      setVolume: vi.fn(),
      mute: vi.fn(),
      unMute: vi.fn(),
      isMuted: () => false,
      getCurrentTime: () => 2,
      getDuration: () => 299,
      getPlayerState: () => 1,
      destroy: vi.fn(),
    };

    window.YT = {
      Player: function MockYT(
        _el: HTMLElement,
        opts: { events?: typeof capturedEvents },
      ) {
        capturedEvents = opts.events ?? {};
        queueMicrotask(() => capturedEvents.onReady?.({ target: mockPlayerInstance }));
        return mockPlayerInstance;
      } as unknown as NonNullable<typeof window.YT>['Player'],
      PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.YT;
  });

  it('opens fullscreen lyrics via portal, syncs line and word highlights on seek, follows dark/light tokens, and closes on Escape', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/youtube/palette') && url.includes(RADIOHEAD_TRACK.id)) {
        return new Response(
          JSON.stringify({
            ok: true,
            source: 'extracted',
            data: {
              videoId: RADIOHEAD_TRACK.id,
              seedHex: '#3B7EA1',
              ambientColors: ['#3B7EA1', '#00ACC1', '#1E3A8A'],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/api/youtube/palette') && url.includes(WORD_SYNCED_TRACK.id)) {
        return new Response(
          JSON.stringify({
            ok: true,
            source: 'extracted',
            data: {
              videoId: WORD_SYNCED_TRACK.id,
              seedHex: '#E040FB',
              ambientColors: ['#E040FB', '#8E24AA', '#FF4081'],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/api/music/lyrics') && url.includes('Radiohead')) {
        return new Response(
          JSON.stringify({
            ok: true,
            data: {
              trackTitle: 'Let Down',
              artist: 'Radiohead',
              synced: true,
              syncMode: 'line',
              lines: [
                { timeSec: 0, text: 'Transport motorways and tramlines' },
                { timeSec: 12, text: 'Clinging onto bottles' },
                { timeSec: 25, text: 'Let down and hanging around' },
              ],
              plainLines: ['Transport motorways and tramlines'],
              source: 'lrclib',
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/api/music/lyrics') && url.includes('Heroes')) {
        return new Response(
          JSON.stringify({
            ok: true,
            data: {
              trackTitle: 'Heroes Tonight',
              artist: 'Janji',
              synced: true,
              syncMode: 'word',
              lines: [
                {
                  timeSec: 0,
                  text: 'We are heroes tonight',
                  words: [
                    { timeSec: 0, text: 'We' },
                    { timeSec: 4, text: 'are' },
                    { timeSec: 10, text: 'heroes' },
                    { timeSec: 13.5, text: 'tonight' },
                  ],
                },
              ],
              plainLines: ['We are heroes tonight'],
              source: 'lrclib',
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <ThemeProvider>
        <LibraryProvider>
          <PlayerProvider>
            <FullscreenLyricsHarness />
          </PlayerProvider>
        </LibraryProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Track One' }));
    act(() => {
      capturedEvents.onStateChange?.({ data: 1, target: mockPlayerInstance });
    });

    // Follow Cover Art defaults to OFF -> accent stays #FA243C until enabled
    expect(screen.getByTestId('theme-seed')).toHaveTextContent('#FA243C');
    fireEvent.click(screen.getByRole('button', { name: 'Enable Follow Cover' }));

    await waitFor(() => {
      expect(screen.getByTestId('theme-seed')).toHaveTextContent('#3B7EA1');
      expect(screen.getByTestId('lyrics-preview-card')).toHaveTextContent('Transport motorways and tramlines');
    });

    // Lyrics preview uses the single CSS custom property source of truth and expands via flex-1 without pill background
    const previewCard = screen.getByTestId('lyrics-preview-card');
    expect(previewCard.style.backgroundColor).toBe('var(--arc-lyrics-bg)');
    expect(previewCard.className).toContain('min-h-[168px]');
    expect(previewCard.className).toContain('flex-1');

    // Open Fullscreen Lyrics and verify it mounts as a full-viewport dialog on document.body with dynamic ambient layers
    fireEvent.click(screen.getByTestId('expand-lyrics-button'));
    const fsDialog = screen.getByTestId('fullscreen-lyrics-view');
    expect(fsDialog.parentElement).toBe(document.body);
    expect(screen.queryByTestId('fullscreen-lyrics-sync-badge')).toBeNull();
    const ambientBackdrop = screen.getByTestId('fullscreen-ambient-backdrop');
    expect(ambientBackdrop.querySelectorAll('.arc-ambient-orb')).toHaveLength(4);
    expect(ambientBackdrop.getAttribute('data-ambient-palette')).toBe('#3B7EA1,#00ACC1,#1E3A8A');

    // Seek updates active line accurately without a background pill box
    fireEvent.click(screen.getByRole('button', { name: 'Seek 14s' }));
    await waitFor(() => {
      const activeLine = within(fsDialog)
        .getAllByRole('button')
        .find((btn) => btn.getAttribute('data-active-lyric') === 'true');
      expect(activeLine).toHaveTextContent('Clinging onto bottles');
      expect(activeLine?.style.backgroundColor).toBe('transparent');
    });

    // Switching to light mode updates theme tokens immediately without unmounting fullscreen view
    const darkBg = screen.getByTestId('theme-lyrics-bg').textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Enable Light' }));
    await waitFor(() => {
      expect(document.documentElement.dataset.themeMode).toBe('light');
      expect(screen.getByTestId('theme-lyrics-bg').textContent).not.toBe(darkBg);
    });

    // Switching tracks updates dynamic accent seed & smoothly updates ambient triad colors on the background layer
    fireEvent.click(screen.getByRole('button', { name: 'Play Track Two' }));
    await waitFor(() => {
      expect(screen.getByTestId('theme-seed')).toHaveTextContent('#E040FB');
      expect(within(fsDialog).getByText('We')).toBeInTheDocument();
      expect(screen.getByTestId('fullscreen-ambient-backdrop').getAttribute('data-ambient-palette')).toBe(
        '#E040FB,#8E24AA,#FF4081',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Seek 14s' }));
    await waitFor(() => {
      const activeWord = fsDialog.querySelector('[data-word-active="true"]');
      expect(activeWord).toHaveTextContent('tonight');
    });

    // Escape key closes Fullscreen Lyrics cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('fullscreen-lyrics-view')).not.toBeInTheDocument();
  });
});
