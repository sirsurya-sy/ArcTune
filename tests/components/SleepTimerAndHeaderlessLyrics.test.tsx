import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, waitFor, act } from '@testing-library/react';
import { useEffect } from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LibraryProvider } from '@/context/LibraryContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { FullscreenLyricsModal } from '@/components/player/FullscreenLyricsModal';
import type { LyricsPayload } from '@/lib/music/lyrics';
import type { Track } from '@/types/music';

const TEST_TRACK: Track = {
  id: 'ytTestTrack1',
  title: 'Radiohead - Let Down',
  channelTitle: 'Radiohead',
  thumbnailUrl: 'https://i.ytimg.com/vi/ytTestTrack1/hqdefault.jpg',
  durationSec: 299,
  category: 'Indie & Chill',
  language: 'en',
};

const TEST_LYRICS: LyricsPayload = {
  trackTitle: 'Let Down',
  artist: 'Radiohead',
  synced: true,
  syncMode: 'line',
  lines: [
    { timeSec: 8, text: 'Transport, motorways and tramlines' },
    { timeSec: 22, text: 'Shell smashed, juices flowing' },
  ],
  plainLines: ['Transport, motorways and tramlines', 'Shell smashed, juices flowing'],
  source: 'lrclib',
};

function FullscreenTimerHarness({ onPlayerReady }: { onPlayerReady: (api: ReturnType<typeof usePlayer>) => void }) {
  const player = usePlayer();

  useEffect(() => {
    onPlayerReady(player);
  }, [player, onPlayerReady]);

  return (
    <>
      <div data-testid="playing-state">{player.isPlaying ? 'playing' : 'paused'}</div>
      <div data-testid="sleep-mode">{player.sleepTimerMode}</div>
      <FullscreenLyricsModal
        open
        onClose={vi.fn()}
        track={TEST_TRACK}
        lyrics={TEST_LYRICS}
        loading={false}
      />
    </>
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

describe('Headerless Fullscreen Lyrics, Instrumental ♪ Cue, and Sleep Timer', () => {
  it('renders headerless modal with single minimize button, shadowless cover, and instrumental ♪ sync', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/lyrics')) {
        return new Response(
          JSON.stringify({
            ok: true,
            source: 'lrclib',
            lyrics: '[00:08.00] Transport, motorways and tramlines\n[00:22.00] Shell smashed, juices flowing',
            syncedLines: [
              { timeSec: 8, text: 'Transport, motorways and tramlines' },
              { timeSec: 22, text: 'Shell smashed, juices flowing' },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true, colors: ['#1e3a5f', '#274c77', '#6096ba'] }), {
        status: 200,
      });
    });

    let playerApi!: ReturnType<typeof usePlayer>;
    const { container } = render(
      <LanguageProvider>
        <ThemeProvider>
          <LibraryProvider>
            <CatalogProvider>
              <PlayerProvider>
                <FullscreenTimerHarness
                  onPlayerReady={(api) => {
                    playerApi = api;
                  }}
                />
              </PlayerProvider>
            </CatalogProvider>
          </LibraryProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    act(() => {
      playerApi.playTrack(TEST_TRACK, [TEST_TRACK]);
    });

    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement;
    expect(dialog).toBeTruthy();

    // Requirement #1 & #4: Header removed, single Minimize button positioned at top-0 right-0 aligned with cover stage
    expect(dialog.querySelector('header')).toBeNull();
    const closeBtns = dialog.querySelectorAll('[data-testid="fullscreen-lyrics-close"]');
    expect(closeBtns).toHaveLength(1);
    expect(closeBtns[0].className).toContain('top-0');
    expect(closeBtns[0].className).toContain('right-0');

    // Requirement #5: Transport row and Volume+Timer row share centered mx-auto max-w-[288px] alignment
    const transportRow = dialog.querySelector('[data-testid="fullscreen-transport-row"]');
    const volumeTimerRow = dialog.querySelector('[data-testid="fullscreen-volume-timer-row"]');
    expect(transportRow?.className).toContain('mx-auto');
    expect(volumeTimerRow?.className).toContain('mx-auto');
    expect(volumeTimerRow?.className).toContain('max-w-[288px]');

    // Requirement #6: Manual scroll reveals short "Sync" button text
    const lyricsScroll = dialog.querySelector('[data-testid="fullscreen-lyrics-scroll"]') as HTMLElement;
    fireEvent.wheel(lyricsScroll);
    expect(dialog.textContent).toContain('Sync');
    expect(dialog.textContent).not.toContain('Sync to current line');

    // Requirement #4: Cover art has draggable=false and shadow-none (no spotlight drop shadow)
    const coverImg = dialog.querySelector(`img[alt="${TEST_TRACK.title}"]`) as HTMLImageElement;
    expect(coverImg).toBeTruthy();
    expect(coverImg.getAttribute('draggable')).toBe('false');
    expect(coverImg.parentElement?.className).toContain('shadow-none');
    expect(coverImg.parentElement?.className).not.toContain('arc-shadow-spotlight');

    // Requirement #2: Instrumental note ♪ renders at t=0s during 8s intro
    await waitFor(() => {
      const notes = Array.from(dialog.querySelectorAll('.arc-lyric-line')).filter(
        (el) => el.textContent?.trim() === '♪',
      );
      expect(notes.length).toBeGreaterThanOrEqual(2);
    });

    // Requirement #3: Sleep Timer button opens popover & sets end-of-track timer inside dialog
    const timerBtn = dialog.querySelector('[data-testid="sleep-timer-button-fullscreen"]') as HTMLButtonElement;
    expect(timerBtn).toBeTruthy();
    fireEvent.click(timerBtn);

    const endOfTrackBtn = dialog.querySelector('[data-testid="sleep-timer-end-of-track"]') as HTMLButtonElement;
    expect(endOfTrackBtn).toBeTruthy();
    fireEvent.click(endOfTrackBtn);
    expect(container.querySelector('[data-testid="sleep-mode"]')?.textContent).toBe('end-of-track');

    // Also test duration timer auto-pausing when countdown finishes
    vi.useFakeTimers();
    act(() => {
      playerApi.setSleepTimerMinutes(1);
    });
    expect(container.querySelector('[data-testid="sleep-mode"]')?.textContent).toBe('duration');
    expect(container.querySelector('[data-testid="playing-state"]')?.textContent).toBe('playing');

    act(() => {
      vi.advanceTimersByTime(61 * 1000);
    });
    expect(container.querySelector('[data-testid="sleep-mode"]')?.textContent).toBe('off');
    expect(container.querySelector('[data-testid="playing-state"]')?.textContent).toBe('paused');
  });
});
