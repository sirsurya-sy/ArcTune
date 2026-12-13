import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/types/music';
import { ThemeProvider } from '@/context/ThemeContext';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { YouTubeFrame } from '@/components/player/YouTubeFrame';
import {
  CROSSFADE_MANUAL_MS,
  FADE_IN_PLAY_MS,
  FADE_OUT_PAUSE_MS,
  FADE_OUT_STOP_MS,
} from '@/lib/player/audioTransitions';

const TRACK_A: Track = {
  id: 'K4DyBUG242c',
  title: 'Cartoon - On & On',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
  durationSec: 208,
};

const TRACK_B: Track = {
  id: '3nQNiWdeH2Q',
  title: 'Janji - Heroes Tonight',
  channelTitle: 'NoCopyrightSounds',
  thumbnailUrl: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
  durationSec: 208,
};

interface MockDeckRecord {
  index: number;
  volumeHistory: number[];
  getVolume: () => number;
  getTime: () => number;
  setTime: (sec: number) => void;
  playVideo: ReturnType<typeof vi.fn>;
  pauseVideo: ReturnType<typeof vi.fn>;
  stopVideo: ReturnType<typeof vi.fn>;
  loadVideoById: ReturnType<typeof vi.fn>;
  emitState: (state: number) => void;
}

function TransitionsHarness() {
  const {
    playTrack,
    togglePlayPause,
    next,
    clearQueue,
    currentTrack,
    isPlaying,
    activeDeck,
    isCrossfading,
  } = usePlayer();

  return (
    <div>
      <button type="button" onClick={() => playTrack(TRACK_A, [TRACK_A, TRACK_B])}>
        Play Queue
      </button>
      <button type="button" onClick={togglePlayPause}>
        {isPlaying ? 'Pause' : 'Resume'}
      </button>
      <button type="button" onClick={next}>
        Next Song
      </button>
      <button type="button" onClick={clearQueue}>
        Stop Queue
      </button>
      <span data-testid="tx-track">{currentTrack?.id ?? 'none'}</span>
      <span data-testid="tx-playing">{isPlaying ? 'playing' : 'paused'}</span>
      <span data-testid="tx-deck">{String(activeDeck)}</span>
      <span data-testid="tx-crossfading">{String(isCrossfading)}</span>
      <YouTubeFrame />
    </div>
  );
}

describe('Audio Fade In, Fade Out, and Dual-Player Crossfade', () => {
  let decks: MockDeckRecord[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    decks = [];

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: false }), { status: 404 }),
    );

    window.YT = {
      Player: function MockDualDeckPlayer(
        _el: HTMLElement,
        opts: {
          events?: {
            onReady?: (e: { target: unknown }) => void;
            onStateChange?: (e: { data: number; target: unknown }) => void;
          };
        },
      ) {
        let currentVolume = 100;
        let currentState = -1;
        let currentTimeSec = 10;
        const volumeHistory: number[] = [];
        const events = opts.events ?? {};

        const record: MockDeckRecord = {
          index: decks.length,
          volumeHistory,
          getVolume: () => currentVolume,
          getTime: () => currentTimeSec,
          setTime: (sec: number) => {
            currentTimeSec = sec;
          },
          playVideo: vi.fn(() => {
            currentState = 1;
            setTimeout(() => {
              events.onStateChange?.({ data: 1, target: instance });
            }, 10);
          }),
          pauseVideo: vi.fn(() => {
            currentState = 2;
            setTimeout(() => {
              events.onStateChange?.({ data: 2, target: instance });
            }, 10);
          }),
          stopVideo: vi.fn(() => {
            currentState = -1;
          }),
          loadVideoById: vi.fn(() => {
            currentState = 1;
            setTimeout(() => {
              events.onStateChange?.({ data: 1, target: instance });
            }, 10);
          }),
          emitState: (state: number) => {
            currentState = state;
            events.onStateChange?.({ data: state, target: instance });
          },
        };

        const instance = {
          loadVideoById: record.loadVideoById,
          cueVideoById: vi.fn(),
          playVideo: record.playVideo,
          pauseVideo: record.pauseVideo,
          stopVideo: record.stopVideo,
          seekTo: vi.fn(),
          setVolume: vi.fn((vol: number) => {
            currentVolume = vol;
            volumeHistory.push(vol);
          }),
          mute: vi.fn(),
          unMute: vi.fn(),
          isMuted: () => false,
          getCurrentTime: () => record.getTime(),
          getDuration: () => 208,
          getPlayerState: () => currentState,
          destroy: vi.fn(),
        };

        decks.push(record);
        setTimeout(() => {
          events.onReady?.({ target: instance });
        }, 10);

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
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete window.YT;
  });

  it('fades in gently from zero volume when playback starts, and fades out before pausing or stopping', async () => {
    render(
      <ThemeProvider>
        <PlayerProvider>
          <TransitionsHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Queue' }));

    // Resolve loadYouTubeIframeApi microtask + onReady + playVideo PLAYING callback
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40);
    });

    expect(decks).toHaveLength(1);
    const deck0 = decks[0];
    // Starts at 0 and rises gradually rather than blasting full 80 immediately
    expect(deck0.volumeHistory[0]).toBe(0);
    expect(deck0.getVolume()).toBeGreaterThan(0);
    expect(deck0.getVolume()).toBeLessThan(80);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(FADE_IN_PLAY_MS);
    });
    expect(deck0.getVolume()).toBe(80);

    // Pause triggers gradual fade-out before calling pauseVideo()
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByTestId('tx-playing')).toHaveTextContent('paused');
    expect(deck0.pauseVideo).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.floor(FADE_OUT_PAUSE_MS / 2));
    });
    expect(deck0.getVolume()).toBeGreaterThan(0);
    expect(deck0.getVolume()).toBeLessThan(80);
    expect(deck0.pauseVideo).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(FADE_OUT_PAUSE_MS);
    });
    expect(deck0.getVolume()).toBe(0);
    expect(deck0.pauseVideo).toHaveBeenCalledTimes(1);

    // Resuming cancels silence and fades back in cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByTestId('tx-playing')).toHaveTextContent('playing');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(deck0.getVolume()).toBe(80);

    // Stopping (clearQueue) smoothly fades down to 0 before calling stopVideo()
    fireEvent.click(screen.getByRole('button', { name: 'Stop Queue' }));
    expect(deck0.stopVideo).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FADE_OUT_STOP_MS + 60);
    });
    expect(deck0.getVolume()).toBe(0);
    expect(deck0.stopVideo).toHaveBeenCalledTimes(1);
  });

  it('overlaps two tracks via dual-player crossfade on manual switch and auto-crossfade near track end', async () => {
    render(
      <ThemeProvider>
        <PlayerProvider>
          <TransitionsHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Queue' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FADE_IN_PLAY_MS + 60);
    });

    expect(decks).toHaveLength(1);
    expect(decks[0].getVolume()).toBe(80);

    // Switch manually to next track -> Deck 0 fades out while Deck 1 mounts silently and fades in
    fireEvent.click(screen.getByRole('button', { name: 'Next Song' }));
    expect(screen.getByTestId('tx-track')).toHaveTextContent(TRACK_B.id);
    expect(screen.getByTestId('tx-deck')).toHaveTextContent('1');
    expect(screen.getByTestId('tx-crossfading')).toHaveTextContent('true');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.floor(CROSSFADE_MANUAL_MS * 0.45));
    });

    expect(decks).toHaveLength(2);
    const deck0 = decks[0];
    const deck1 = decks[1];
    expect(deck0.pauseVideo).not.toHaveBeenCalled();
    expect(deck0.getVolume()).toBeLessThan(80);
    expect(deck0.getVolume()).toBeGreaterThan(0);
    expect(deck1.getVolume()).toBeGreaterThan(0);
    expect(deck1.getVolume()).toBeLessThan(80);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CROSSFADE_MANUAL_MS);
    });

    expect(deck0.getVolume()).toBe(0);
    expect(deck0.pauseVideo).toHaveBeenCalledTimes(1);
    expect(deck1.getVolume()).toBe(80);
    expect(screen.getByTestId('tx-crossfading')).toHaveTextContent('false');
  });

  it('auto-crossfades smoothly into the next track near the end of playback', async () => {
    render(
      <ThemeProvider>
        <PlayerProvider>
          <TransitionsHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Queue' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FADE_IN_PLAY_MS + 60);
    });
    expect(decks).toHaveLength(1);
    expect(decks[0].getVolume()).toBe(80);

    // Move playback within auto-crossfade trigger window (2.2s remaining of 208s)
    decks[0].setTime(205.8);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    // Deck 1 should have mounted cleanly, emitted PLAYING, and started overlapping crossfade
    expect(decks).toHaveLength(2);
    expect(screen.getByTestId('tx-track')).toHaveTextContent(TRACK_B.id);
    expect(screen.getByTestId('tx-deck')).toHaveTextContent('1');
    expect(screen.getByTestId('tx-crossfading')).toHaveTextContent('true');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900);
    });
    expect(decks[0].getVolume()).toBeGreaterThan(0);
    expect(decks[0].getVolume()).toBeLessThan(80);
    expect(decks[1].getVolume()).toBeGreaterThan(0);
    expect(decks[1].getVolume()).toBeLessThan(80);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(decks[0].getVolume()).toBe(0);
    expect(decks[0].pauseVideo).toHaveBeenCalledTimes(1);
    expect(decks[1].getVolume()).toBe(80);
    expect(screen.getByTestId('tx-crossfading')).toHaveTextContent('false');
  });
});
