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
  toggleShuffle as toggleQueueShuffle,
  type QueueState,
} from '@/lib/player/queueReducer';
import { loadYouTubeIframeApi, type YTPlayer } from '@/lib/player/youtubeIframeLoader';
import { useTheme } from '@/context/ThemeContext';

const VOLUME_STORAGE_KEY = 'arctune:v1:volume';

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
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  dismissNotice: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function loadInitialVolume(): number {
  if (typeof window === 'undefined') return 80;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0 && num <= 100) return num;
  } catch {
    // Ignore storage access errors.
  }
  return 80;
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
  const [queueState, setQueueState] = useState<QueueState>(createInitialQueueState);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [measuredDurationSec, setMeasuredDurationSec] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => loadInitialVolume());
  const [isMuted, setIsMuted] = useState(false);
  const [notice, setNotice] = useState<PlayerNotice | null>(null);
  const [playerHost, setPlayerHost] = useState<HTMLElement | null>(null);

  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const mountedHostRef = useRef<HTMLElement | null>(null);
  const isPlayerReadyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const resumeSeekRef = useRef<number>(0);
  const desiredPlayingRef = useRef<boolean>(false);
  const lastToggleIntentRef = useRef<{ playing: boolean; at: number } | null>(null);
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

  // Initialize YT.Player when the compliant >=200x200px host mounts and a track is selected.
  const activeTrackId = currentTrack?.id ?? null;

  useEffect(() => {
    // If the DOM host changed or detached, tear down the orphaned YT.Player before remounting.
    if (mountedHostRef.current && mountedHostRef.current !== playerHost) {
      if (currentTimeRef.current > 1) {
        resumeSeekRef.current = currentTimeRef.current;
      }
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
    let disposed = false;

    async function mountPlayer() {
      if (ytPlayerRef.current) return;
      try {
        const YT = await loadYouTubeIframeApi();
        if (disposed || !playerHost) return;

        const targetId = getCurrentTrack(queueStateRef.current)?.id;
        if (!targetId) return;

        // Create an unmanaged child node so YT.Player iframe replacement never conflicts with React's DOM node.
        playerHost.replaceChildren();
        const mountNode = document.createElement('div');
        mountNode.className = 'h-full w-full';
        playerHost.appendChild(mountNode);

        mountedHostRef.current = playerHost;
        loadedVideoIdRef.current = targetId;
        ytPlayerRef.current = new YT.Player(mountNode, {
          width: '100%',
          height: '100%',
          videoId: targetId,
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
          },
          events: {
            onReady: (event) => {
              if (disposed) return;
              isPlayerReadyRef.current = true;
              event.target.setVolume(volumeRef.current);
              if (mutedRef.current) event.target.mute();
              if (resumeSeekRef.current > 1) {
                event.target.seekTo(resumeSeekRef.current, true);
                resumeSeekRef.current = 0;
              }
              if (desiredPlayingRef.current) {
                event.target.playVideo();
              } else {
                setIsPlaying(false);
                setIsBuffering(false);
              }
            },
            onStateChange: (event) => {
              if (disposed) return;
              const state = event.data;
              const intent = lastToggleIntentRef.current;
              const withinToggleGrace = intent !== null && Date.now() - intent.at < 350;

              if (state === YT.PlayerState.PLAYING) {
                if (withinToggleGrace && !intent.playing) return;
                desiredPlayingRef.current = true;
                setIsPlaying(true);
                setIsBuffering(false);
                const active = getCurrentTrack(queueStateRef.current);
                if (active) onTrackStartedRef.current?.(active);
                const realDuration = Math.floor(event.target?.getDuration?.() ?? 0);
                if (realDuration > 0) setMeasuredDurationSec(realDuration);
              } else if (state === YT.PlayerState.PAUSED) {
                if (withinToggleGrace && intent.playing) return;
                desiredPlayingRef.current = false;
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === YT.PlayerState.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT.PlayerState.ENDED) {
                desiredPlayingRef.current = false;
                setIsPlaying(false);
                setIsBuffering(false);
                const activeState = queueStateRef.current;
                if (activeState.repeat === 'one') {
                  desiredPlayingRef.current = true;
                  setIsPlaying(true);
                  event.target.seekTo(0, true);
                  event.target.playVideo();
                  return;
                }
                const advanced = advanceNextTrack(activeState, { manual: false });
                if (!advanced.reachedEnd) {
                  desiredPlayingRef.current = true;
                  setQueueState(advanced.state);
                }
              }
            },
            onError: (event) => {
              if (disposed) return;
              setIsPlaying(false);
              setIsBuffering(false);
              const failedTrack = getCurrentTrack(queueStateRef.current);
              if (!failedTrack) return;

              const isEmbedBlocked = event.data === 101 || event.data === 150 || event.data === 100;
              const result = markTrackFailedAndAdvance(queueStateRef.current, failedTrack.id);

              if (isEmbedBlocked) {
                pushNotice(
                  'warning',
                  result.exhausted
                    ? `"${failedTrack.title}" tidak mengizinkan pemutaran embed. Buka langsung di YouTube.`
                    : `"${failedTrack.title}" tidak mengizinkan pemutaran embed. Melompat ke lagu berikutnya.`,
                  `https://www.youtube.com/watch?v=${failedTrack.id}`,
                );
              } else {
                pushNotice('warning', `Gagal memutar "${failedTrack.title}" (kode ${event.data}).`);
              }

              if (!result.exhausted) {
                setQueueState(result.state);
              }
            },
          },
        });
      } catch (err) {
        if (!disposed) {
          pushNotice(
            'warning',
            err instanceof Error ? err.message : 'Gagal memuat YouTube Player API.',
          );
        }
      }
    }

    if (!ytPlayerRef.current) {
      void mountPlayer();
    } else if (isPlayerReadyRef.current && loadedVideoIdRef.current !== activeTrackId) {
      resumeSeekRef.current = 0;
      loadedVideoIdRef.current = activeTrackId;
      ytPlayerRef.current.loadVideoById(activeTrackId);
    }

    return () => {
      disposed = true;
    };
  }, [playerHost, activeTrackId, pushNotice]);

  // Cleanup player instance when provider unmounts.
  useEffect(() => {
    return () => {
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
  }, []);

  // Poll playback progress while playing.
  useEffect(() => {
    if (!isPlaying) return;
    const intervalId = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || !isPlayerReadyRef.current) return;
      try {
        const elapsed = player.getCurrentTime();
        const total = player.getDuration();
        if (Number.isFinite(elapsed)) setCurrentTimeSec(elapsed);
        if (Number.isFinite(total) && total > 0) setMeasuredDurationSec(Math.floor(total));
      } catch {
        // Ignore transient YT bridge errors.
      }
    }, 500);
    return () => window.clearInterval(intervalId);
  }, [isPlaying]);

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

  const playTrack = useCallback((track: Track, contextList?: readonly Track[]) => {
    setCurrentTimeSec(0);
    setMeasuredDurationSec(track.durationSec);
    setIsBuffering(true);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setIsPlaying(true);
    onTrackStartedRef.current?.(track);
    setQueueState((prev) => playTrackInQueue(prev, track, contextList));
    if (ytPlayerRef.current && isPlayerReadyRef.current && loadedVideoIdRef.current === track.id) {
      ytPlayerRef.current.seekTo(0, true);
      ytPlayerRef.current.playVideo();
    }
  }, []);

  const playQueueIndex = useCallback((index: number) => {
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);
    setIsBuffering(true);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setIsPlaying(true);
    setQueueState((prev) => selectQueueIndex(prev, index));
  }, []);

  const togglePlayPause = useCallback(() => {
    const nextPlaying = !isPlaying;
    desiredPlayingRef.current = nextPlaying;
    lastToggleIntentRef.current = { playing: nextPlaying, at: Date.now() };
    setIsPlaying(nextPlaying);
    if (!nextPlaying) setIsBuffering(false);

    const player = ytPlayerRef.current;
    if (!player || !isPlayerReadyRef.current) return;
    if (nextPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [isPlaying]);

  const next = useCallback(() => {
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setQueueState((prev) => {
      const result = advanceNextTrack(prev, { manual: true });
      if (result.reachedEnd) {
        desiredPlayingRef.current = false;
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
      }
      return result.state;
    });
  }, []);

  const prev = useCallback(() => {
    const result = rewindPrevTrack(queueStateRef.current, currentTimeRef.current);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    setIsPlaying(true);
    if (result.restartCurrent) {
      setCurrentTimeSec(0);
      ytPlayerRef.current?.seekTo(0, true);
      return;
    }
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);
    setQueueState(result.state);
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const clamped = Math.max(0, seconds);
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
      pushNotice('info', `"${track.title}" ditambahkan ke antrean.`);
    },
    [pushNotice],
  );

  const playNext = useCallback(
    (track: Track) => {
      setQueueState((prev) => insertPlayNext(prev, track));
      pushNotice('info', `"${track.title}" akan diputar berikutnya.`);
    },
    [pushNotice],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueueState((prev) => removeQueueItem(prev, index));
  }, []);

  const clearQueue = useCallback(() => {
    desiredPlayingRef.current = false;
    lastToggleIntentRef.current = { playing: false, at: Date.now() };
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);
    loadedVideoIdRef.current = null;
    try {
      ytPlayerRef.current?.stopVideo();
    } catch {
      // Ignore stop errors if player not ready.
    }
    setQueueState((prev) => clearAllQueue(prev));
  }, []);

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
