import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/types/music';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { PlayerBar } from '@/components/player/PlayerBar';
import { NowPlayingWorkspace } from '@/components/player/NowPlayingWorkspace';

const SAMPLE_TRACKS: Track[] = [
  {
    id: 'K4DyBUG242c',
    title: 'Cartoon - On & On',
    channelTitle: 'NoCopyrightSounds',
    thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
    durationSec: 208,
  },
  {
    id: '3nQNiWdeH2Q',
    title: 'Janji - Heroes Tonight',
    channelTitle: 'NoCopyrightSounds',
    thumbnailUrl: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
    durationSec: 208,
  },
];

function PlayerTestHarness() {
  const { playTrack, currentTrack } = usePlayer();
  const { effectiveSeedColor } = useTheme();

  return (
    <div>
      <button type="button" onClick={() => playTrack(SAMPLE_TRACKS[0], SAMPLE_TRACKS)}>
        Mulai Putar
      </button>
      <input aria-label="Kolom teks uji" type="text" />
      <span data-testid="active-track">{currentTrack?.title ?? 'none'}</span>
      <span data-testid="seed-color">{effectiveSeedColor}</span>
      <NowPlayingWorkspace />
      <PlayerBar onOpenSheet={() => {}} isSheetOpen={false} />
    </div>
  );
}

describe('PlayerBar & Dynamic Material You sync', () => {
  const playVideoMock = vi.fn();
  const pauseVideoMock = vi.fn();
  let capturedEvents: {
    onReady?: (e: { target: unknown }) => void;
    onStateChange?: (e: { data: number; target: unknown }) => void;
    onError?: (e: { data: number; target: unknown }) => void;
  } = {};
  let mockPlayerInstance: {
    getDuration: () => number;
    setVolume: () => void;
    mute: () => void;
    unMute: () => void;
    playVideo: () => void;
    pauseVideo: () => void;
    [key: string]: unknown;
  };

  beforeEach(() => {
    localStorage.clear();
    playVideoMock.mockClear();
    pauseVideoMock.mockClear();
    capturedEvents = {};

    mockPlayerInstance = {
      loadVideoById: vi.fn(),
      cueVideoById: vi.fn(),
      playVideo: playVideoMock,
      pauseVideo: pauseVideoMock,
      stopVideo: vi.fn(),
      seekTo: vi.fn(),
      setVolume: vi.fn(),
      mute: vi.fn(),
      unMute: vi.fn(),
      isMuted: () => false,
      getCurrentTime: () => 12,
      getDuration: () => 208,
      getPlayerState: () => 1,
      destroy: vi.fn(),
    };

    window.YT = {
      Player: function MockYTPlayer(
        _el: HTMLElement,
        opts: { events?: typeof capturedEvents },
      ) {
        capturedEvents = opts.events ?? {};
        queueMicrotask(() => capturedEvents.onReady?.({ target: mockPlayerInstance }));
        return mockPlayerInstance;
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

  it('mounts compliant >=200x200 player container, updates Material You palette, and handles embed errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/youtube/palette')) {
        return new Response(
          JSON.stringify({
            ok: true,
            source: 'extracted',
            data: { videoId: 'K4DyBUG242c', seedHex: '#EC407A' },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <ThemeProvider>
        <PlayerProvider>
          <PlayerTestHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mulai Putar' }));

    await waitFor(() => {
      expect(screen.getByTestId('active-track')).toHaveTextContent('Cartoon - On & On');
    });

    await waitFor(() => {
      expect(screen.getByTestId('seed-color')).toHaveTextContent('#EC407A');
    });

    const ytContainer = screen.getByTestId('youtube-player-frame-container');
    expect(ytContainer.className).toContain('min-w-[200px]');
    expect(ytContainer.className).toContain('min-h-[200px]');

    // Once onReady/PLAYING fires, loading text is gone and artist channel is shown
    act(() => {
      capturedEvents.onStateChange?.({ data: 1, target: mockPlayerInstance });
    });
    expect(screen.queryByText(/Memuat stream YouTube/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    const controlsRegion = screen.getByRole('region', { name: 'Music player controls' });
    expect(within(controlsRegion).getByText('NoCopyrightSounds')).toBeInTheDocument();

    // Simulate Space key inside input (must NOT toggle pause) vs outside input
    const testInput = screen.getByRole('textbox', { name: 'Kolom teks uji' });
    testInput.focus();
    fireEvent.keyDown(testInput, { key: ' ', code: 'Space' });
    expect(pauseVideoMock).not.toHaveBeenCalled();

    const pauseButton = screen.getByRole('button', { name: 'Pause track' });
    expect(pauseButton).toHaveAttribute('data-playing', 'true');
    expect(pauseButton).toHaveAttribute('aria-pressed', 'true');
    expect(pauseButton.className).toContain('m3-play-morph');
    expect(pauseButton.className).not.toContain('rounded-full');

    fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    expect(pauseVideoMock).toHaveBeenCalledTimes(1);

    const resumeButton = screen.getByRole('button', { name: 'Play track' });
    expect(resumeButton).toHaveAttribute('data-playing', 'false');
    expect(resumeButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(resumeButton);
    expect(playVideoMock).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause track' })).toHaveAttribute('data-playing', 'true');

    // Simulate natural ENDED event -> must automatically advance to next song instead of stopping
    act(() => {
      capturedEvents.onStateChange?.({ data: 0, target: mockPlayerInstance });
    });
    await waitFor(() => {
      expect(screen.getByTestId('active-track')).toHaveTextContent('Janji - Heroes Tonight');
    });

    // Simulate embed blocked error 150 on track 2 -> wraps safely to track 1 & shows warning notice
    act(() => {
      capturedEvents.onError?.({ data: 150, target: mockPlayerInstance });
    });
    await waitFor(() => {
      expect(screen.getByTestId('active-track')).toHaveTextContent('Cartoon - On & On');
    });
    const toastNotice = screen.getByRole('status');
    expect(toastNotice).toHaveTextContent(/cannot be embedded/i);
    expect(toastNotice.parentElement?.className).toContain('justify-center');
  });
});
