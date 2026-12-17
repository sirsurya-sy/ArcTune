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
  clearUpcomingQueue as clearUpcomingQueueItems,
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
import {
  AUTO_CROSSFADE_TRIGGER_SEC,
  CROSSFADE_AUTO_MS,
  CROSSFADE_MANUAL_MS,
  END_FADE_WINDOW_SEC,
  FADE_IN_PLAY_MS,
  FADE_IN_RESUME_MS,
  FADE_OUT_PAUSE_MS,
  FADE_OUT_STOP_MS,
  MIN_TRACK_SEC_FOR_AUTO_CROSSFADE,
  MIN_TRACK_SEC_FOR_END_FADE,
  computeEffectiveDeckVolume,
  createIdleEnvelope,
  startEnvelope,
  stepEnvelope,
  type DeckEnvelope,
  type DeckIndex,
  type FadeCurve,
} from '@/lib/player/audioTransitions';
import { getAllCachedSearchTracks } from '@/lib/search/searchCache';
import {
  buildRecommendedQueueTracks,
  extractSongIdentity,
  inferTrackProfile,
  isSameUnderlyingSong,
} from '@/lib/music/recommendations';
import { RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
import { buildApiUrl, getYouTubePlayerOrigin } from '@/lib/api/config';
import { loadYouTubeIframeApi, type YTPlayer } from '@/lib/player/youtubeIframeLoader';
import { fetchTrackSeed, getCachedTrackSeed } from '@/lib/theme/cardPaletteCache';
import { useTheme } from '@/context/ThemeContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

const VOLUME_STORAGE_KEY = 'arctune:v1:volume';
const CODE_5_RETRY_LIMIT = 2;
const CODE_5_RETRY_WINDOW_MS = 20_000;
const CODE_5_SOFT_RETRY_DELAY_MS = 450;
const CODE_5_REMOUNT_RETRY_DELAY_MS = 600;
const TOGGLE_GRACE_MS = 450;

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
  getLivePlaybackTimeSec: () => number;
  durationSec: number;
  volume: number;
  isMuted: boolean;
  notice: PlayerNotice | null;
  activeDeck: DeckIndex;
  isCrossfading: boolean;
  sleepTimerMode: 'off' | 'duration' | 'end-of-track';
  sleepTimerRemainingSec: number;
  attachPlayerHost: (element: HTMLElement | null) => void;
  attachDeckHost: (deck: DeckIndex, element: HTMLElement | null) => void;
  playTrack: (
    track: Track,
    contextList?: readonly Track[],
    options?: { skipAutoRecommendFetch?: boolean },
  ) => void;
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
  clearUpcomingQueue: () => void;
  clearQueue: () => void;
  dismissNotice: () => void;
  setSleepTimerMinutes: (minutes: number) => void;
  setSleepTimerEndOfTrack: () => void;
  cancelSleepTimer: () => void;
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

interface AutoCueState {
  outgoingDeck: DeckIndex;
  incomingDeck: DeckIndex;
  track: Track;
  nextState: QueueState;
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

/** Coordinates dual-deck playback, smooth fade/crossfade audio envelopes, queue state, MediaSession controls, and Material You theming. */
export function PlayerProvider({
  children,
  onTrackStarted,
}: {
  children: ReactNode;
  onTrackStarted?: (track: Track) => void;
}) {
  const { settings: themeSettings, applyTrackSeed } = useTheme();
  const crossfadeEnabledRef = useRef(themeSettings.crossfadeEnabled && !themeSettings.lowEndMode);
  const audioFadeEnabledRef = useRef(themeSettings.audioFadeEnabled);
  const autoRecommendEnabledRef = useRef(themeSettings.autoRecommendEnabled);
  useEffect(() => {
    crossfadeEnabledRef.current = themeSettings.crossfadeEnabled && !themeSettings.lowEndMode;
  }, [themeSettings.crossfadeEnabled, themeSettings.lowEndMode]);
  useEffect(() => {
    audioFadeEnabledRef.current = themeSettings.audioFadeEnabled;
  }, [themeSettings.audioFadeEnabled]);
  useEffect(() => {
    autoRecommendEnabledRef.current = themeSettings.autoRecommendEnabled;
  }, [themeSettings.autoRecommendEnabled]);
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
  const [activeDeck, setActiveDeck] = useState<DeckIndex>(0);
  const [isCrossfading, setIsCrossfading] = useState(false);
  const [sleepTimerMode, setSleepTimerMode] = useState<'off' | 'duration' | 'end-of-track'>('off');
  const [sleepTimerEndAt, setSleepTimerEndAt] = useState<number | null>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState(0);
  const sleepTimerModeRef = useRef<'off' | 'duration' | 'end-of-track'>('off');
  const remoteFallbackAttemptedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    sleepTimerModeRef.current = sleepTimerMode;
  }, [sleepTimerMode]);
  const [deckHosts, setDeckHosts] = useState<[HTMLElement | null, HTMLElement | null]>([
    null,
    null,
  ]);
  const [remountNonce, setRemountNonce] = useState(0);

  const deckHostsRef = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const ytPlayersRef = useRef<[YTPlayer | null, YTPlayer | null]>([null, null]);
  const mountedHostsRef = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const mountingDecksRef = useRef<[boolean, boolean]>([false, false]);
  const playerTokensRef = useRef<[number, number]>([0, 0]);
  const deckReadyRef = useRef<[boolean, boolean]>([false, false]);
  const loadedVideoIdsRef = useRef<[string | null, string | null]>([null, null]);
  const targetVideoIdsRef = useRef<[string | null, string | null]>([null, null]);
  const activeDeckRef = useRef<DeckIndex>(0);
  const isPlayingRef = useRef(false);
  const unmountedRef = useRef(false);

  const envelopesRef = useRef<[DeckEnvelope, DeckEnvelope]>([
    createIdleEnvelope(1),
    createIdleEnvelope(0),
  ]);
  const shouldFadeInOnPlayRef = useRef<[boolean, boolean]>([false, false]);
  const deckFadeInDurationRef = useRef<[number, number]>([FADE_IN_PLAY_MS, FADE_IN_PLAY_MS]);
  const fadeIntervalRef = useRef<number | null>(null);
  const autoCueRef = useRef<AutoCueState | null>(null);
  const endFadeTrackKeyRef = useRef<string | null>(null);

  const resumeSeekRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number>(0);
  const clockAnchorRef = useRef<{ timeSec: number; perfMs: number; playing: boolean }>({
    timeSec: 0,
    perfMs: 0,
    playing: false,
  });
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

  const syncIsPlaying = useCallback((nextPlaying: boolean) => {
    isPlayingRef.current = nextPlaying;
    clockAnchorRef.current = {
      timeSec: currentTimeRef.current,
      perfMs: typeof performance !== 'undefined' ? performance.now() : 0,
      playing: nextPlaying,
    };
    setIsPlaying(nextPlaying);
  }, []);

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

  const attachDeckHost = useCallback((deck: DeckIndex, element: HTMLElement | null) => {
    if (deckHostsRef.current[deck] === element) return;
    const nextTuple: [HTMLElement | null, HTMLElement | null] =
      deck === 0 ? [element, deckHostsRef.current[1]] : [deckHostsRef.current[0], element];
    deckHostsRef.current = nextTuple;
    setDeckHosts(nextTuple);
  }, []);

  const attachPlayerHost = useCallback(
    (element: HTMLElement | null) => {
      attachDeckHost(0, element);
    },
    [attachDeckHost],
  );

  const clearPendingRetry = useCallback(() => {
    if (retryStateRef.current.timerId !== null) {
      window.clearTimeout(retryStateRef.current.timerId);
      retryStateRef.current.timerId = null;
    }
  }, []);

  const applyDeckVolume = useCallback((deckIdx: DeckIndex, explicitGain?: number) => {
    const player = ytPlayersRef.current[deckIdx];
    if (!player || !deckReadyRef.current[deckIdx]) return;
    const gain = explicitGain ?? envelopesRef.current[deckIdx].gain;
    const effective = computeEffectiveDeckVolume(volumeRef.current, mutedRef.current, gain);
    try {
      if (mutedRef.current) {
        player.mute();
      } else {
        if (player.isMuted?.()) {
          player.unMute();
        }
        player.setVolume(effective);
      }
    } catch {
      // Ignore YT bridge volume sync errors during teardown.
    }
  }, []);

  const stopFadeLoop = useCallback(() => {
    if (fadeIntervalRef.current !== null) {
      window.clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }
  }, []);

  const ensureFadeLoopRunning = useCallback(() => {
    if (fadeIntervalRef.current !== null) return;
    fadeIntervalRef.current = window.setInterval(() => {
      const nowMs = Date.now();
      let anyActive = false;

      for (const deckIdx of [0, 1] as const) {
        const env = envelopesRef.current[deckIdx];
        if (!env.active) continue;

        const { envelope, completedAction } = stepEnvelope(env, nowMs);
        envelopesRef.current[deckIdx] = envelope;
        applyDeckVolume(deckIdx, envelope.gain);

        if (envelope.active) {
          anyActive = true;
          continue;
        }

        const player = ytPlayersRef.current[deckIdx];
        if (player && deckReadyRef.current[deckIdx]) {
          try {
            if (completedAction === 'pause') {
              player.setVolume(0);
              player.pauseVideo();
            } else if (completedAction === 'stop') {
              player.setVolume(0);
              player.stopVideo();
            }
          } catch {
            // Ignore YT bridge stop/pause errors during rapid state changes.
          }
        }
      }

      if (!anyActive) {
        stopFadeLoop();
        setIsCrossfading(false);
      }
    }, 20);
  }, [applyDeckVolume, stopFadeLoop]);

  const triggerDeckFadeIn = useCallback(
    (deckIdx: DeckIndex, durationMs?: number, curve: FadeCurve = 'equal-power') => {
      shouldFadeInOnPlayRef.current[deckIdx] = false;
      const rawDur = durationMs ?? deckFadeInDurationRef.current[deckIdx] ?? FADE_IN_PLAY_MS;
      const dur = audioFadeEnabledRef.current ? rawDur : 0;
      const prevEnv = envelopesRef.current[deckIdx];
      const startGain = prevEnv.active || prevEnv.gain < 0.99 ? prevEnv.gain : 0;
      envelopesRef.current[deckIdx] = startEnvelope(
        startGain,
        1,
        dur,
        Date.now(),
        curve,
        'none',
      );
      applyDeckVolume(deckIdx, startGain);
      if (envelopesRef.current[deckIdx].active) {
        ensureFadeLoopRunning();
      } else {
        applyDeckVolume(deckIdx, 1);
      }
    },
    [applyDeckVolume, ensureFadeLoopRunning],
  );

  const fadeOutDeck = useCallback(
    (
      deckIdx: DeckIndex,
      durationMs: number,
      action: 'pause' | 'stop' | 'none',
      curve: FadeCurve = 'smoothstep',
    ) => {
      const player = ytPlayersRef.current[deckIdx];
      if (!player || !deckReadyRef.current[deckIdx]) return;

      const effectiveDur = audioFadeEnabledRef.current ? durationMs : 0;
      const currentGain = envelopesRef.current[deckIdx].gain;
      if (mutedRef.current || volumeRef.current <= 0 || currentGain <= 0.02 || effectiveDur <= 0) {
        envelopesRef.current[deckIdx] = createIdleEnvelope(0);
        try {
          player.setVolume(0);
          if (action === 'pause') player.pauseVideo();
          else if (action === 'stop') player.stopVideo();
        } catch {
          // Ignore YT pause/stop errors.
        }
        return;
      }

      envelopesRef.current[deckIdx] = startEnvelope(
        currentGain,
        0,
        effectiveDur,
        Date.now(),
        curve,
        action,
      );
      ensureFadeLoopRunning();
    },
    [ensureFadeLoopRunning],
  );

  const cancelAutoCue = useCallback(() => {
    const cue = autoCueRef.current;
    if (!cue) return;
    autoCueRef.current = null;
    const standbyDeck = cue.incomingDeck;
    shouldFadeInOnPlayRef.current[standbyDeck] = false;
    targetVideoIdsRef.current[standbyDeck] = null;
    envelopesRef.current[standbyDeck] = createIdleEnvelope(0);
    const player = ytPlayersRef.current[standbyDeck];
    if (player && deckReadyRef.current[standbyDeck]) {
      try {
        player.setVolume(0);
        player.pauseVideo();
      } catch {
        // Ignore standby cleanup errors.
      }
    }
  }, []);

  const teardownDeck = useCallback((deckIdx: DeckIndex, clearHostChildren = true) => {
    playerTokensRef.current[deckIdx] += 1;
    mountingDecksRef.current[deckIdx] = false;
    try {
      ytPlayersRef.current[deckIdx]?.destroy();
    } catch {
      // Ignore cleanup errors on detached host elements.
    }
    if (clearHostChildren) {
      mountedHostsRef.current[deckIdx]?.replaceChildren();
    }
    ytPlayersRef.current[deckIdx] = null;
    mountedHostsRef.current[deckIdx] = null;
    deckReadyRef.current[deckIdx] = false;
    loadedVideoIdsRef.current[deckIdx] = null;
    shouldFadeInOnPlayRef.current[deckIdx] = false;
    envelopesRef.current[deckIdx] = createIdleEnvelope(deckIdx === activeDeckRef.current ? 1 : 0);
  }, []);

  const promoteAutoCrossfade = useCallback(
    (incomingDeck: DeckIndex) => {
      const cue = autoCueRef.current;
      if (!cue || cue.incomingDeck !== incomingDeck) return;
      autoCueRef.current = null;
      if (!desiredPlayingRef.current) {
        shouldFadeInOnPlayRef.current[incomingDeck] = false;
        targetVideoIdsRef.current[incomingDeck] = null;
        try {
          ytPlayersRef.current[incomingDeck]?.setVolume(0);
          ytPlayersRef.current[incomingDeck]?.pauseVideo();
        } catch {
          // Ignore pause errors.
        }
        return;
      }

      const outgoingDeck = cue.outgoingDeck;
      const outGain = envelopesRef.current[outgoingDeck].gain > 0 ? envelopesRef.current[outgoingDeck].gain : 1;

      envelopesRef.current[outgoingDeck] = startEnvelope(
        outGain,
        0,
        CROSSFADE_AUTO_MS,
        Date.now(),
        'equal-power',
        'pause',
      );

      activeDeckRef.current = incomingDeck;
      setActiveDeck(incomingDeck);
      setIsCrossfading(true);

      lastCompletedKeyRef.current = null;
      endFadeTrackKeyRef.current = null;
      pendingSeekSecRef.current = 0;
      resumeSeekRef.current = 0;
      loadedVideoIdsRef.current[incomingDeck] = cue.track.id;
      targetVideoIdsRef.current[incomingDeck] = cue.track.id;
      deckFadeInDurationRef.current[incomingDeck] = CROSSFADE_AUTO_MS;

      setCurrentTimeSec(0);
      setMeasuredDurationSec(cue.track.durationSec);
      setIsBuffering(false);
      syncIsPlaying(true);
      queueStateRef.current = cue.nextState;
      setQueueState(cue.nextState);
      onTrackStartedRef.current?.(cue.track);

      envelopesRef.current[incomingDeck] = createIdleEnvelope(0);
      triggerDeckFadeIn(incomingDeck, CROSSFADE_AUTO_MS, 'equal-power');
      ensureFadeLoopRunning();
    },
    [ensureFadeLoopRunning, syncIsPlaying, triggerDeckFadeIn],
  );

  const handleTrackCompleted = useCallback(
    (playerTarget: YTPlayer | null, deckIdx: DeckIndex) => {
      if (deckIdx !== activeDeckRef.current) return;

      const activeState = queueStateRef.current;
      const current = getCurrentTrack(activeState);
      if (!current) return;

      const completionKey = `${activeState.currentIndex}:${current.id}:${Math.floor(currentTimeRef.current)}`;
      if (lastCompletedKeyRef.current === completionKey && activeState.repeat !== 'one') {
        return;
      }
      lastCompletedKeyRef.current = completionKey;
      endFadeTrackKeyRef.current = null;

      if (activeState.repeat === 'one') {
        if (sleepTimerModeRef.current === 'end-of-track') {
          sleepTimerModeRef.current = 'off';
          setSleepTimerMode('off');
          setSleepTimerEndAt(null);
          setSleepTimerRemainingSec(0);
          cancelAutoCue();
          desiredPlayingRef.current = false;
          syncIsPlaying(false);
          setIsBuffering(false);
          envelopesRef.current[deckIdx] = createIdleEnvelope(1);
          pushNotice('info', tRef.current.player.sleepTimerEndedNotice);
          return;
        }
        cancelAutoCue();
        desiredPlayingRef.current = true;
        syncIsPlaying(true);
        setIsBuffering(false);
        setCurrentTimeSec(0);
        deckFadeInDurationRef.current[deckIdx] = FADE_IN_RESUME_MS;
        envelopesRef.current[deckIdx] = createIdleEnvelope(0);
        shouldFadeInOnPlayRef.current[deckIdx] = true;
        applyDeckVolume(deckIdx, 0);
        playerTarget?.seekTo(0, true);
        playerTarget?.playVideo();
        triggerDeckFadeIn(deckIdx, FADE_IN_RESUME_MS, 'equal-power');
        return;
      }

      if (sleepTimerModeRef.current === 'end-of-track') {
        sleepTimerModeRef.current = 'off';
        setSleepTimerMode('off');
        setSleepTimerEndAt(null);
        setSleepTimerRemainingSec(0);
        cancelAutoCue();
        desiredPlayingRef.current = false;
        syncIsPlaying(false);
        setIsBuffering(false);
        envelopesRef.current[deckIdx] = createIdleEnvelope(1);
        pushNotice('info', tRef.current.player.sleepTimerEndedNotice);
        return;
      }

      const cue = autoCueRef.current;
      let advanced = advanceNextTrack(activeState, { manual: false });
      if (advanced.reachedEnd && autoRecommendEnabledRef.current) {
        const legacySeedIds = RELATED_MOOD_POOL.map((item) => item.id);
        const recentQueueIds = activeState.queue.slice(-10).map((item) => item.id);
        const moodPool = buildRecommendedQueueTracks(
          current,
          [...activeState.queue, ...getAllCachedSearchTracks(), ...RELATED_MOOD_POOL],
          10,
          { excludeIds: recentQueueIds, legacySeedIds, strictLanguage: true },
        ).filter((cand) => !activeState.queue.some((q) => isSameUnderlyingSong(q, cand)));
        if (moodPool.length > 0) {
          let extended = activeState;
          for (const item of moodPool) {
            extended = addTrackToQueue(extended, item);
          }
          advanced = advanceNextTrack(extended, { manual: false });
        }
      }
      if (!advanced.reachedEnd) {
        const nextItem = getCurrentTrack(advanced.state);
        desiredPlayingRef.current = true;
        setCurrentTimeSec(0);
        setMeasuredDurationSec(nextItem?.durationSec ?? 0);
        syncIsPlaying(true);

        if (cue && nextItem && cue.track.id === nextItem.id && ytPlayersRef.current[cue.incomingDeck]) {
          autoCueRef.current = null;
          const standbyDeck = cue.incomingDeck;
          activeDeckRef.current = standbyDeck;
          setActiveDeck(standbyDeck);
          targetVideoIdsRef.current[standbyDeck] = nextItem.id;
          deckFadeInDurationRef.current[standbyDeck] = FADE_IN_PLAY_MS;
          envelopesRef.current[standbyDeck] = createIdleEnvelope(0);
          shouldFadeInOnPlayRef.current[standbyDeck] = true;
          applyDeckVolume(standbyDeck, 0);
          setIsBuffering(!deckReadyRef.current[standbyDeck]);
          if (nextItem) onTrackStartedRef.current?.(nextItem);
          queueStateRef.current = advanced.state;
          setQueueState(advanced.state);
          if (deckReadyRef.current[standbyDeck]) {
            ytPlayersRef.current[standbyDeck]?.playVideo();
            triggerDeckFadeIn(standbyDeck, FADE_IN_PLAY_MS, 'equal-power');
          }
          return;
        }

        cancelAutoCue();
        setIsBuffering(true);
        if (nextItem) {
          onTrackStartedRef.current?.(nextItem);
        }
        queueStateRef.current = advanced.state;
        setQueueState(advanced.state);
        if (nextItem) {
          targetVideoIdsRef.current[deckIdx] = nextItem.id;
          deckFadeInDurationRef.current[deckIdx] = FADE_IN_PLAY_MS;
          envelopesRef.current[deckIdx] = createIdleEnvelope(0);
          shouldFadeInOnPlayRef.current[deckIdx] = true;
          applyDeckVolume(deckIdx, 0);
          if (nextItem.id === loadedVideoIdsRef.current[deckIdx]) {
            setIsBuffering(false);
            playerTarget?.seekTo(0, true);
            playerTarget?.playVideo();
            triggerDeckFadeIn(deckIdx, FADE_IN_PLAY_MS, 'equal-power');
          }
        }
        return;
      }

      cancelAutoCue();
      desiredPlayingRef.current = false;
      syncIsPlaying(false);
      setIsBuffering(false);
      envelopesRef.current[deckIdx] = createIdleEnvelope(1);
    },
    [applyDeckVolume, cancelAutoCue, pushNotice, syncIsPlaying, triggerDeckFadeIn],
  );

  const ensureDeckMountedOrLoaded = useCallback(
    async (deckIdx: DeckIndex, videoId: string) => {
      const host = deckHostsRef.current[deckIdx];
      if (!host || !videoId || unmountedRef.current) return;
      targetVideoIdsRef.current[deckIdx] = videoId;

      const existing = ytPlayersRef.current[deckIdx];
      if (existing) {
        if (deckReadyRef.current[deckIdx] && loadedVideoIdsRef.current[deckIdx] !== videoId) {
          const seekStart =
            deckIdx === activeDeckRef.current && resumeSeekRef.current > 1
              ? Math.floor(resumeSeekRef.current)
              : 0;
          if (deckIdx === activeDeckRef.current) {
            resumeSeekRef.current = 0;
            pendingSeekSecRef.current = seekStart;
            lastCompletedKeyRef.current = null;
          }
          loadedVideoIdsRef.current[deckIdx] = videoId;
          applyDeckVolume(deckIdx, 0);
          existing.loadVideoById(videoId, seekStart > 0 ? seekStart : undefined);
        }
        return;
      }

      if (mountingDecksRef.current[deckIdx]) return;
      mountingDecksRef.current[deckIdx] = true;

      try {
        const YT = await loadYouTubeIframeApi();
        if (unmountedRef.current || deckHostsRef.current[deckIdx] !== host) return;

        const targetId = targetVideoIdsRef.current[deckIdx];
        if (!targetId) return;

        // Unmanaged container avoids React reconciling over the YouTube-replaced iframe element.
        host.replaceChildren();
        const mountNode = document.createElement('div');
        mountNode.className = 'h-full w-full';
        host.appendChild(mountNode);

        const instanceToken = ++playerTokensRef.current[deckIdx];
        mountedHostsRef.current[deckIdx] = host;
        loadedVideoIdsRef.current[deckIdx] = targetId;

        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          playsinline: 1,
          controls: 0,
          fs: 0,
          rel: 0,
          iv_load_policy: 3,
          disablekb: 1,
          modestbranding: 1,
          enablejsapi: 1,
        };
        const safeOrigin = getYouTubePlayerOrigin();
        if (safeOrigin) {
          playerVars.origin = safeOrigin;
        }

        ytPlayersRef.current[deckIdx] = new YT.Player(mountNode, {
          width: '100%',
          height: '100%',
          videoId: targetId,
          playerVars,
          events: {
            onReady: (event) => {
              if (playerTokensRef.current[deckIdx] !== instanceToken) return;
              deckReadyRef.current[deckIdx] = true;

              const desiredId = targetVideoIdsRef.current[deckIdx];
              if (!desiredId) {
                envelopesRef.current[deckIdx] = createIdleEnvelope(0);
                applyDeckVolume(deckIdx, 0);
                event.target.pauseVideo();
                return;
              }

              envelopesRef.current[deckIdx] = createIdleEnvelope(0);
              applyDeckVolume(deckIdx, 0);

              if (desiredId !== loadedVideoIdsRef.current[deckIdx]) {
                if (deckIdx === activeDeckRef.current) {
                  resumeSeekRef.current = 0;
                }
                loadedVideoIdsRef.current[deckIdx] = desiredId;
                shouldFadeInOnPlayRef.current[deckIdx] =
                  autoCueRef.current?.incomingDeck !== deckIdx;
                event.target.loadVideoById(desiredId);
                return;
              }

              if (autoCueRef.current?.incomingDeck === deckIdx) {
                event.target.playVideo();
                if (event.target.getPlayerState?.() === YT.PlayerState.PLAYING) {
                  promoteAutoCrossfade(deckIdx);
                }
                return;
              }

              if (deckIdx !== activeDeckRef.current) {
                event.target.pauseVideo();
                return;
              }

              setIsBuffering(false);
              if (resumeSeekRef.current > 1) {
                event.target.seekTo(resumeSeekRef.current, true);
                resumeSeekRef.current = 0;
              }
              if (desiredPlayingRef.current) {
                shouldFadeInOnPlayRef.current[deckIdx] = true;
                event.target.playVideo();
                if (event.target.getPlayerState?.() === YT.PlayerState.PLAYING) {
                  triggerDeckFadeIn(deckIdx, deckFadeInDurationRef.current[deckIdx]);
                }
              } else {
                syncIsPlaying(false);
              }
            },
            onStateChange: (event) => {
              if (playerTokensRef.current[deckIdx] !== instanceToken) return;
              const state = event.data;

              if (deckIdx !== activeDeckRef.current) {
                if (
                  autoCueRef.current?.incomingDeck === deckIdx &&
                  state === YT.PlayerState.PLAYING
                ) {
                  promoteAutoCrossfade(deckIdx);
                }
                return;
              }

              const intent = lastToggleIntentRef.current;
              const withinToggleGrace = intent !== null && Date.now() - intent.at < TOGGLE_GRACE_MS;

              if (state === YT.PlayerState.PLAYING) {
                if (withinToggleGrace && !intent.playing) return;
                lastCompletedKeyRef.current = null;
                desiredPlayingRef.current = true;
                syncIsPlaying(true);
                setIsBuffering(false);

                if (
                  shouldFadeInOnPlayRef.current[deckIdx] ||
                  (!envelopesRef.current[deckIdx].active && envelopesRef.current[deckIdx].gain < 0.99)
                ) {
                  triggerDeckFadeIn(deckIdx, deckFadeInDurationRef.current[deckIdx]);
                }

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
                cancelAutoCue();
                desiredPlayingRef.current = false;
                syncIsPlaying(false);
                setIsBuffering(false);
                envelopesRef.current[deckIdx] = createIdleEnvelope(0);
              } else if (state === YT.PlayerState.CUED) {
                setIsBuffering(false);
                if (desiredPlayingRef.current) {
                  shouldFadeInOnPlayRef.current[deckIdx] = true;
                  event.target.playVideo();
                }
              } else if (state === YT.PlayerState.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT.PlayerState.ENDED) {
                handleTrackCompleted(event.target, deckIdx);
              }
            },
            onError: (event) => {
              if (playerTokensRef.current[deckIdx] !== instanceToken) return;

              if (autoCueRef.current?.incomingDeck === deckIdx) {
                cancelAutoCue();
                return;
              }

              if (deckIdx !== activeDeckRef.current) {
                return;
              }

              const failedTrack = getCurrentTrack(queueStateRef.current);
              if (!failedTrack) {
                syncIsPlaying(false);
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
                    if (playerTokensRef.current[deckIdx] !== instanceToken || !desiredPlayingRef.current) {
                      return;
                    }
                    const activeNow = getCurrentTrack(queueStateRef.current);
                    if (!activeNow || activeNow.id !== failedTrack.id) return;

                    if (
                      nextAttempt === 1 &&
                      ytPlayersRef.current[deckIdx] &&
                      deckReadyRef.current[deckIdx]
                    ) {
                      pendingSeekSecRef.current = resumeAt > 1 ? resumeAt : 0;
                      syncIsPlaying(true);
                      shouldFadeInOnPlayRef.current[deckIdx] = true;
                      deckFadeInDurationRef.current[deckIdx] = FADE_IN_RESUME_MS;
                      applyDeckVolume(deckIdx, 0);
                      ytPlayersRef.current[deckIdx].loadVideoById(
                        failedTrack.id,
                        resumeAt > 1 ? resumeAt : undefined,
                      );
                      return;
                    }

                    resumeSeekRef.current = resumeAt > 1 ? resumeAt : 0;
                    pendingSeekSecRef.current = 0;
                    teardownDeck(deckIdx);
                    syncIsPlaying(true);
                    setRemountNonce((n) => n + 1);
                  }, delayMs);
                  return;
                }
              }

              clearPendingRetry();
              retryStateRef.current = createIdleRetryState();

              const fallbackId = findFallbackTrackId(queueStateRef.current, failedTrack);
              if (fallbackId) {
                resumeSeekRef.current = resumeAt > 1 ? resumeAt : 0;
                pendingSeekSecRef.current = 0;
                desiredPlayingRef.current = true;
                syncIsPlaying(true);
                setIsBuffering(true);
                pushNotice('info', playerText.switchedFallback(failedTrack.title));
                setQueueState((prev) =>
                  replaceTrackVideoWithFallback(prev, failedTrack.id, fallbackId),
                );
                return;
              }

              const finalizePlaybackFailure = (targetTrack: Track, code: number) => {
                syncIsPlaying(false);
                setIsBuffering(false);
                const isEmbedBlocked = code === 101 || code === 150 || code === 100;
                const result = markTrackFailedAndAdvance(queueStateRef.current, targetTrack.id);
                const watchUrl = `https://www.youtube.com/watch?v=${targetTrack.id}`;

                if (isEmbedBlocked) {
                  pushNotice(
                    'warning',
                    result.exhausted
                      ? playerText.embedBlockedOnly(targetTrack.title)
                      : playerText.embedBlockedNext(targetTrack.title),
                    watchUrl,
                  );
                } else if (code === 5) {
                  pushNotice(
                    'warning',
                    result.exhausted
                      ? playerText.html5ErrorOnly(targetTrack.title)
                      : playerText.html5ErrorNext(targetTrack.title),
                    watchUrl,
                  );
                } else {
                  pushNotice(
                    'warning',
                    playerText.playFailedCode(targetTrack.title, code),
                    watchUrl,
                  );
                }

                if (!result.exhausted) {
                  resumeSeekRef.current = 0;
                  pendingSeekSecRef.current = 0;
                  desiredPlayingRef.current = true;
                  targetVideoIdsRef.current[deckIdx] = getCurrentTrack(result.state)?.id ?? null;
                  setQueueState(result.state);
                }
              };

              const shouldTryRemoteFallback =
                (errorCode === 101 || errorCode === 150 || errorCode === 100 || errorCode === 5) &&
                typeof fetch === 'function' &&
                !remoteFallbackAttemptedRef.current.has(failedTrack.id);

              if (shouldTryRemoteFallback) {
                remoteFallbackAttemptedRef.current.add(failedTrack.id);
                setIsBuffering(true);
                const identity = extractSongIdentity(failedTrack.title, failedTrack.channelTitle);
                const searchQuery = [identity.primaryArtist, identity.coreTitle, 'official audio']
                  .filter(Boolean)
                  .join(' ')
                  .trim() || `${failedTrack.title} audio`;

                void fetch(buildApiUrl(`/api/youtube/search?q=${encodeURIComponent(searchQuery)}`))
                  .then((res) => (res.ok ? res.json() : null))
                  .then((json: { ok?: boolean; data?: { tracks?: Track[] } } | null) => {
                    if (
                      unmountedRef.current ||
                      playerTokensRef.current[deckIdx] !== instanceToken ||
                      getCurrentTrack(queueStateRef.current)?.id !== failedTrack.id
                    ) {
                      return;
                    }
                    const failedSet = new Set([
                      ...queueStateRef.current.failedIds,
                      failedTrack.id,
                    ]);
                    const candidates = json?.ok && Array.isArray(json.data?.tracks) ? json.data.tracks : [];
                    const alternate =
                      candidates.find(
                        (item) =>
                          !failedSet.has(item.id) &&
                          isSameUnderlyingSong(item, failedTrack),
                      ) ?? null;

                    if (alternate) {
                      resumeSeekRef.current = resumeAt > 1 ? resumeAt : 0;
                      pendingSeekSecRef.current = 0;
                      desiredPlayingRef.current = true;
                      syncIsPlaying(true);
                      setIsBuffering(true);
                      pushNotice('info', playerText.switchedFallback(failedTrack.title));
                      setQueueState((prev) =>
                        replaceTrackVideoWithFallback(prev, failedTrack.id, alternate.id),
                      );
                      return;
                    }

                    finalizePlaybackFailure(failedTrack, errorCode);
                  })
                  .catch(() => {
                    if (
                      unmountedRef.current ||
                      playerTokensRef.current[deckIdx] !== instanceToken ||
                      getCurrentTrack(queueStateRef.current)?.id !== failedTrack.id
                    ) {
                      return;
                    }
                    finalizePlaybackFailure(failedTrack, errorCode);
                  });
                return;
              }

              finalizePlaybackFailure(failedTrack, errorCode);
            },
          },
        });
      } catch (err) {
        if (!unmountedRef.current) {
          setIsBuffering(false);
          pushNotice(
            'warning',
            err instanceof Error ? err.message : tRef.current.player.youtubeApiFailed,
          );
        }
      } finally {
        mountingDecksRef.current[deckIdx] = false;
      }
    },
    [
      applyDeckVolume,
      cancelAutoCue,
      clearPendingRetry,
      handleTrackCompleted,
      promoteAutoCrossfade,
      pushNotice,
      syncIsPlaying,
      teardownDeck,
      triggerDeckFadeIn,
    ],
  );

  // Sync active deck mounting, host swaps, and track switches.
  const activeTrackId = currentTrack?.id ?? null;

  useEffect(() => {
    for (const deckIdx of [0, 1] as const) {
      const hostEl = deckHosts[deckIdx];
      if (mountedHostsRef.current[deckIdx] && mountedHostsRef.current[deckIdx] !== hostEl) {
        if (deckIdx === activeDeckRef.current && currentTimeRef.current > 1) {
          resumeSeekRef.current = currentTimeRef.current;
        }
        teardownDeck(deckIdx);
      }
    }

    if (!activeTrackId) return;
    const deckIdx = activeDeck;
    if (!deckHosts[deckIdx]) return;

    targetVideoIdsRef.current[deckIdx] = activeTrackId;
    if (!ytPlayersRef.current[deckIdx]) {
      shouldFadeInOnPlayRef.current[deckIdx] = true;
      void ensureDeckMountedOrLoaded(deckIdx, activeTrackId);
    } else if (deckReadyRef.current[deckIdx] && loadedVideoIdsRef.current[deckIdx] !== activeTrackId) {
      shouldFadeInOnPlayRef.current[deckIdx] = true;
      envelopesRef.current[deckIdx] = createIdleEnvelope(0);
      void ensureDeckMountedOrLoaded(deckIdx, activeTrackId);
    }
  }, [activeDeck, activeTrackId, deckHosts, ensureDeckMountedOrLoaded, remountNonce, teardownDeck]);

  // Cleanup decks and timers when provider unmounts.
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      clearPendingRetry();
      cancelAutoCue();
      stopFadeLoop();
      teardownDeck(0, false);
      teardownDeck(1, false);
    };
  }, [cancelAutoCue, clearPendingRetry, stopFadeLoop, teardownDeck]);

  // Poll playback progress, end-of-track fade out, auto-crossfade cueing, and fallback completion.
  useEffect(() => {
    if (!isPlaying) return;
    const intervalId = window.setInterval(() => {
      const deckIdx = activeDeckRef.current;
      const player = ytPlayersRef.current[deckIdx];
      if (!player || !deckReadyRef.current[deckIdx]) return;
      try {
        const ytState = player.getPlayerState?.();
        if (ytState === 0) {
          handleTrackCompleted(player, deckIdx);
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
          const isActivelyPlaying = ytState === 1;
          clockAnchorRef.current = {
            timeSec: elapsed,
            perfMs: typeof performance !== 'undefined' ? performance.now() : 0,
            playing: isActivelyPlaying,
          };
          setCurrentTimeSec(elapsed);
        }

        if (Number.isFinite(total) && total > 0) {
          setMeasuredDurationSec(Math.floor(total));
          const remaining = total - elapsed;
          const activeState = queueStateRef.current;
          const activeItem = getCurrentTrack(activeState);

          // Auto-crossfade into the next different track near the end when dual decks are mounted.
          if (
            crossfadeEnabledRef.current &&
            sleepTimerModeRef.current !== 'end-of-track' &&
            activeItem &&
            desiredPlayingRef.current &&
            ytState === 1 &&
            total >= MIN_TRACK_SEC_FOR_AUTO_CROSSFADE &&
            remaining > 0.3 &&
            remaining <= AUTO_CROSSFADE_TRIGGER_SEC &&
            activeState.repeat !== 'one' &&
            !autoCueRef.current
          ) {
            const peek = advanceNextTrack(activeState, { manual: false });
            const nextItem = !peek.reachedEnd ? getCurrentTrack(peek.state) : null;
            const standbyDeck: DeckIndex = deckIdx === 0 ? 1 : 0;

            if (nextItem && nextItem.id !== activeItem.id && deckHostsRef.current[standbyDeck]) {
              autoCueRef.current = {
                outgoingDeck: deckIdx,
                incomingDeck: standbyDeck,
                track: nextItem,
                nextState: peek.state,
              };
              targetVideoIdsRef.current[standbyDeck] = nextItem.id;
              deckFadeInDurationRef.current[standbyDeck] = CROSSFADE_AUTO_MS;
              shouldFadeInOnPlayRef.current[standbyDeck] = false;
              envelopesRef.current[standbyDeck] = createIdleEnvelope(0);
              void ensureDeckMountedOrLoaded(standbyDeck, nextItem.id).then(() => {
                const cuedPlayer = ytPlayersRef.current[standbyDeck];
                if (cuedPlayer && deckReadyRef.current[standbyDeck] && autoCueRef.current?.incomingDeck === standbyDeck) {
                  applyDeckVolume(standbyDeck, 0);
                  cuedPlayer.playVideo();
                }
              });
            }
          }

          // Smooth Fade Out near track end when not auto-crossfading (end of queue, repeat-one, or single-deck).
          if (
            audioFadeEnabledRef.current &&
            activeItem &&
            desiredPlayingRef.current &&
            ytState === 1 &&
            total >= MIN_TRACK_SEC_FOR_END_FADE &&
            remaining > 0 &&
            remaining <= END_FADE_WINDOW_SEC &&
            !autoCueRef.current
          ) {
            const trackKey = `${activeState.currentIndex}:${activeItem.id}`;
            if (endFadeTrackKeyRef.current !== trackKey) {
              const peek = advanceNextTrack(activeState, { manual: false });
              const standbyDeck: DeckIndex = deckIdx === 0 ? 1 : 0;
              const willCrossfade =
                crossfadeEnabledRef.current &&
                activeState.repeat !== 'one' &&
                !peek.reachedEnd &&
                getCurrentTrack(peek.state)?.id !== activeItem.id &&
                Boolean(deckHostsRef.current[standbyDeck]);

              if (!willCrossfade) {
                endFadeTrackKeyRef.current = trackKey;
                const fadeMs = Math.min(1800, Math.max(350, Math.round(remaining * 900)));
                const curGain = envelopesRef.current[deckIdx].gain;
                if (!mutedRef.current && volumeRef.current > 0 && curGain > 0.05) {
                  envelopesRef.current[deckIdx] = startEnvelope(
                    curGain,
                    0,
                    fadeMs,
                    Date.now(),
                    'smoothstep',
                    'none',
                  );
                  ensureFadeLoopRunning();
                }
              }
            }
          }

          if (ytState !== 1 && ytState !== 3 && total > 3 && elapsed >= total - 0.35) {
            handleTrackCompleted(player, deckIdx);
          }
        }
      } catch {
        // Ignore transient YT bridge errors.
      }
    }, 120);
    return () => window.clearInterval(intervalId);
  }, [
    isPlaying,
    handleTrackCompleted,
    ensureDeckMountedOrLoaded,
    applyDeckVolume,
    ensureFadeLoopRunning,
  ]);

  // Sync active track thumbnail via shared palette cache so all theme & lyrics surfaces share one source of truth.
  useEffect(() => {
    if (!activeTrackId) {
      applyTrackSeed(null);
      return;
    }

    const immediateCached = getCachedTrackSeed(activeTrackId);
    if (immediateCached) {
      applyTrackSeed(immediateCached);
    }

    let cancelled = false;
    void fetchTrackSeed(activeTrackId).then((seedHex) => {
      if (!cancelled) {
        applyTrackSeed(seedHex ?? null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTrackId, applyTrackSeed]);

  /** Switch playback to targetTrack with optional dual-deck equal-power crossfade. */
  const transitionToTrack = useCallback(
    (targetTrack: Track, allowCrossfade: boolean) => {
      cancelAutoCue();
      endFadeTrackKeyRef.current = null;

      const currentDeck = activeDeckRef.current;
      const standbyDeck: DeckIndex = currentDeck === 0 ? 1 : 0;
      const outgoingTrack = getCurrentTrack(queueStateRef.current);
      const outgoingPlayer = ytPlayersRef.current[currentDeck];
      const wasPlaying = isPlayingRef.current || desiredPlayingRef.current;

      const canCrossfade =
        crossfadeEnabledRef.current &&
        allowCrossfade &&
        wasPlaying &&
        Boolean(outgoingTrack && outgoingTrack.id !== targetTrack.id) &&
        Boolean(outgoingPlayer && deckReadyRef.current[currentDeck]) &&
        Boolean(deckHostsRef.current[standbyDeck]);

      if (canCrossfade) {
        const currentOutGain =
          envelopesRef.current[currentDeck].gain > 0 ? envelopesRef.current[currentDeck].gain : 1;
        envelopesRef.current[currentDeck] = startEnvelope(
          currentOutGain,
          0,
          CROSSFADE_MANUAL_MS,
          Date.now(),
          'equal-power',
          'pause',
        );

        activeDeckRef.current = standbyDeck;
        setActiveDeck(standbyDeck);
        setIsCrossfading(true);

        targetVideoIdsRef.current[standbyDeck] = targetTrack.id;
        deckFadeInDurationRef.current[standbyDeck] = CROSSFADE_MANUAL_MS;
        envelopesRef.current[standbyDeck] = createIdleEnvelope(0);
        shouldFadeInOnPlayRef.current[standbyDeck] = true;
        applyDeckVolume(standbyDeck, 0);

        const standbyPlayer = ytPlayersRef.current[standbyDeck];
        if (standbyPlayer && deckReadyRef.current[standbyDeck]) {
          if (loadedVideoIdsRef.current[standbyDeck] === targetTrack.id) {
            standbyPlayer.seekTo(0, true);
            standbyPlayer.playVideo();
            triggerDeckFadeIn(standbyDeck, CROSSFADE_MANUAL_MS, 'equal-power');
          } else {
            loadedVideoIdsRef.current[standbyDeck] = targetTrack.id;
            standbyPlayer.loadVideoById(targetTrack.id);
          }
        }
        ensureFadeLoopRunning();
        return;
      }

      // Single-deck start / switch with smooth Fade In.
      targetVideoIdsRef.current[currentDeck] = targetTrack.id;
      deckFadeInDurationRef.current[currentDeck] = FADE_IN_PLAY_MS;
      envelopesRef.current[currentDeck] = createIdleEnvelope(0);
      shouldFadeInOnPlayRef.current[currentDeck] = true;
      applyDeckVolume(currentDeck, 0);

      const player = ytPlayersRef.current[currentDeck];
      if (player && deckReadyRef.current[currentDeck]) {
        if (loadedVideoIdsRef.current[currentDeck] === targetTrack.id) {
          setIsBuffering(false);
          player.seekTo(0, true);
          player.playVideo();
          triggerDeckFadeIn(currentDeck, FADE_IN_PLAY_MS, 'equal-power');
        } else {
          loadedVideoIdsRef.current[currentDeck] = targetTrack.id;
          player.loadVideoById(targetTrack.id);
        }
      }
    },
    [applyDeckVolume, cancelAutoCue, ensureFadeLoopRunning, triggerDeckFadeIn],
  );

  const replaceUpcoming = useCallback((anchorTrackId: string, tracks: readonly Track[]) => {
    setQueueState((prev) => replaceUpcomingQueue(prev, anchorTrackId, tracks));
  }, []);

  const enrichUpcomingFromServer = useCallback(
    (anchorTrack: Track, excludeIds: readonly string[] = []) => {
      if (typeof fetch !== 'function') return;
      const params = new URLSearchParams({
        videoId: anchorTrack.id,
        title: anchorTrack.title,
        channelTitle: anchorTrack.channelTitle,
      });
      if (anchorTrack.category) params.set('category', anchorTrack.category);
      if (excludeIds.length > 0) params.set('excludeIds', excludeIds.join(','));
      void fetch(buildApiUrl(`/api/youtube/recommendations?${params.toString()}`))
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { ok?: boolean; data?: { tracks?: Track[] } } | null) => {
          if (json?.ok && Array.isArray(json.data?.tracks) && json.data.tracks.length > 0) {
            replaceUpcoming(anchorTrack.id, json.data.tracks);
          }
        })
        .catch(() => {
          // Keep existing local queue seamlessly when offline or mocked.
        });
    },
    [replaceUpcoming],
  );

  const playTrack = useCallback(
    (
      track: Track,
      contextList?: readonly Track[],
      options?: { skipAutoRecommendFetch?: boolean },
    ) => {
      clearPendingRetry();
      retryStateRef.current = createIdleRetryState(track.id);
      resumeSeekRef.current = 0;
      pendingSeekSecRef.current = 0;
      lastCompletedKeyRef.current = null;
      setCurrentTimeSec(0);
      setMeasuredDurationSec(track.durationSec);

      const enrichedTrack: Track = track.category
        ? track
        : { ...track, category: inferTrackProfile(track).mood };
      const normalizedContext = contextList?.map((item) =>
        item.category ? item : { ...item, category: inferTrackProfile(item).mood },
      );
      const isSingleTrackPlay = !normalizedContext || normalizedContext.length <= 1;
      const legacySeedIds = RELATED_MOOD_POOL.map((item) => item.id);
      const effectiveContext =
        normalizedContext && normalizedContext.length > 1
          ? normalizedContext
          : autoRecommendEnabledRef.current
            ? [
                enrichedTrack,
                ...buildRecommendedQueueTracks(
                  enrichedTrack,
                  [...getAllCachedSearchTracks(), ...RELATED_MOOD_POOL],
                  12,
                  { legacySeedIds, strictLanguage: true },
                ),
              ]
            : normalizedContext ?? [enrichedTrack];

      const nextState = playTrackInQueue(queueStateRef.current, enrichedTrack, effectiveContext);
      const willCrossfade =
        (isPlayingRef.current || desiredPlayingRef.current) &&
        Boolean(getCurrentTrack(queueStateRef.current)) &&
        getCurrentTrack(queueStateRef.current)?.id !== track.id &&
        Boolean(deckHostsRef.current[activeDeckRef.current === 0 ? 1 : 0]) &&
        Boolean(deckReadyRef.current[activeDeckRef.current]);

      const nextDeckIdx: DeckIndex = willCrossfade
        ? activeDeckRef.current === 0
          ? 1
          : 0
        : activeDeckRef.current;

      setIsBuffering(!deckReadyRef.current[nextDeckIdx]);
      desiredPlayingRef.current = true;
      lastToggleIntentRef.current = { playing: true, at: Date.now() };
      syncIsPlaying(true);
      onTrackStartedRef.current?.(track);
      transitionToTrack(track, true);
      queueStateRef.current = nextState;
      setQueueState(nextState);

      if (isSingleTrackPlay && autoRecommendEnabledRef.current && !options?.skipAutoRecommendFetch) {
        enrichUpcomingFromServer(enrichedTrack);
      }
    },
    [clearPendingRetry, enrichUpcomingFromServer, syncIsPlaying, transitionToTrack],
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

      const nextState = selectQueueIndex(queueStateRef.current, index);
      desiredPlayingRef.current = true;
      lastToggleIntentRef.current = { playing: true, at: Date.now() };
      syncIsPlaying(true);

      if (targetTrack) {
        onTrackStartedRef.current?.(targetTrack);
        transitionToTrack(targetTrack, true);
        setIsBuffering(!deckReadyRef.current[activeDeckRef.current]);
      }
      queueStateRef.current = nextState;
      setQueueState(nextState);
    },
    [clearPendingRetry, syncIsPlaying, transitionToTrack],
  );

  const togglePlayPause = useCallback(() => {
    const nextPlaying = !isPlayingRef.current;
    if (!nextPlaying) {
      clearPendingRetry();
      cancelAutoCue();
    }
    desiredPlayingRef.current = nextPlaying;
    lastToggleIntentRef.current = { playing: nextPlaying, at: Date.now() };
    syncIsPlaying(nextPlaying);
    setIsBuffering(false);

    const deckIdx = activeDeckRef.current;
    const player = ytPlayersRef.current[deckIdx];
    if (!player || !deckReadyRef.current[deckIdx]) return;

    if (nextPlaying) {
      deckFadeInDurationRef.current[deckIdx] = FADE_IN_RESUME_MS;
      const curEnv = envelopesRef.current[deckIdx];
      if (!curEnv.active && curEnv.gain >= 0.99) {
        envelopesRef.current[deckIdx] = createIdleEnvelope(0);
      }
      applyDeckVolume(deckIdx);
      player.playVideo();
      triggerDeckFadeIn(deckIdx, FADE_IN_RESUME_MS, 'equal-power');
    } else {
      fadeOutDeck(deckIdx, FADE_OUT_PAUSE_MS, 'pause', 'smoothstep');
    }
  }, [applyDeckVolume, cancelAutoCue, clearPendingRetry, fadeOutDeck, syncIsPlaying, triggerDeckFadeIn]);

  const next = useCallback(() => {
    clearPendingRetry();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    const activeState = queueStateRef.current;
    const current = getCurrentTrack(activeState);
    let result = advanceNextTrack(activeState, { manual: true });

    // If queue reached end (e.g. end of playlist or 1-song queue), replenish with mood/genre-matched tracks.
    if (result.reachedEnd && current && autoRecommendEnabledRef.current) {
      const legacySeedIds = RELATED_MOOD_POOL.map((item) => item.id);
      const recentQueueIds = activeState.queue.slice(-10).map((item) => item.id);
      const moodCandidates = buildRecommendedQueueTracks(
        current,
        [...activeState.queue, ...getAllCachedSearchTracks(), ...RELATED_MOOD_POOL],
        10,
        { excludeIds: recentQueueIds, legacySeedIds, strictLanguage: true },
      ).filter((cand) => !activeState.queue.some((q) => isSameUnderlyingSong(q, cand)));
      if (moodCandidates.length > 0) {
        let extended = activeState;
        for (const cand of moodCandidates) {
          extended = addTrackToQueue(extended, cand);
        }
        result = advanceNextTrack(extended, { manual: true });
      }
    }

    lastCompletedKeyRef.current = null;
    setCurrentTimeSec(0);

    const nextItem = !result.reachedEnd ? getCurrentTrack(result.state) : null;
    console.log('[PlayerContext] next()', {
      currentId: current?.id ?? null,
      currentTitle: current?.title ?? null,
      currentMood: current ? current.category ?? inferTrackProfile(current).mood : null,
      nextId: nextItem?.id ?? null,
      nextTitle: nextItem?.title ?? null,
      nextMood: nextItem ? nextItem.category ?? inferTrackProfile(nextItem).mood : null,
      repeat: activeState.repeat,
      shuffle: activeState.shuffle,
      reachedEnd: result.reachedEnd,
    });

    if (result.reachedEnd) {
      cancelAutoCue();
      retryStateRef.current = createIdleRetryState();
      desiredPlayingRef.current = false;
      syncIsPlaying(false);
      setIsBuffering(false);
      fadeOutDeck(activeDeckRef.current, FADE_OUT_PAUSE_MS, 'pause', 'smoothstep');
      return;
    }

    retryStateRef.current = createIdleRetryState(nextItem?.id ?? '');
    setMeasuredDurationSec(nextItem?.durationSec ?? 0);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    syncIsPlaying(true);

    if (nextItem) {
      onTrackStartedRef.current?.(nextItem);
      transitionToTrack(nextItem, true);
      setIsBuffering(!deckReadyRef.current[activeDeckRef.current]);
    }
    queueStateRef.current = result.state;
    setQueueState(result.state);
  }, [cancelAutoCue, clearPendingRetry, fadeOutDeck, syncIsPlaying, transitionToTrack]);

  const prev = useCallback(() => {
    clearPendingRetry();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    const result = rewindPrevTrack(queueStateRef.current, currentTimeRef.current);
    desiredPlayingRef.current = true;
    lastToggleIntentRef.current = { playing: true, at: Date.now() };
    syncIsPlaying(true);

    if (result.restartCurrent) {
      endFadeTrackKeyRef.current = null;
      const deckIdx = activeDeckRef.current;
      setCurrentTimeSec(0);
      setIsBuffering(false);
      deckFadeInDurationRef.current[deckIdx] = FADE_IN_RESUME_MS;
      envelopesRef.current[deckIdx] = createIdleEnvelope(0);
      applyDeckVolume(deckIdx, 0);
      ytPlayersRef.current[deckIdx]?.seekTo(0, true);
      ytPlayersRef.current[deckIdx]?.playVideo();
      triggerDeckFadeIn(deckIdx, FADE_IN_RESUME_MS, 'equal-power');
      return;
    }

    const prevItem = getCurrentTrack(result.state);
    retryStateRef.current = createIdleRetryState(prevItem?.id ?? '');
    lastCompletedKeyRef.current = null;
    setCurrentTimeSec(0);
    setMeasuredDurationSec(prevItem?.durationSec ?? 0);

    if (prevItem) {
      onTrackStartedRef.current?.(prevItem);
      transitionToTrack(prevItem, true);
      setIsBuffering(!deckReadyRef.current[activeDeckRef.current]);
    }
    queueStateRef.current = result.state;
    setQueueState(result.state);
  }, [
    applyDeckVolume,
    clearPendingRetry,
    syncIsPlaying,
    transitionToTrack,
    triggerDeckFadeIn,
  ]);

  const seekTo = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, seconds);
      pendingSeekSecRef.current = 0;
      retryStateRef.current.resumeAtSec = clamped;
      clockAnchorRef.current = {
        timeSec: clamped,
        perfMs: typeof performance !== 'undefined' ? performance.now() : 0,
        playing: isPlayingRef.current,
      };
      setCurrentTimeSec(clamped);

      const deckIdx = activeDeckRef.current;
      const currentTotal = durationSec;
      if (currentTotal <= 0 || currentTotal - clamped > END_FADE_WINDOW_SEC) {
        endFadeTrackKeyRef.current = null;
        if (desiredPlayingRef.current && envelopesRef.current[deckIdx].gain < 0.99) {
          triggerDeckFadeIn(deckIdx, FADE_IN_RESUME_MS, 'equal-power');
        }
      }

      if (ytPlayersRef.current[deckIdx] && deckReadyRef.current[deckIdx]) {
        ytPlayersRef.current[deckIdx].seekTo(clamped, true);
      }
    },
    [durationSec, triggerDeckFadeIn],
  );

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVolume)));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (clamped > 0 && mutedRef.current) {
      mutedRef.current = false;
      setIsMuted(false);
    }
    for (const deckIdx of [0, 1] as const) {
      const player = ytPlayersRef.current[deckIdx];
      if (!player) continue;
      if (clamped > 0 && player.isMuted?.()) {
        player.unMute();
      }
      const vol = computeEffectiveDeckVolume(clamped, false, envelopesRef.current[deckIdx].gain);
      player.setVolume(vol);
    }
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      mutedRef.current = nextMuted;
      for (const deckIdx of [0, 1] as const) {
        const player = ytPlayersRef.current[deckIdx];
        if (!player || !deckReadyRef.current[deckIdx]) continue;
        if (nextMuted) {
          player.mute();
        } else {
          player.unMute();
          player.setVolume(
            computeEffectiveDeckVolume(volumeRef.current, false, envelopesRef.current[deckIdx].gain),
          );
        }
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

  const removeFromQueue = useCallback((index: number) => {
    setQueueState((prev) => removeQueueItem(prev, index));
  }, []);

  const clearUpcomingQueue = useCallback(() => {
    setQueueState((prev) => clearUpcomingQueueItems(prev));
  }, []);

  const clearQueue = useCallback(() => {
    clearPendingRetry();
    cancelAutoCue();
    endFadeTrackKeyRef.current = null;
    retryStateRef.current = createIdleRetryState();
    resumeSeekRef.current = 0;
    pendingSeekSecRef.current = 0;
    lastCompletedKeyRef.current = null;
    const wasPlaying = isPlayingRef.current;
    desiredPlayingRef.current = false;
    lastToggleIntentRef.current = { playing: false, at: Date.now() };
    syncIsPlaying(false);
    setIsBuffering(false);
    setCurrentTimeSec(0);
    setMeasuredDurationSec(0);

    const activeIdx = activeDeckRef.current;
    const standbyIdx: DeckIndex = activeIdx === 0 ? 1 : 0;

    loadedVideoIdsRef.current[standbyIdx] = null;
    targetVideoIdsRef.current[standbyIdx] = null;
    envelopesRef.current[standbyIdx] = createIdleEnvelope(0);
    try {
      ytPlayersRef.current[standbyIdx]?.stopVideo();
    } catch {
      // Ignore standby stop errors.
    }

    loadedVideoIdsRef.current[activeIdx] = null;
    targetVideoIdsRef.current[activeIdx] = null;
    if (wasPlaying) {
      fadeOutDeck(activeIdx, FADE_OUT_STOP_MS, 'stop', 'smoothstep');
    } else {
      try {
        ytPlayersRef.current[activeIdx]?.stopVideo();
      } catch {
        // Ignore stop errors if player not ready.
      }
    }

    const cleared = clearAllQueue(queueStateRef.current);
    queueStateRef.current = cleared;
    setQueueState(cleared);
  }, [cancelAutoCue, clearPendingRetry, fadeOutDeck, syncIsPlaying]);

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
        if (!isPlayingRef.current) {
          togglePlayPause();
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (isPlayingRef.current) {
          togglePlayPause();
        }
      });
      navigator.mediaSession.setActionHandler('previoustrack', prev);
      navigator.mediaSession.setActionHandler('nexttrack', next);
    } catch {
      // Ignore unsupported MediaSession operations in restricted browsers.
    }
  }, [currentTrack, togglePlayPause, prev, next]);

  const getLivePlaybackTimeSec = useCallback((): number => {
    const deckIdx = activeDeckRef.current;
    const player = ytPlayersRef.current[deckIdx];
    const ready = deckReadyRef.current[deckIdx];
    if (player && ready && isPlayingRef.current) {
      try {
        const ytState = player.getPlayerState?.();
        const raw = player.getCurrentTime?.();
        if (ytState === 1 && typeof raw === 'number' && Number.isFinite(raw)) {
          const anchor = clockAnchorRef.current;
          const perfNow = typeof performance !== 'undefined' ? performance.now() : 0;
          if (Math.abs(raw - anchor.timeSec) < 0.02 && anchor.playing) {
            const subFrameDelta = Math.min(0.28, Math.max(0, (perfNow - anchor.perfMs) / 1000));
            return Math.max(0, raw + subFrameDelta);
          }
          clockAnchorRef.current = { timeSec: raw, perfMs: perfNow, playing: true };
          return Math.max(0, raw);
        }
      } catch {
        // Fallback smoothly to tracked anchor when iframe bridge is unavailable.
      }
    }
    return Math.max(0, currentTimeRef.current);
  }, []);

  const cancelSleepTimer = useCallback(() => {
    sleepTimerModeRef.current = 'off';
    setSleepTimerMode('off');
    setSleepTimerEndAt(null);
    setSleepTimerRemainingSec(0);
  }, []);

  const setSleepTimerMinutes = useCallback(
    (minutes: number) => {
      const clean = Math.round(minutes);
      if (!Number.isFinite(clean) || clean <= 0) {
        cancelSleepTimer();
        return;
      }
      const clampedMinutes = Math.min(480, clean);
      const endAt = Date.now() + clampedMinutes * 60_000;
      sleepTimerModeRef.current = 'duration';
      setSleepTimerMode('duration');
      setSleepTimerEndAt(endAt);
      setSleepTimerRemainingSec(clampedMinutes * 60);
      pushNotice('info', tRef.current.player.sleepTimerSetNotice(clampedMinutes));
    },
    [cancelSleepTimer, pushNotice],
  );

  const setSleepTimerEndOfTrack = useCallback(() => {
    sleepTimerModeRef.current = 'end-of-track';
    setSleepTimerMode('end-of-track');
    setSleepTimerEndAt(null);
    setSleepTimerRemainingSec(0);
    pushNotice('info', tRef.current.player.sleepTimerEndOfTrackNotice);
  }, [pushNotice]);

  // Countdown tick for sleep timer; smoothly fades out and pauses playback when expired.
  useEffect(() => {
    if (sleepTimerMode !== 'duration' || sleepTimerEndAt === null) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((sleepTimerEndAt - Date.now()) / 1000));
      setSleepTimerRemainingSec(remaining);
      if (remaining > 0) return;

      sleepTimerModeRef.current = 'off';
      setSleepTimerMode('off');
      setSleepTimerEndAt(null);
      setSleepTimerRemainingSec(0);
      clearPendingRetry();
      cancelAutoCue();
      desiredPlayingRef.current = false;
      lastToggleIntentRef.current = { playing: false, at: Date.now() };
      syncIsPlaying(false);
      setIsBuffering(false);
      fadeOutDeck(activeDeckRef.current, Math.max(FADE_OUT_PAUSE_MS, 1200), 'pause', 'smoothstep');
      pushNotice('info', tRef.current.player.sleepTimerEndedNotice);
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [
    sleepTimerMode,
    sleepTimerEndAt,
    clearPendingRetry,
    cancelAutoCue,
    syncIsPlaying,
    fadeOutDeck,
    pushNotice,
  ]);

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
      getLivePlaybackTimeSec,
      durationSec,
      volume,
      isMuted,
      notice,
      activeDeck,
      isCrossfading,
      sleepTimerMode,
      sleepTimerRemainingSec,
      attachPlayerHost,
      attachDeckHost,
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
      clearUpcomingQueue,
      clearQueue,
      dismissNotice,
      setSleepTimerMinutes,
      setSleepTimerEndOfTrack,
      cancelSleepTimer,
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
      getLivePlaybackTimeSec,
      durationSec,
      volume,
      isMuted,
      notice,
      activeDeck,
      isCrossfading,
      sleepTimerMode,
      sleepTimerRemainingSec,
      attachPlayerHost,
      attachDeckHost,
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
      clearUpcomingQueue,
      clearQueue,
      dismissNotice,
      setSleepTimerMinutes,
      setSleepTimerEndOfTrack,
      cancelSleepTimer,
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
