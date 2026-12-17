import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/types/music';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { LibraryProvider } from '@/context/LibraryContext';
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
  const { effectiveSeedColor, setColorSource } = useTheme();

  return (
    <div>
      <button type="button" onClick={() => playTrack(SAMPLE_TRACKS[0], SAMPLE_TRACKS)}>
        Mulai Putar
      </button>
      <button type="button" onClick={() => setColorSource('dynamic')}>
        Aktifkan Follow Cover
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
  let capturedPlayerVars: Record<string, string | number> | undefined;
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

    capturedPlayerVars = undefined;
    window.YT = {
      Player: function MockYTPlayer(
        _el: HTMLElement,
        opts: { events?: typeof capturedEvents; playerVars?: Record<string, string | number> },
      ) {
        capturedPlayerVars = opts.playerVars;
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
        <LibraryProvider>
          <PlayerProvider>
            <PlayerTestHarness />
          </PlayerProvider>
        </LibraryProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mulai Putar' }));

    await waitFor(() => {
      expect(screen.getByTestId('active-track')).toHaveTextContent('Cartoon - On & On');
    });

    // Follow Cover Art is disabled by default -> keeps #FA243C until enabled
    expect(screen.getByTestId('seed-color')).toHaveTextContent('#FA243C');
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan Follow Cover' }));

    await waitFor(() => {
      expect(screen.getByTestId('seed-color')).toHaveTextContent('#EC407A');
    });

    const ytContainer = screen.getByTestId('youtube-player-frame-container');
    expect(ytContainer.className).toContain('min-w-[200px]');
    expect(ytContainer.className).toContain('min-h-[200px]');
    expect(capturedPlayerVars?.controls).toBe(0);
    expect(capturedPlayerVars?.fs).toBe(0);
    expect(capturedPlayerVars?.iv_load_policy).toBe(3);

    const videoOverlay = within(ytContainer).getByTestId('video-custom-overlay');
    expect(videoOverlay).toBeInTheDocument();
    expect(
      within(ytContainer).getByTestId('video-progress-fill').style.backgroundColor,
    ).toBe('var(--md-sys-color-primary)');
    expect(within(ytContainer).queryByRole('button', { name: /mute|volume|share|speaker/i })).toBeNull();

    // Once onReady/PLAYING fires, loading text is gone, paused cover shield hides, and artist channel is shown
    act(() => {
      capturedEvents.onStateChange?.({ data: 1, target: mockPlayerInstance });
    });
    expect(screen.getByTestId('video-paused-cover-shield').className).toContain('opacity-0');
    expect(screen.queryByText(/Memuat stream YouTube/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    const controlsRegion = screen.getByRole('region', { name: 'Music player controls' });
    expect(within(controlsRegion).getByText('NoCopyrightSounds')).toBeInTheDocument();

    // Right sidebar default overview shows Lyrics preview, Credits with Follow toggle, and 1-track Next in queue preview
    expect(screen.getByTestId('lyrics-preview-card')).toBeInTheDocument();
    expect(screen.getByTestId('credits-card')).toBeInTheDocument();
    const nextPreview = screen.getByTestId('next-in-queue-preview');
    expect(within(nextPreview).getAllByRole('button', { name: /Play .* from queue/i })).toHaveLength(1);

    // Open queue reveals tabbed Queue | Recently played view with equalizer and containerless upcoming items
    fireEvent.click(screen.getByTestId('open-queue-button'));
    expect(screen.getByRole('tab', { name: 'Queue' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Recently played' })).toHaveAttribute('aria-selected', 'false');

    const queueList = screen.getByRole('list', { name: 'Up next queue list' });
    const queueItems = within(queueList).getAllByRole('listitem');
    expect(queueItems[0]).toHaveAttribute('data-active-queue-item', 'true');
    expect(queueItems[1]).toHaveAttribute('data-active-queue-item', 'false');
    expect(within(queueItems[1]).queryByText('2')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Clear$/i })).not.toBeInTheDocument();
    const clearUpcomingBtn = screen.getByTestId('clear-upcoming-queue-button');
    expect(clearUpcomingBtn).toHaveTextContent('Clear queue');
    const equalizer = within(queueItems[0]).getByTestId('queue-equalizer');
    expect(equalizer).toHaveAttribute('data-eq-state', 'active');
    const loudEnergy = Number.parseFloat(equalizer.style.getPropertyValue('--eq-energy'));

    fireEvent.click(within(controlsRegion).getByRole('button', { name: 'Mute audio' }));
    expect(within(queueItems[0]).getByTestId('queue-equalizer')).toHaveAttribute('data-eq-state', 'muted');

    fireEvent.click(within(controlsRegion).getByRole('button', { name: 'Unmute audio' }));
    fireEvent.change(within(controlsRegion).getByRole('slider', { name: 'Adjust volume' }), {
      target: { value: '20' },
    });
    const quietEnergy = Number.parseFloat(
      within(queueItems[0]).getByTestId('queue-equalizer').style.getPropertyValue('--eq-energy'),
    );
    expect(quietEnergy).toBeLessThan(loudEnergy);

    // Return to overview so now-playing-info actions (containerless) and centered short-title alignment are verified
    fireEvent.click(screen.getByRole('button', { name: /Close queue panel view/i }));
    const nowPlayingInfo = screen.getByTestId('now-playing-info');
    const infoRow = nowPlayingInfo.firstElementChild as HTMLElement;
    expect(infoRow.className).toContain('items-center');
    expect(infoRow.className).toContain('min-h-[58px]');
    const titleEl = nowPlayingInfo.querySelector('p');
    expect(titleEl?.className).toContain('line-clamp-2');
    expect(titleEl?.className).not.toContain('h-[40px]');
    expect(within(nowPlayingInfo).getByRole('button', { name: /Like Cartoon - On & On/i })).toBeInTheDocument();
    expect(within(nowPlayingInfo).getByRole('button', { name: /Add Cartoon - On & On to queue/i })).toBeInTheDocument();
    expect(within(nowPlayingInfo).getByRole('button', { name: /Save Cartoon - On & On to playlist/i })).toBeInTheDocument();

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
    expect(screen.getByTestId('wavy-progress-slider')).toHaveAttribute('data-playing', 'true');

    fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    await waitFor(() => {
      expect(pauseVideoMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('video-paused-cover-shield').className).toContain('opacity-100');
    expect(screen.getByTestId('wavy-progress-slider')).toHaveAttribute('data-playing', 'false');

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

    // Clicking "Clear queue" next to "Next up" clears upcoming tracks while keeping Now playing active
    fireEvent.click(screen.getByTestId('open-queue-button'));
    expect(screen.getByTestId('clear-upcoming-queue-button')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('clear-upcoming-queue-button'));
    expect(screen.queryByTestId('clear-upcoming-queue-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('active-track')).toHaveTextContent('Cartoon - On & On');
    expect(within(screen.getByRole('list', { name: 'Up next queue list' })).getAllByRole('listitem')).toHaveLength(1);
  });

  it('auto-recovers mid-playback HTML5 error code 5 at elapsed seconds and switches to alternate upload if retries fail', async () => {
    const AKON_MV: Track = {
      id: 'JWA5hJl4Dv0',
      title: "Akon - Don't Matter (Official Music Video)",
      channelTitle: 'AkonVEVO',
      thumbnailUrl: 'https://i.ytimg.com/vi/JWA5hJl4Dv0/hqdefault.jpg',
      durationSec: 250,
      fallbackIds: ['akonTopic01'],
    };
    const NEXT_TRACK = SAMPLE_TRACKS[1];

    let elapsedSec = 48;
    let constructCount = 0;
    const loadVideoByIdMock = vi.fn();
    const seekToMock = vi.fn();
    const destroyMock = vi.fn();
    mockPlayerInstance = {
      ...mockPlayerInstance,
      loadVideoById: loadVideoByIdMock,
      seekTo: seekToMock,
      destroy: destroyMock,
      getCurrentTime: () => elapsedSec,
      getDuration: () => 250,
    };

    window.YT = {
      Player: function MockRecoveryPlayer(
        _el: HTMLElement,
        opts: { events?: typeof capturedEvents },
      ) {
        constructCount += 1;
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

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }));

    function RecoveryHarness() {
      const { playTrack, currentTrack } = usePlayer();
      return (
        <div>
          <button
            type="button"
            onClick={() => playTrack(AKON_MV, [AKON_MV, NEXT_TRACK])}
          >
            Putar Akon
          </button>
          <span data-testid="recovery-active-id">{currentTrack?.id ?? 'none'}</span>
          <NowPlayingWorkspace />
          <PlayerBar onOpenSheet={() => {}} isSheetOpen={false} />
        </div>
      );
    }

    render(
      <ThemeProvider>
        <PlayerProvider>
          <RecoveryHarness />
        </PlayerProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Putar Akon' }));
    await waitFor(() => {
      expect(screen.getByTestId('recovery-active-id')).toHaveTextContent(AKON_MV.id);
    });

    // Advance into mid-playback (48s) so polling updates currentTimeRef
    act(() => {
      capturedEvents.onStateChange?.({ data: 1, target: mockPlayerInstance });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 560));
    });

    // 1st error code 5 -> soft retry at 48s without kicking user off the song
    act(() => {
      capturedEvents.onError?.({ data: 5, target: mockPlayerInstance });
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await waitFor(
      () => {
        expect(loadVideoByIdMock).toHaveBeenCalledWith(AKON_MV.id, 48);
      },
      { timeout: 1500 },
    );
    expect(screen.getByTestId('recovery-active-id')).toHaveTextContent(AKON_MV.id);

    // Suppose player resets internal clock to 0 right before 2nd error code 5 -> hard remount still preserves 48s!
    elapsedSec = 0;
    act(() => {
      capturedEvents.onError?.({ data: 5, target: mockPlayerInstance });
    });
    await waitFor(
      () => {
        expect(destroyMock).toHaveBeenCalled();
        expect(constructCount).toBe(2);
        expect(seekToMock).toHaveBeenCalledWith(48, true);
      },
      { timeout: 1500 },
    );

    // 3rd error code 5 -> switches seamlessly to alternate upload of same song at 48s!
    act(() => {
      capturedEvents.onError?.({ data: 5, target: mockPlayerInstance });
    });
    await waitFor(() => {
      expect(screen.getByTestId('recovery-active-id')).toHaveTextContent('akonTopic01');
      expect(loadVideoByIdMock).toHaveBeenCalledWith('akonTopic01', 48);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/alternate version/i);
  });
});
