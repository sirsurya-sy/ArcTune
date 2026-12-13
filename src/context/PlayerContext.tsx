'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { RepeatMode, Track } from '@/types/music';
import {
  addToQueue as addTrackToQueue,
  clearQueue as clearAllQueue,
  createInitialQueueState,
  cycleRepeat as cycleQueueRepeat,
  getCurrentTrack,
  markTrackFailedAndAdvance,
  nextTrack as advanceNextTrack,
  playAtIndex as selectQueueIndex,
  playNextInQueue as insertPlayNext,
  playTrack as playTrackInQueue,
  prevTrack as rewindPrevTrack,
  removeFromQueue as removeQueueItem,
  replaceTrackVideoWithFallback,
  replaceUpcomingQueue,
  toggleShuffle as toggleQueueShuffle,
  type QueueState,
} from '@/lib/player/queueReducer';
import { getAllCachedSearchTracks } from '@/lib/search/searchCache';
import { isSameUnderlyingSong } from '@/lib/music/recommendations';
import { loadYouTubeIframeApi, type YTPlayer } from '@/lib/player/youtubeIframeLoader';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

const VOLUME_STORAGE_KEY = 'arctune:v1:volume';
const CODE_5_RETRY_LIMIT = 2;
const CODE_5_RETRY_WINDOW_MS = 20_000;
const CODE_5_SOFT_RETRY_DELAY_MS = 450;
const CODE_5_REMOUNT_RETRY_DELAY_MS = 600;

export interface PlayerNotice {
  id: number;
  kind: 'info' | 'warning';
  message: string;
  youtubeUrl?: string;
}

interface PlayerContextValue {
  queue: Track[];
  currentTrack: Track | null;
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  isMuted: boolean;
  notice: PlayerNotice | null;
  attachPlayerHost: (element: HTMLElement | null) => void;
  playTrack: (track: Track, contextList?: readonly Track[]) => void;
  playQueueIndex: (index: number) => void;
  togglePlayPause: () => void;
  next: () => void;
  prev: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  replaceUpcoming: (anchorTrackId: string, tracks: readonly Track[]) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  dismissNotice: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function loadInitialVolume(): number {
  if (typeof window === 'undefined') return 80;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null || raw.trim() === '') return 80;
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0 && num <= 100) return num;
  } catch {
    // Ignore storage access errors.
  }
  return 80;
}

interface RetryState {
  trackId: string;
  count: number;
  lastErrorAt: number;
  resumeAtSec: number;
  timerId: number | null;
}

function createIdleRetryState(trackId = ''): RetryState {
  return { trackId, count: 0, lastErrorAt: 0, resumeAtSec: 0, timerId: null };
}

function findFallbackTrackId(state: QueueState, failedTrack: Track): string | undefined {
  const failedSet = new Set([...state.failedIds, failedTrack.id]);
  const direct = (failedTrack.fallbackIds ?? []).find((id) => !failedSet.has(id));
  if (direct) return direct;
  return getAllCachedSearchTracks().find(
    (candidate) => !failedSet.has(candidate.id) && isSameUnderlyingSong(candidate, failedTrack),
  )?.id;
}

/** Coordinates official YouTube IFrame playback, queue state, MediaSession controls, and Material You track theming. */
export function PlayerProvider({
  children,
  onTrackStarted,
}: {
  children: ReactNode;
  onTrackStarted?: (track: Track) => void;
}) {
  const { applyTrackSeed } = useTheme();
  const { t } = useOptionalLanguage();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [queueState, setQueueState] = useState<QueueState>(createInitialQueueState);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [measuredDurationSec, setMeasuredDurationSec] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => loadInitialVolume());
  const [isMuted, setIsMuted] = useState(false);
  const [notice, setNotice] = useState<PlayerNotice | null>(null);
  const [playerHost, setPlayerHost] = useState<HTMLElement | null>(null);
  const [remountNonce, setRemountNonce] = useState(0);

  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const mountedHostRef = useRef<HTMLElement | null>(null);
  const playerTokenRef = useRef(0);
  const isPlayerReadyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const resumeSeekRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number>(0);
  const desiredPlayingRef = useRef<boolean>(false);
  const lastToggleIntentRef = useRef<{ playing: boolean; at: number } | null>(null);
  const lastCompletedKeyRef = useRef<string | null>(null);
  const retryStateRef = useRef<RetryState>(createIdleRetryState());
  const queueStateRef = useRef(queueState);
  const onTrackStartedRef = useRef(onTrackStarted);
  const currentTimeRef = useRef(currentTimeSec);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(isMuted);

  useEffect(() => {
    onTrackStartedRef.current = onTrackStarted;
  }, [onTrackStarted]);

  useEffect(() => {
    queueStateRef.current = queueState;
  }, [queueState]);

  useEffect(() => {
    currentTimeRef.current = currentTimeSec;
  }, [currentTimeSec]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  const currentTrack = useMemo(() => getCurrentTrack(queueState), [queueState]);
  const durationSec = measuredDurationSec > 0 ? measuredDurationSec : currentTrack?.durationSec ?? 0;

  const pushNotice = useCallback(
    (kind: 'info' | 'warning', message: string, youtubeUrl?: string) => {
      setNotice({ id: Date.now(), kind, message, youtubeUrl });
    },
    [],
  );

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const attachPlayerHost = useCallback((element: HTMLElement | null) => {
    setPlayerHost(element);
  }, []);

  const clearPendingRetry = useCallback(() => {
    if (retryStateRef.current.timerId !== null) {
      window.clearTimeout(retryStateRef.current.timerId);
      retryStateRef.current.timerId = null;
    }
  }, []);

  const handleTrackCompleted = useCallback((playerTarget: YTPlayer | null) => {
    const activeState = queueStateRef.current;
    const current = getCurrentTrack(activeState);
    if (!current) return;

    const completionKey = `${activeState.currentIndex}:${current.id}:${Math.floor(currentTimeRef.current)}`;
    if (lastCompletedKeyRef.current === completionKey && activeState.repeat !== 'one') {
      return;
    }
    lastCompletedKeyRef.current = completionKey;

    if (activeState.repeat === 'one') {
      desiredPlayingRef.current = true;
      setIsPlaying(true);
      setIsBuffering(false);
      setCurrentTimeSec(0);
      playerTarget?.seekTo(0, true);
      playerTarget?.playVideo();
      return;
    }

    const advanced = advanceNextTrack(activeState, { manual: false });
    if (!advanced.reachedEnd) {
      const nextItem = getCurrentTrack(advanced.state);
      desiredPlayingRef.current = true;
      setCurrentTimeSec(0);
      setMeasuredDurationSec(nextItem?.durationSec ?? 0);
      setIsBuffering(true);
      setIsPlaying(true);
      if (nextItem) {
        onTrackStartedRef.current?.(nextItem);
      }
      setQueueState(advanced.state);
      if (nextItem && nextItem.id === loadedVideoIdRef.current) {
        setIsBuffering(false);
        playerTarget?.seekTo(0, true);
        playerTarget?.playVideo();
      }
      return;
    }

    desiredPlayingRef.current = false;
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  // Initialize YT.Player when the compliant >=200x200px host mounts and a track is selected.
  const activeTrackId = currentTrack?.id ?? null;

  useEffect(() => {
    // If the DOM host changed or detached, tear down the orphaned YT.Player before remounting.
    if (mountedHostRef.current && mountedHostRef.current !== playerHost) {
      if (currentTimeRef.current > 1) {
        resumeSeekRef.current = currentTimeRef.current;
      }
      playerTokenRef.current += 1;
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors on detached host elements.
      }
      mountedHostRef.current.replaceChildren();
      ytPlayerRef.current = null;
      mountedHostRef.current = null;
      isPlayerReadyRef.current = false;
      loadedVideoIdRef.current = null;
    }

    if (!playerHost || !activeTrackId) return;
    let effectCancelled = false;

    async function mountPlayer() {
      if (ytPlayerRef.current) return;
      try {
        const YT = await loadYouTubeIframeApi();
        if (effectCancelled || !playerHost) return;

        const targetId = getCurrentTrack(queueStateRef.current)?.id;
        if (!targetId) return;

        // Create an unmanaged child node so YT.Player iframe replacement never conflicts with React's DOM node.
        playerHost.replaceChildren();
        const mountNode = document.createElement('div');
        mountNode.className = 'h-full w-full';
        playerHost.appendChild(mountNode);

        const instanceToken = ++playerTokenRef.current;
        mountedHostRef.current = playerHost;
        loadedVideoIdRef.current = targetId;

        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          enablejsapi: 1,
        };
        if (typeof window !== 'undefined' && window.location.origin) {
          playerVars.origin = window.location.origin;
        }

        ytPlayerRef.current = new YT.Player(mountNode, {
          width: '100%',
          height: '100%',
          videoId: targetId,
          playerVars,
          events: {
            onReady: (event) => {
              if (playerTokenRef.current !== instanceToken) return;
              isPlayerReadyRef.current = true;
              setIsBuffering(false);
              event.target.setVolume(volumeRef.current);
              if (mutedRef.current) event.target.mute();

              const latestId = getCurrentTrack(queueStateRef.current)?.id;
              if (latestId && latestId !== loadedVideoIdRef.current) {
                resumeSeekRef.current = 0;
                loadedVideoIdRef.current = latestId;
                event.target.loadVideoById(latestId);
                return;
              }

              if (resumeSeekRef.current > 1) {
                event.target.seekTo(resumeSeekRef.current, true);
                resumeSeekRef.current = 0;
              }
              if (desiredPlayingRef.current) {
                event.target.playVideo();
              } else {
                setIsPlaying(false);
              }
            },
            onStateChange: (event) => {
              if (playerTokenRef.current !== instanceToken) return;
              const state = event.data;
              const intent = lastToggleIntentRef.current;
              const withinToggleGrace = intent !== null && Date.now() - intent.at < 350;

              if (state === YT.PlayerState.PLAYING) {
                if (withinToggleGrace && !intent.playing) return;
                lastCompletedKeyRef.current = null;
                desiredPlayingRef.current = true;
                setIsPlaying(true);
                setIsBuffering(false);
                if (pendingSeekSecRef.current > 1) {
                  const targetSeek = pendingSeekSecRef.current;
                  pendingSeekSecRef.current = 0;
                  const currentSec = event.target?.getCurrentTime?.() ?? 0;
                  if (Math.abs(currentSec - targetSeek) > 3) {
                    event.target?.seekTo?.(targetSeek, true);
                  }
                }
                const active = getCurrentTrack(queueStateRef.current);
                if (active) onTrackStartedRef.current?.(active);
                const realDuration = Math.floor(event.target?.getDuration?.() ?? 0);
                if (realDuration > 0) setMeasuredDurationSec(realDuration);
              } else if (state === YT.PlayerState.PAUSED) {
                if (withinToggleGrace && intent.playing) return;
                desiredPlayingRef.current = false;
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === YT.PlayerState.CUED) {
                setIsBuffering(false);
                if (desiredPlayingRef.current) {
                  event.target.playVideo();
                }
              } else if (state === YT.PlayerState.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT.PlayerState.ENDED) {
                handleTrackCompleted(event.target);
              }
            },
            onError: (event) => {
              if (playerTokenRef.current !== instanceToken) return;
              const failedTrack = getCurrentTrack(queueStateRef.current);
              if (!failedTrack) {
                setIsPlaying(false);
                setIsBuffering(false);
                return;
              }

              const errorCode = event.data;
              const playerText = tRef.current.player;
              const now = Date.now();
              const inSameBurst =
                retryStateRef.current.trackId === failedTrack.id &&
                now - retryStateRef.current.lastErrorAt < CODE_5_RETRY_WINDOW_MS;
              const resumeAt =
                errorCode === 5
                  ? Math.max(
                      inSameBurst ? retryStateRef.current.resumeAtSec : 0,
                      Math.floor(currentTimeRef.current),
                    )
                  : 0;

              // Transient HTML5/MSE errors (code 5) often happen mid-stream; retry cleanly at current timestamp first.
              if (errorCode === 5) {
                const nextAttempt = inSameBurst ? retryStateRef.current.count + 1 : 1;

                if (nextAttempt <= CODE_5_RETRY_LIMIT) {
                  clearPendingRetry();
                  desiredPlayingRef.current = true;
                  setIsBuffering(true);
                  retryStateRef.current = {
                    trackId: failedTrack.id,
                    count: nextAttempt,
                    lastErrorAt: now,
                    resumeAtSec: resumeAt,
                    timerId: null,
                  };

                  const delayMs =
                    nextAttempt === 1
                      ? CODE_5_SOFT_RETRY_DELAY_MS
                      : CODE_5_REMOUNT_RETRY_DELAY_MS;

                  retryStateRef.current.timerId = window.setTimeout(() => {
                    retryStateRef.current.timerId = null;
                    if (playerTokenRef.current !== instanceToken || !desiredPlayingRef.current) {
                      return;
                    }
                    const activeNow = getCurrentTrack(queueStateRef.current);
                    if (!activeNow || activeNow.id !== failedTrack.id) return;

                    if (nextAttempt === 1 && ytPlayerRef.current && isPlayerReadyRef.current) {
                      pendingSeekSecRef.current = resumeAt > 1 ? resumeAt : 0;
                      setIsPlaying(true);
                      ytPlayerRef.current.loadVideoById(
                        failedTrack.id,
                        resumeAt > 1 ? resumeAt : undefined,
                      );
                      return;
                    }

                    // Attempt 2: destroy wedged YT.Player iframe and remount fresh at resumeAt.
                    resumeSeekRef.current = resumeAt > 1 ? resumeAt : 0;
                    pendingSeekSecRef.current = 0;
                    playerTokenRef.current += 1;
                    try {
                      ytPlayerRef.current?.destroy();
                    } catch {
                      // Ignore teardown errors during recovery remount.
                    }
                    mountedHostRef.current?.replaceChildren();
                    ytPlayerRef.current = null;
                    mountedHostRef.current = null;
                    isPlayerReadyRef.current = false;
                    loadedVideoIdRef.current = null;
                    setIsPlaying(true);
                    setRemountNonce((n) => n + 1);
                  }, delayMs);
                  return;
                }
              }

              clearPendingRetry();
              retryStateRef.current = createIdleRetryState();

              // Before skipping to another artist/song, try another playable upload of the same song.
              const fallbackId = findFallbackTrackId(queueStateRef.current, failedTrack);

              if (fallbackId) {
                resumeSeekRef.current = resumeAt > 1 ? resumeAt : 0;
                pendingSeekSecRef.current = 0;
                desiredPlayingRef.current = true;
                setIsPlaying(true);
                setIsBuffering(true);
                pushNotice('info', playerText.switchedFallback(failedTrack.title));
                setQueueState((prev) =>
                  replaceTrackVideoWithFallback(prev, failedTrack.id, fallbackId),
                );
                return;
              }

              setIsPlaying(false);
              setIsBuffering(false);
              const isEmbedBlocked = errorCode === 101 || errorCode === 150 || errorCode === 100;
              const result = markTrackFailedAndAdvance(queueStateRef.current, failedTrack.id);
              const watchUrl = `https://www.youtube.com/watch?v=${failedTrack.id}`;

              if (isEmbedBlocked) {
                pushNotice(
                  'warning',
                  result.exhausted
                    ? playerText.embedBlockedOnly(failedTrack.title)
                    : playerText.embedBlockedNext(failedTrack.title),
                  watchUrl,
                );
              } else if (errorCode === 5) {
                pushNotice(
                  'warning',
                  result.exhausted
                    ? playerText.html5ErrorOnly(failedTrack.title)
                    : playerText.html5ErrorNext(failedTrack.title),
                  watchUrl,
                );
              } else {
                pushNotice(
                  'warning',
                  playerText.playFailedCode(failedTrack.title, errorCode),
                  watchUrl,
                );
              }

              if (!result.exhausted) {
                resumeSeekRef.current = 0;
                pendingSeekSecRef.current = 0;
                desiredPlayingRef.current = true;
                setQueueState(result.state);
              }
            },
          },
        });
      } catch (err) {
        if (!effectCancelled) {
          setIsBuffering(false);
          pushNotice(
            'warning',
            err instanceof Error ? err.message : tRef.current.player.youtubeApiFailed,
          );
        }
      }
    }

    if (!ytPlayerRef.current) {
      void mountPlayer();
    } else if (isPlayerReadyRef.current && loadedVideoIdRef.current !== activeTrackId) {
      const seekStart = resumeSeekRef.current > 1 ? Math.floor(resumeSeekRef.current) : 0;
      resumeSeekRef.current = 0;
      pendingSeekSecRef.current = seekStart;
      lastCompletedKeyRef.current = null;
      loadedVideoIdRef.current = activeTrackId;
      ytPlayerRef.current.loadVideoById(activeTrackId, seekStart > 0 ? seekStart : undefined);
    }

    return () => {
      effectCancelled = true;
    };
  }, [playerHost, activeTrackId, remountNonce, pushNotice, handleTrackCompleted, clearPendingRetry]);

  // Cleanup player instance when provider unmounts.
  useEffect(() => {
    return () => {
      clearPendingRetry();
      playerTokenRef.current += 1;
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors during fast unmount.
      }
      ytPlayerRef.current = null;
      mountedHostRef.current = null;
      isPlayerReadyRef.current = false;
      loadedVideoIdRef.current = null;
    };
  }, [clearPendingRetry]);

  // Poll playback progress and fallback end-of-track completion while playing.
  useEffect(() => {
    if (!isPlaying) return;
    const intervalId = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || !isPlayerReadyRef.current) return;
      try {
        const ytState = player.getPlayerState?.();
        if (ytState === 0) {
          handleTrackCompleted(player);
          return;
        }
        if (ytState === 1 || ytState === 2 || ytState === 5) {
          setIsBuffering(false);
        }
        const elapsed = player.getCurrentTime();
        const total = player.getDuration();
        const awaitingRecoverySeek =
          retryStateRef.current.timerId !== null || pendingSeekSecRef.current > 1;
        if (Number.isFinite(elapsed) && (!awaitingRecoverySeek || elapsed > 1)) {
          setCurrentTimeSec(elapsed);
        }
        if (Number.isFinite(total) && total > 0) {
          setMeasuredDurationSec(Math.floor(total));
          if (ytState !== 1 && ytState !== 3 && total > 3 && elapsed >= total - 0.35) {
            handleTrackCompleted(player);
          }
        }
      } catch {
        // Ignore transient YT bridge errors.
      }
    }, 500);
    return () => window.clearInterval(intervalId);
  }, [isPlaying, handleTrackCompleted]);

  // Sync active track thumbnail into Material You Dynamic Theme.
  useEffect(() => {
    if (!activeTrackId) {
      applyTrackSeed(null);
      return;
    }

    let cancelled = false;
    async function syncPalette(videoId: string) {
      try {
        const res = await fetch(`/api/youtube/palette?videoId=${videoId}`);
        const json = (await res.json()) as { ok: boolean; data?: { seedHex?: string } };
        if (!cancelled && json.ok && json.data?.seedHex) {
          applyTrackSeed(json.data.seedHex);
        }
      } catch {
        // Keep current palette silently if thumbnail palette fetch fails.
      }
    }

    void syncPalette(activeTrackId);
    return () => {
      cancelled = true;
    };
  }, [activeTrackId, applyTrackSeed]);

  const playTrack = useCallback(
    (track: Track, contextList?: readonly Track[]) => {
      clearPendingRetry();
      retryStateRef.current = createIdleRetryState(track.id);
      resumeSeekRef.current = 0;
      pendingSeekSecRef.current = 0;
      lastCompletedKeyRef.current = null;
      setCurrentTimeSec(0);
      setMeasuredDurationSec(track.durationSec);
      setIsBuffering(!isPlayerReadyRef.current);
      desiredPlayingRef.current = true;
      lastToggleIntentRef.current = { playing: true, at: Date.now() };
      setIsPlaying(true);
      onTrackStartedRef.current?.(track);
      setQueueState((prev) => playTrackInQueue(prev, track, contextList));
      if (ytPlayerRef.current && isPlayerReadyRef.current && loadedVideoIdRef.current === track.id) {
        setIsBuffering(false);
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
      }
    },
    [clearPendingRetry],
  );

  const playQueueIndex = useCallback(
    (index: number) => {
      const targetTrack = queueStateRef.current.queue[index];
      clearPendingRetry();
      retryStateRef.current = createIdleRetryState(targetTrack?.id ?? '');
      resumeSeekRef.current = 0;
      pendingSeekSecRef.current = 0;
      lastCompletedKeyRef.current = null;
      setCurrentTimeSec(0);
      setMeasuredDurationSec(targetTrack?.durationSec ?? 0);
      setIsBuffering(!isPlayerReadyRef.current);
      desiredPlayingRef.current = true;
      lastToggleIntentRef.current = { playing: true, at: Date.now() };
      setIsPlaying(true);
      if (targetTrack) {
        onTrackStartedRef.current?.(targetTrack);
      }
      setQueueState((prev) => selectQueueIndex(prev, index));
      if (
        targetTrack &&
        ytPlayerRef.current &&
        isPlayerReadyRef.current &&
        loadedVideoIdRef.current === targetTrack.id
      ) {
        setIsBuffering(false);
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
      }
    },
    [clearPendingRetry],
  );

  const togglePlayPause = useCallback(() => {
    const nextPlaying = !isPlaying;
    if (!nextPlaying) {
      clearPendingRetry();
    }
    desiredPlayingRef.current = nextPlaying;
    lastToggleIntentRef.current = { playing: nextPlaying, at: Date.now() };
    setIsPlaying(nextPlaying);
    setIsBuffering(false);

    const player = ytPlayerRef.current;
    if (!player || !isPlayerReadyRef.current) return;
    if (nextPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [isPlaying, clearPendingRetry]);

  const next = useCallback(() => {
    clearPendingRetry();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    const activeState = queueStateRef.current;
    const result = advanceNextTrack(activeState, { manual: true });
    lastCompletedKeyRef.current = null;
    setCurrentTimeSec(0);
    if (result.reachedEnd) {
      retryStateRef.current = createIdleRetryState();
      desiredPlayingRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }

    const nextItem = getCurrentTrack(result.state);
    retryStateRef.current = createIdleRetryState(nextItem?.id ?? '');
    setMeasuredDurationSec(nextItem?.durationSec ?? 0);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setIsPlaying(true);
    setIsBuffering(!isPlayerReadyRef.current);
    if (nextItem) {
      onTrackStartedRef.current?.(nextItem);
    }
    setQueueState(result.state);
    if (
      nextItem &&
      ytPlayerRef.current &&
      isPlayerReadyRef.current &&
      loadedVideoIdRef.current === nextItem.id
    ) {
      setIsBuffering(false);
      ytPlayerRef.current.seekTo(0, true);
      ytPlayerRef.current.playVideo();
    }
  }, [clearPendingRetry]);

  const prev = useCallback(() => {
    clearPendingRetry();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    const result = rewindPrevTrack(queueStateRef.current, currentTimeRef.current);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setIsPlaying(true);
    if (result.restartCurrent) {
      setCurrentTimeSec(0);
      setIsBuffering(false);
      ytPlayerRef.current?.seekTo(0, true);
      ytPlayerRef.current?.playVideo();
      return;
    }
    const prevItem = getCurrentTrack(result.state);
    retryStateRef.current = createIdleRetryState(prevItem?.id ?? '');
    lastCompletedKeyRef.current = null;
    setCurrentTimeSec(0);
    setMeasuredDurationSec(prevItem?.durationSec ?? 0);
    setIsBuffering(!isPlayerReadyRef.current);
    if (prevItem) {
      onTrackStartedRef.current?.(prevItem);
    }
    setQueueState(result.state);
  }, [clearPendingRetry]);

  const seekTo = useCallback((seconds: number) => {
    const clamped = Math.max(0, seconds);
    pendingSeekSecRef.current = 0;
    retryStateRef.current.resumeAtSec = clamped;
    setCurrentTimeSec(clamped);
    if (ytPlayerRef.current && isPlayerReadyRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVolume)));
    setVolumeState(clamped);
    if (clamped > 0 && mutedRef.current) {
      setIsMuted(false);
      ytPlayerRef.current?.unMute();
    }
    ytPlayerRef.current?.setVolume(clamped);
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (ytPlayerRef.current && isPlayerReadyRef.current) {
        if (nextMuted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      }
      return nextMuted;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setQueueState((prev) => toggleQueueShuffle(prev));
  }, []);

  const cycleRepeat = useCallback(() => {
    setQueueState((prev) => cycleQueueRepeat(prev));
  }, []);

  const addToQueue = useCallback(
    (track: Track) => {
      setQueueState((prev) => addTrackToQueue(prev, track));
      pushNotice('info', tRef.current.player.addedToQueueNotice(track.title));
    },
    [pushNotice],
  );

  const playNext = useCallback(
    (track: Track) => {
      setQueueState((prev) => insertPlayNext(prev, track));
      pushNotice('info', tRef.current.player.playNextNotice(track.title));
    },
    [pushNotice],
  );

  const replaceUpcoming = useCallback((anchorTrackId: string, tracks: readonly Track[]) => {
    setQueueState((prev) => replaceUpcomingQueue(prev, anchorTrackId, tracks));
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueueState((prev) => removeQueueItem(prev, index));
  }, []);

  const clearQueue = useCallback(() => {
    clearPendingRetry();
    retryStateRef.current = createIdleRetryState();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    lastCompletedKeyRef.current = null;
    desiredPlayingRef.current = false;
    lastToggleIntentRef.current = { playing: false, at: Date.now() };
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);
    loadedVideoIdRef.current = null;
    try {
      ytPlayerRef.current?.stopVideo();
    } catch {
      // Ignore stop errors if player not ready.
    }
    setQueueState((prev) => clearAllQueue(prev));
  }, [clearPendingRetry]);

  // Sync browser MediaSession metadata & OS media keys.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentTrack) {
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.channelTitle,
        album: 'ArcTune',
        artwork: [
          {
            src: currentTrack.thumbnailUrl,
            sizes: '480x360',
            type: 'image/jpeg',
          },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        desiredPlayingRef.current = true;
        lastToggleIntentRef.current = { playing: true, at: Date.now() };
        setIsPlaying(true);
        ytPlayerRef.current?.playVideo();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        desiredPlayingRef.current = false;
        lastToggleIntentRef.current = { playing: false, at: Date.now() };
        setIsPlaying(false);
        ytPlayerRef.current?.pauseVideo();
      });
      navigator.mediaSession.setActionHandler('previoustrack', prev);
      navigator.mediaSession.setActionHandler('nexttrack', next);
    } catch {
      // Ignore unsupported MediaSession operations in restricted browsers.
    }
  }, [currentTrack, prev, next]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue: queueState.queue,
      currentTrack,
      currentIndex: queueState.currentIndex,
      shuffle: queueState.shuffle,
      repeat: queueState.repeat,
      isPlaying,
      isBuffering,
      currentTimeSec,
      durationSec,
      volume,
      isMuted,
      notice,
      attachPlayerHost,
      playTrack,
      playQueueIndex,
      togglePlayPause,
      next,
      prev,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
      replaceUpcoming,
      removeFromQueue,
      clearQueue,
      dismissNotice,
    }),
    [
      queueState.queue,
      queueState.currentIndex,
      queueState.shuffle,
      queueState.repeat,
      currentTrack,
      isPlaying,
      isBuffering,
      currentTimeSec,
      durationSec,
      volume,
      isMuted,
      notice,
      attachPlayerHost,
      playTrack,
      playQueueIndex,
      togglePlayPause,
      next,
      prev,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
      replaceUpcoming,
      removeFromQueue,
      clearQueue,
      dismissNotice,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

/** Access playback controls and active queue state inside PlayerProvider. */
export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used inside PlayerProvider');
  }
  return ctx;
}

/** Optional player hook for components that may render standalone in isolated tests. */
export function useOptionalPlayer(): PlayerContextValue | null {
  return useContext(PlayerContext);
}
