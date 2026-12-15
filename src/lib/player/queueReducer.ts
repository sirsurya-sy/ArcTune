import type { RepeatMode, Track } from '@/types/music';
import { buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';
import { isSameUnderlyingSong } from '@/lib/music/recommendations';

export interface QueueState {
  queue: Track[];
  originalQueue: Track[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  failedIds: string[];
}

export function createInitialQueueState(): QueueState {
  return {
    queue: [],
    originalQueue: [],
    currentIndex: -1,
    shuffle: false,
    repeat: 'off',
    failedIds: [],
  };
}

export function getCurrentTrack(state: QueueState): Track | null {
  if (state.currentIndex < 0 || state.currentIndex >= state.queue.length) {
    return null;
  }
  return state.queue[state.currentIndex] ?? null;
}

function fisherYatesShuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

/** Play a specific track, optionally replacing the queue with a surrounding context list. */
export function playTrack(
  state: QueueState,
  track: Track,
  contextList?: readonly Track[],
  rng: () => number = Math.random,
): QueueState {
  const baseList =
    contextList && contextList.length > 0
      ? contextList.some((item) => item.id === track.id)
        ? [...contextList]
        : [track, ...contextList]
      : [track];

  if (!state.shuffle) {
    const idx = baseList.findIndex((item) => item.id === track.id);
    return {
      ...state,
      queue: baseList,
      originalQueue: baseList,
      currentIndex: idx >= 0 ? idx : 0,
      failedIds: [],
    };
  }

  const others = baseList.filter((item) => item.id !== track.id);
  const shuffled = [track, ...fisherYatesShuffle(others, rng)];
  return {
    ...state,
    queue: shuffled,
    originalQueue: baseList,
    currentIndex: 0,
    failedIds: [],
  };
}

/** Play a queue index directly. */
export function playAtIndex(state: QueueState, index: number): QueueState {
  if (index < 0 || index >= state.queue.length) return state;
  return {
    ...state,
    currentIndex: index,
  };
}

/** Advance to the next distinct track respecting repeat mode and skipping failed or same-song duplicates. */
export function nextTrack(
  state: QueueState,
  options: { manual?: boolean } = {},
): { state: QueueState; reachedEnd: boolean } {
  const total = state.queue.length;
  if (total === 0) {
    return { state, reachedEnd: true };
  }

  if (state.repeat === 'one' && !options.manual) {
    return { state, reachedEnd: false };
  }

  const current = getCurrentTrack(state);
  const failedSet = new Set(state.failedIds);
  const canWrap = state.repeat === 'all' || (state.repeat === 'one' && Boolean(options.manual));

  // Prefer the next playable track representing a different underlying song.
  for (let step = 1; step <= total; step++) {
    const candidate = state.currentIndex + step;
    const resolvedIdx = candidate >= total ? (canWrap ? candidate % total : -1) : candidate;
    if (resolvedIdx < 0) {
      return { state, reachedEnd: true };
    }

    const candidateTrack = state.queue[resolvedIdx];
    if (!candidateTrack || failedSet.has(candidateTrack.id)) {
      continue;
    }
    if (current && candidateTrack.id === current.id) {
      continue;
    }
    if (current && isSameUnderlyingSong(candidateTrack, current)) {
      continue;
    }

    console.log('[queueReducer] nextTrack()', {
      fromIndex: state.currentIndex,
      fromTitle: current?.title,
      toIndex: resolvedIdx,
      toTitle: candidateTrack.title,
      category: candidateTrack.category ?? null,
      repeat: state.repeat,
      shuffle: state.shuffle,
    });
    return { state: { ...state, currentIndex: resolvedIdx }, reachedEnd: false };
  }

  // Fallback for wrap-around queues that contain multiple uploads of a single track.
  if (canWrap) {
    for (let step = 1; step <= total; step++) {
      const resolvedIdx = (state.currentIndex + step) % total;
      const candidateTrack = state.queue[resolvedIdx];
      if (candidateTrack && !failedSet.has(candidateTrack.id)) {
        return { state: { ...state, currentIndex: resolvedIdx }, reachedEnd: false };
      }
    }
  }

  return { state, reachedEnd: true };
}

/** Alias returning the next resolved track alongside updated QueueState for queue advancement callers. */
export function getNextSong(
  state: QueueState,
  options: { manual?: boolean } = {},
): { state: QueueState; track: Track | null; reachedEnd: boolean } {
  const result = nextTrack(state, options);
  return {
    state: result.state,
    track: result.reachedEnd ? null : getCurrentTrack(result.state),
    reachedEnd: result.reachedEnd,
  };
}

/** Return to previous track or restart current track if elapsed time exceeds 3 seconds. */
export function prevTrack(
  state: QueueState,
  elapsedSec: number,
): { state: QueueState; restartCurrent: boolean } {
  if (state.queue.length === 0) {
    return { state, restartCurrent: false };
  }
  if (elapsedSec > 3) {
    return { state, restartCurrent: true };
  }

  if (state.currentIndex > 0) {
    return {
      state: { ...state, currentIndex: state.currentIndex - 1 },
      restartCurrent: false,
    };
  }

  if (state.repeat === 'all') {
    return {
      state: { ...state, currentIndex: state.queue.length - 1 },
      restartCurrent: false,
    };
  }

  return { state, restartCurrent: true };
}

/** Toggle Fisher-Yates shuffle while preserving the currently playing track. */
export function toggleShuffle(
  state: QueueState,
  rng: () => number = Math.random,
): QueueState {
  const current = getCurrentTrack(state);

  if (!state.shuffle) {
    if (!current || state.queue.length <= 1) {
      return { ...state, shuffle: true, originalQueue: [...state.queue] };
    }
    const others = state.queue.filter((_, idx) => idx !== state.currentIndex);
    const shuffled = [current, ...fisherYatesShuffle(others, rng)];
    return {
      ...state,
      shuffle: true,
      originalQueue: [...state.queue],
      queue: shuffled,
      currentIndex: 0,
    };
  }

  const restored = state.originalQueue.length > 0 ? [...state.originalQueue] : [...state.queue];
  const restoredIdx = current ? restored.findIndex((item) => item.id === current.id) : -1;
  return {
    ...state,
    shuffle: false,
    queue: restored,
    currentIndex: restoredIdx >= 0 ? restoredIdx : restored.length > 0 ? 0 : -1,
  };
}

/** Cycle repeat mode: off -> all -> one -> off. */
export function cycleRepeat(state: QueueState): QueueState {
  const nextMode: RepeatMode =
    state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  return { ...state, repeat: nextMode };
}

/** Append a track to the end of the active queue (auto-selecting if queue was empty). */
export function addToQueue(state: QueueState, track: Track): QueueState {
  const nextQueue = [...state.queue, track];
  const nextOriginal = [...state.originalQueue, track];
  return {
    ...state,
    queue: nextQueue,
    originalQueue: nextOriginal,
    currentIndex: state.currentIndex < 0 ? 0 : state.currentIndex,
  };
}

/** Insert a track right after the currently playing track. */
export function playNextInQueue(state: QueueState, track: Track): QueueState {
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return playTrack(state, track);
  }
  const insertAt = state.currentIndex + 1;
  const nextQueue = [
    ...state.queue.slice(0, insertAt),
    track,
    ...state.queue.slice(insertAt),
  ];
  const nextOriginal = [...state.originalQueue, track];
  return {
    ...state,
    queue: nextQueue,
    originalQueue: nextOriginal,
  };
}

/** Remove an item from the queue at index, keeping currentIndex valid. */
export function removeFromQueue(state: QueueState, index: number): QueueState {
  if (index < 0 || index >= state.queue.length) return state;
  const removed = state.queue[index];
  const nextQueue = state.queue.filter((_, idx) => idx !== index);
  const nextOriginal = state.originalQueue.filter((item) => item.id !== removed.id);

  if (nextQueue.length === 0) {
    return {
      ...state,
      queue: [],
      originalQueue: [],
      currentIndex: -1,
    };
  }

  let nextIndex = state.currentIndex;
  if (index < state.currentIndex) {
    nextIndex = state.currentIndex - 1;
  } else if (index === state.currentIndex) {
    nextIndex = Math.min(state.currentIndex, nextQueue.length - 1);
  }

  return {
    ...state,
    queue: nextQueue,
    originalQueue: nextOriginal,
    currentIndex: nextIndex,
  };
}

/** Clear upcoming tracks after the current active track while keeping the active track playing. */
export function clearUpcomingQueue(state: QueueState): QueueState {
  if (state.queue.length === 0 || state.currentIndex < 0 || state.currentIndex >= state.queue.length) {
    return clearQueue(state);
  }
  const activeTrack = state.queue[state.currentIndex];
  return {
    ...state,
    queue: [activeTrack],
    originalQueue: [activeTrack],
    currentIndex: 0,
    failedIds: state.failedIds.filter((id) => id === activeTrack.id),
  };
}

/** Clear the entire queue and stop selection. */
export function clearQueue(state: QueueState): QueueState {
  return {
    ...state,
    queue: [],
    originalQueue: [],
    currentIndex: -1,
    failedIds: [],
  };
}

/** Mark a video ID as unplayable embed and advance safely without looping endlessly. */
export function markTrackFailedAndAdvance(
  state: QueueState,
  failedVideoId: string,
): { state: QueueState; exhausted: boolean } {
  const failedIds = state.failedIds.includes(failedVideoId)
    ? state.failedIds
    : [...state.failedIds, failedVideoId];

  const updated: QueueState = { ...state, failedIds };
  const failedSet = new Set(failedIds);

  for (let offset = 1; offset <= updated.queue.length; offset++) {
    const idx = (updated.currentIndex + offset) % updated.queue.length;
    if (!failedSet.has(updated.queue[idx].id)) {
      return {
        state: { ...updated, currentIndex: idx },
        exhausted: false,
      };
    }
  }

  return { state: updated, exhausted: true };
}

/** Substitute a failed track ID with a playable alternate video ID of the same song. */
export function replaceTrackVideoWithFallback(
  state: QueueState,
  failedVideoId: string,
  fallbackVideoId: string,
): QueueState {
  const failedIds = state.failedIds.includes(failedVideoId)
    ? state.failedIds
    : [...state.failedIds, failedVideoId];

  const swapTrack = (item: Track): Track => {
    if (item.id !== failedVideoId) return item;
    const remaining = (item.fallbackIds ?? []).filter(
      (id) => id !== fallbackVideoId && id !== failedVideoId && !failedIds.includes(id),
    );
    const updatedThumb = item.thumbnailUrl.includes(`/vi/${failedVideoId}/`)
      ? buildYouTubeThumbnailUrl(fallbackVideoId)
      : item.thumbnailUrl;
    const nextTrack: Track = {
      ...item,
      id: fallbackVideoId,
      thumbnailUrl: updatedThumb,
    };
    if (remaining.length > 0) {
      nextTrack.fallbackIds = remaining;
    } else {
      delete nextTrack.fallbackIds;
    }
    return nextTrack;
  };

  return {
    ...state,
    queue: state.queue.map(swapTrack),
    originalQueue: state.originalQueue.map(swapTrack),
    failedIds,
  };
}

/** Replace tracks after the active track with deduplicated recommendations without interrupting playback. */
export function replaceUpcomingQueue(
  state: QueueState,
  anchorTrackId: string,
  recommendations: readonly Track[],
): QueueState {
  const current = getCurrentTrack(state);
  if (!current || current.id !== anchorTrackId || state.currentIndex < 0) {
    return state;
  }

  const playedPrefix = state.queue.slice(0, state.currentIndex + 1);
  const seenIds = new Set(playedPrefix.map((item) => item.id));
  const filteredNext = recommendations.filter((item) => {
    if (seenIds.has(item.id)) return false;
    if (isSameUnderlyingSong(item, current)) return false;
    seenIds.add(item.id);
    return true;
  });

  const nextQueue = [...playedPrefix, ...filteredNext];
  return {
    ...state,
    queue: nextQueue,
    originalQueue: state.shuffle ? [...playedPrefix, ...filteredNext] : nextQueue,
  };
}
