import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/types/music';
import { AppProviders } from '@/components/layout/AppProviders';
import { usePlayer } from '@/context/PlayerContext';
import { YouTubeFrame } from '@/components/player/YouTubeFrame';
import { ThemeProvider } from '@/context/ThemeContext';
import { PlayerProvider } from '@/context/PlayerContext';
import { useState } from 'react';

let mockPathname = '/search';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

const TRACK_A: Track = {
  id: 'K4DyBUG242c',
  title: 'Cartoon - On & On',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
  durationSec: 208,
};

function SimulatedRoutePages() {
  const { playTrack, isPlaying, currentTrack } = usePlayer();
  const [route, setRoute] = useState<'/search' | '/' | '/library'>('/search');

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          mockPathname = '/';
          setRoute('/');
        }}
      >
        Pindah ke Beranda
      </button>
      <button
        type="button"
        onClick={() => {
          mockPathname = '/library';
          setRoute('/library');
        }}
      >
        Pindah ke Library
      </button>
      <span data-testid="route-name">{route}</span>
      <span data-testid="playing-state">{isPlaying ? 'playing' : 'paused'}</span>
      <span data-testid="track-title">{currentTrack?.title ?? 'none'}</span>
      {route === '/search' && (
        <button type="button" onClick={() => playTrack(TRACK_A)}>
          Putar dari Pencarian
        </button>
      )}
    </div>
  );
}

function RemountingHostHarness() {
  const { playTrack, togglePlayPause, isPlaying } = usePlayer();
  const [hostKey, setHostKey] = useState(1);

  return (
    <div>
      <button type="button" onClick={() => playTrack(TRACK_A)}>
        Start Track
      </button>
      <button type="button" onClick={() => setHostKey((k) => k + 1)}>
        Swap Host
      </button>
      <button type="button" onClick={togglePlayPause}>
        Toggle Play
      </button>
      <span data-testid="remount-playing">{isPlaying ? 'playing' : 'paused'}</span>
      <div key={hostKey}>
        <YouTubeFrame />
      </div>
    </div>
  );
}

describe('Persistent playback across navigation & host changes (Bug Reproduction)', () => {
  let playerConstructCount = 0;
  let lastPlayerEvents: {
    onReady?: (e: { target: unknown }) => void;
    onStateChange?: (e: { data: number; target: unknown }) => void;
  } = {};
  const playSpy = vi.fn();
  const pauseSpy = vi.fn();
  const destroySpy = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    mockPathname = '/search';
    playerConstructCount = 0;
    lastPlayerEvents = {};
    playSpy.mockClear();
    pauseSpy.mockClear();
    destroySpy.mockClear();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/youtube/discover')) {
        return new Response(
          JSON.stringify({
            ok: true,
            cached: false,
            source: 'curated-fallback',
            data: { region: 'US', tracks: [], shelves: [], apiKeyConfigured: false },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true, data: { seedHex: '#00B8D4' } }), { status: 200 });
    });

    window.YT = {
      Player: function MockYTPlayer(
        _el: HTMLElement,
        opts: { events?: typeof lastPlayerEvents },
      ) {
        playerConstructCount += 1;
        lastPlayerEvents = opts.events ?? {};
        const instance = {
          loadVideoById: vi.fn(),
          cueVideoById: vi.fn(),
          playVideo: () => {
            playSpy();
            lastPlayerEvents.onStateChange?.({ data: 1, target: instance });
          },
          pauseVideo: () => {
            pauseSpy();
            lastPlayerEvents.onStateChange?.({ data: 2, target: instance });
          },
          stopVideo: vi.fn(),
          seekTo: vi.fn(),
          setVolume: vi.fn(),
          mute: vi.fn(),
          unMute: vi.fn(),
          isMuted: () => false,
          getCurrentTime: () => 5,
          getDuration: () => 208,
          getPlayerState: () => 1,
          destroy: destroySpy,
        };
        queueMicrotask(() => lastPlayerEvents.onReady?.({ target: instance }));
        return instance;
      } as unknown as NonNullable<typeof window.YT>['Player'],
      PlayerState: {
        UNSTARTED: -1,
        ENDED: 0,
        PLAYING: 1,
        PAUSED: 2,
        BUFFERING: 3,
        CUED: 5,
      },
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.YT;
  });

  it('keeps AppShell player alive inside AppProviders without destroying or pausing on route change', async () => {
    render(
      <AppProviders>
        <SimulatedRoutePages />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Putar dari Pencarian' }));

    await waitFor(() => {
      expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    });
    expect(playerConstructCount).toBe(1);
    expect(screen.getByTestId('youtube-player-frame-container')).toBeInTheDocument();

    // Navigate from /search -> / -> /library
    fireEvent.click(screen.getByRole('button', { name: 'Pindah ke Beranda' }));
    expect(screen.getByTestId('route-name')).toHaveTextContent('/');
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');

    fireEvent.click(screen.getByRole('button', { name: 'Pindah ke Library' }));
    expect(screen.getByTestId('route-name')).toHaveTextContent('/library');
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    expect(destroySpy).not.toHaveBeenCalled();
    expect(playerConstructCount).toBe(1);

    // Pause and resume via PlayerBar still works smoothly after navigating
    fireEvent.click(screen.getByRole('button', { name: 'Pause track' }));
    await waitFor(() => {
      expect(pauseSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('playing-state')).toHaveTextContent('paused');

    fireEvent.click(screen.getByRole('button', { name: 'Play track' }));
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
  });

  it('recreates YT.Player cleanly if the host DOM element is ever replaced', async () => {
    render(
      <ThemeProvider>
        <PlayerProvider>
          <RemountingHostHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Track' }));
    await waitFor(() => {
      expect(screen.getByTestId('remount-playing')).toHaveTextContent('playing');
    });
    expect(playerConstructCount).toBe(1);

    // Force host container remount
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Swap Host' }));
    });

    await waitFor(() => {
      expect(destroySpy).toHaveBeenCalledTimes(1);
      expect(playerConstructCount).toBe(2);
    });

    // Toggle play/pause on the newly mounted player works cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Play' }));
    await waitFor(() => {
      expect(pauseSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('remount-playing')).toHaveTextContent('paused');
  });

  it('hides and shows the right Now Playing sidebar without recreating or pausing YT.Player and persists preference', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('1280px'),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <AppProviders>
        <SimulatedRoutePages />
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Putar dari Pencarian' }));
    await waitFor(() => {
      expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    });
    expect(playerConstructCount).toBe(1);

    const toggleBtn = screen.getByTestId('desktop-right-panel-toggle');
    const searchSection = screen.getByTestId('header-search-section');
    const panel = document.getElementById('arctune-right-panel');
    expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    expect(searchSection).toHaveAttribute('data-search-align', 'center');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(toggleBtn).toHaveAttribute('title', 'Show Now Playing panel');

    // Expand panel while music plays
    fireEvent.click(toggleBtn);
    expect(panel).toHaveAttribute('data-panel-state', 'expanded');
    expect(searchSection).toHaveAttribute('data-search-align', 'start');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(toggleBtn).toHaveAttribute('title', 'Hide Now Playing panel');

    // Playback, track info, and YT.Player instance stay untouched
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    expect(screen.getByTestId('track-title')).toHaveTextContent('Cartoon - On & On');
    expect(destroySpy).not.toHaveBeenCalled();
    expect(playerConstructCount).toBe(1);

    // Route change keeps open panel within the same session and music running
    fireEvent.click(screen.getByRole('button', { name: 'Pindah ke Library' }));
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    expect(panel).toHaveAttribute('data-panel-state', 'expanded');

    // Collapse panel cleanly again without tearing down player
    fireEvent.click(toggleBtn);
    expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    expect(searchSection).toHaveAttribute('data-search-align', 'center');
    expect(screen.getByTestId('playing-state')).toHaveTextContent('playing');
    expect(destroySpy).not.toHaveBeenCalled();
    expect(playerConstructCount).toBe(1);
  });
});
