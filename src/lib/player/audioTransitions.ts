export type DeckIndex = 0 | 1;

export type FadeCurve = 'equal-power' | 'smoothstep' | 'linear';

export type EnvelopeCompleteAction = 'none' | 'pause' | 'stop';

export interface DeckEnvelope {
  /** Normalized gain in [0, 1] scaled by master volume and mute state. */
  gain: number;
  startGain: number;
  targetGain: number;
  startTimeMs: number;
  durationMs: number;
  curve: FadeCurve;
  active: boolean;
  onCompleteAction: EnvelopeCompleteAction;
}

export const FADE_IN_PLAY_MS = 650;
export const FADE_IN_RESUME_MS = 450;
export const FADE_OUT_PAUSE_MS = 280;
export const FADE_OUT_STOP_MS = 260;
export const END_FADE_WINDOW_SEC = 1.8;
export const AUTO_CROSSFADE_TRIGGER_SEC = 2.4;
export const CROSSFADE_AUTO_MS = 1800;
export const CROSSFADE_MANUAL_MS = 1000;
export const MIN_TRACK_SEC_FOR_END_FADE = 6;
export const MIN_TRACK_SEC_FOR_AUTO_CROSSFADE = 10;

function clampGain(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Create a settled gain envelope with no pending completion action. */
export function createIdleEnvelope(initialGain = 1): DeckEnvelope {
  const clamped = clampGain(initialGain);
  return {
    gain: clamped,
    startGain: clamped,
    targetGain: clamped,
    startTimeMs: 0,
    durationMs: 0,
    curve: 'equal-power',
    active: false,
    onCompleteAction: 'none',
  };
}

/** Create an active transition envelope from currentGain toward targetGain. */
export function startEnvelope(
  currentGain: number,
  targetGain: number,
  durationMs: number,
  nowMs: number,
  curve: FadeCurve = 'equal-power',
  onCompleteAction: EnvelopeCompleteAction = 'none',
): DeckEnvelope {
  const startGain = clampGain(currentGain);
  const clampedTarget = clampGain(targetGain);

  if (durationMs <= 0 || Math.abs(clampedTarget - startGain) < 0.001) {
    return {
      gain: clampedTarget,
      startGain: clampedTarget,
      targetGain: clampedTarget,
      startTimeMs: nowMs,
      durationMs: 0,
      curve,
      active: false,
      onCompleteAction,
    };
  }

  return {
    gain: startGain,
    startGain,
    targetGain: clampedTarget,
    startTimeMs: nowMs,
    durationMs,
    curve,
    active: true,
    onCompleteAction,
  };
}

function interpolateGain(
  startGain: number,
  targetGain: number,
  t: number,
  curve: FadeCurve,
): number {
  if (curve === 'linear') {
    return startGain + (targetGain - startGain) * t;
  }

  if (curve === 'smoothstep') {
    const eased = t * t * (3 - 2 * t);
    return startGain + (targetGain - startGain) * eased;
  }

  // Equal-power curve: sin/cos half-period preserves perceived loudness across overlapping crossfades.
  if (targetGain >= startGain) {
    return startGain + (targetGain - startGain) * Math.sin((t * Math.PI) / 2);
  }
  return targetGain + (startGain - targetGain) * Math.cos((t * Math.PI) / 2);
}

/** Advance a deck gain envelope to nowMs and return any terminal transport action. */
export function stepEnvelope(
  env: DeckEnvelope,
  nowMs: number,
): { envelope: DeckEnvelope; completedAction: EnvelopeCompleteAction } {
  if (!env.active) {
    return { envelope: env, completedAction: 'none' };
  }

  if (env.durationMs <= 0) {
    const settled = createIdleEnvelope(env.targetGain);
    return { envelope: settled, completedAction: env.onCompleteAction };
  }

  const elapsed = Math.max(0, nowMs - env.startTimeMs);
  const t = Math.max(0, Math.min(1, elapsed / env.durationMs));

  if (t >= 1) {
    const settled = createIdleEnvelope(env.targetGain);
    return { envelope: settled, completedAction: env.onCompleteAction };
  }

  const nextGain = clampGain(
    interpolateGain(env.startGain, env.targetGain, t, env.curve),
  );
  return {
    envelope: {
      ...env,
      gain: nextGain,
    },
    completedAction: 'none',
  };
}

/** Map normalized deck gain and master volume into a clamped [0, 100] player volume. */
export function computeEffectiveDeckVolume(
  masterVolume: number,
  isMuted: boolean,
  gain: number,
): number {
  if (isMuted) return 0;
  const clampedMaster = Math.max(0, Math.min(100, masterVolume));
  return Math.max(0, Math.min(100, Math.round(clampedMaster * clampGain(gain))));
}
