import { describe, expect, it } from 'vitest';
import type { Track } from '@/types/music';
import {
  addToQueue,
  clearQueue,
  clearUpcomingQueue,
  createInitialQueueState,
  cycleRepeat,
  getCurrentTrack,
  getNextSong,
  markTrackFailedAndAdvance,
  nextTrack,
  playNextInQueue,
  playTrack,
  prevTrack,
  removeFromQueue,
  replaceTrackVideoWithFallback,
  replaceUpcomingQueue,
  toggleShuffle,
} from '@/lib/player/queueReducer';

const makeTrack = (n: number): Track => ({
  id: `trackId000${n}`,
  title: `Track ${n}`,
  channelTitle: `Artist ${n}`,
  thumbnailUrl: `https://i.ytimg.com/vi/trackId000${n}/hqdefault.jpg`,
  durationSec: 180 + n,
});

const T1 = makeTrack(1);
const T2 = makeTrack(2);
const T3 = makeTrack(3);
const T4 = makeTrack(4);

describe('queueReducer pure state machine', () => {
  it('plays a track within a context list and advances through repeat modes', () => {
    let state = createInitialQueueState();
    state = playTrack(state, T2, [T1, T2, T3]);

    expect(getCurrentTrack(state)?.id).toBe(T2.id);
    expect(state.currentIndex).toBe(1);

    state = nextTrack(state).state;
    expect(getCurrentTrack(state)?.id).toBe(T3.id);

    // Repeat off at end stays on last track with reachedEnd flag
    const atEnd = nextTrack(state);
    expect(atEnd.reachedEnd).toBe(true);
    expect(getCurrentTrack(atEnd.state)?.id).toBe(T3.id);

    // Repeat all wraps to first track
    state = cycleRepeat(state); // off -> all
    expect(state.repeat).toBe('all');
    const wrapped = nextTrack(state);
    expect(wrapped.reachedEnd).toBe(false);
    expect(getCurrentTrack(wrapped.state)?.id).toBe(T1.id);

    // Repeat one keeps current track on auto-advance, advances on manual skip
    state = cycleRepeat(wrapped.state); // all -> one
    expect(state.repeat).toBe('one');
    const autoEnd = nextTrack(state, { manual: false });
    expect(getCurrentTrack(autoEnd.state)?.id).toBe(T1.id);
    const manualSkip = nextTrack(state, { manual: true });
    expect(getCurrentTrack(manualSkip.state)?.id).toBe(T2.id);
  });

  it('restarts current track when prevTrack is called after 3 seconds, else goes back', () => {
    let state = playTrack(createInitialQueueState(), T2, [T1, T2, T3]);

    const restart = prevTrack(state, 12);
    expect(restart.restartCurrent).toBe(true);
    expect(getCurrentTrack(restart.state)?.id).toBe(T2.id);

    const back = prevTrack(state, 1);
    expect(back.restartCurrent).toBe(false);
    expect(getCurrentTrack(back.state)?.id).toBe(T1.id);

    // Wrap around backward when repeat is all
    state = cycleRepeat(back.state);
    const wrappedBack = prevTrack(state, 0);
    expect(getCurrentTrack(wrappedBack.state)?.id).toBe(T3.id);
  });

  it('toggles shuffle while preserving current track at index 0 and restores original order cleanly', () => {
    let state = playTrack(createInitialQueueState(), T2, [T1, T2, T3, T4]);
    state = toggleShuffle(state, () => 0.15);

    expect(state.shuffle).toBe(true);
    expect(state.queue[0]?.id).toBe(T2.id);
    expect(state.currentIndex).toBe(0);
    expect(state.queue).toHaveLength(4);

    state = toggleShuffle(state);
    expect(state.shuffle).toBe(false);
    expect(state.queue.map((t) => t.id)).toEqual([T1.id, T2.id, T3.id, T4.id]);
    expect(getCurrentTrack(state)?.id).toBe(T2.id);
  });

  it('supports addToQueue, playNextInQueue, removeFromQueue, and clearQueue', () => {
    let state = playTrack(createInitialQueueState(), T1, [T1, T2]);
    state = addToQueue(state, T3);
    expect(state.queue.map((t) => t.id)).toEqual([T1.id, T2.id, T3.id]);

    state = playNextInQueue(state, T4);
    expect(state.queue.map((t) => t.id)).toEqual([T1.id, T4.id, T2.id, T3.id]);

    state = removeFromQueue(state, 1);
    expect(state.queue.map((t) => t.id)).toEqual([T1.id, T2.id, T3.id]);

    state = clearUpcomingQueue(state);
    expect(state.queue.map((t) => t.id)).toEqual([T1.id]);
    expect(state.currentIndex).toBe(0);

    state = clearQueue(state);
    expect(state.queue).toEqual([]);
    expect(state.currentIndex).toBe(-1);
  });

  it('skips failed embed tracks safely without infinite loops when all tracks fail', () => {
    let state = playTrack(createInitialQueueState(), T1, [T1, T2]);
    const step1 = markTrackFailedAndAdvance(state, T1.id);
    expect(step1.exhausted).toBe(false);
    expect(getCurrentTrack(step1.state)?.id).toBe(T2.id);

    state = step1.state;
    const step2 = markTrackFailedAndAdvance(state, T2.id);
    expect(step2.exhausted).toBe(true);
  });

  it('replaces upcoming tracks without interrupting active playback or adding duplicates', () => {
    const initial = playTrack(createInitialQueueState(), T1, [T1]);
    const updated = replaceUpcomingQueue(initial, T1.id, [T1, T2, T3, T2]);

    expect(getCurrentTrack(updated)?.id).toBe(T1.id);
    expect(updated.currentIndex).toBe(0);
    expect(updated.queue.map((item) => item.id)).toEqual([T1.id, T2.id, T3.id]);
  });

  it('substitutes a failed video ID with an alternate fallback ID while keeping active queue position', () => {
    const withFallbacks: Track = {
      ...T1,
      fallbackIds: ['altTrack001', 'altTrack002'],
    };
    const initial = playTrack(createInitialQueueState(), withFallbacks, [withFallbacks, T2]);
    const swapped = replaceTrackVideoWithFallback(initial, T1.id, 'altTrack001');

    expect(swapped.currentIndex).toBe(0);
    expect(swapped.failedIds).toContain(T1.id);
    expect(getCurrentTrack(swapped)?.id).toBe('altTrack001');
    expect(getCurrentTrack(swapped)?.thumbnailUrl).toBe(
      'https://i.ytimg.com/vi/altTrack001/hqdefault.jpg',
    );
    expect(getCurrentTrack(swapped)?.fallbackIds).toEqual(['altTrack002']);
    expect(swapped.queue.map((t) => t.id)).toEqual(['altTrack001', T2.id]);
  });

  it('getNextSong() skips duplicate uploads of the same underlying song while preserving repeat modes', () => {
    const mvUpload: Track = {
      id: 'mvUpload001',
      title: 'Daft Punk - One More Time (Official Video)',
      channelTitle: 'Daft Punk',
      thumbnailUrl: 'https://i.ytimg.com/vi/mvUpload001/hqdefault.jpg',
      durationSec: 320,
      category: 'Electronic',
    };
    const duplicateTopicUpload: Track = {
      id: 'topicDup002',
      title: 'One More Time',
      channelTitle: 'Daft Punk - Topic',
      thumbnailUrl: 'https://i.ytimg.com/vi/topicDup002/hqdefault.jpg',
      durationSec: 320,
      category: 'Electronic',
    };
    const distinctTrack: Track = {
      id: 'nextElec003',
      title: 'Porter Robinson & Madeon - Shelter',
      channelTitle: 'Porter Robinson',
      thumbnailUrl: 'https://i.ytimg.com/vi/nextElec003/hqdefault.jpg',
      durationSec: 219,
      category: 'Electronic',
    };

    const initial = playTrack(createInitialQueueState(), mvUpload, [
      mvUpload,
      duplicateTopicUpload,
      distinctTrack,
    ]);
    const nextRes = getNextSong(initial, { manual: true });
    expect(nextRes.reachedEnd).toBe(false);
    expect(nextRes.track?.id).toBe(distinctTrack.id);

    const repeatOneState = cycleRepeat(cycleRepeat(initial));
    expect(repeatOneState.repeat).toBe('one');
    const autoRepeat = getNextSong(repeatOneState, { manual: false });
    expect(autoRepeat.track?.id).toBe(mvUpload.id);
    const manualRepeat = getNextSong(repeatOneState, { manual: true });
    expect(manualRepeat.track?.id).toBe(distinctTrack.id);
  });
});
