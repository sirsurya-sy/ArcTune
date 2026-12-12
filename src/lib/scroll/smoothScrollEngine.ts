export type WheelInputKind = 'wheel' | 'touchpad';

export interface NormalizeWheelOptions {
  deltaY: number;
  deltaMode: number;
  viewportHeight: number;
}

export interface ClassifyWheelOptions {
  deltaMode: number;
  deltaY: number;
  intervalMs: number;
}

export interface BoundaryDecelerationOptions {
  target: number;
  deltaPx: number;
  maxScroll: number;
  viewportHeight: number;
}

export interface LenisEdgeLerpOptions {
  baseLerp?: number;
  minEdgeLerp?: number;
  target: number;
  deltaPx: number;
  maxScroll: number;
  viewportHeight: number;
}

export interface SmoothScrollStepOptions {
  current: number;
  target: number;
  maxScroll: number;
  viewportHeight: number;
  dtMs: number;
  inputKind: WheelInputKind;
}

export interface SmoothScrollStepResult {
  next: number;
  settled: boolean;
}

export const LENIS_WHEEL_BASE_LERP = 0.095;
export const LENIS_TOUCHPAD_BASE_LERP = 0.135;
export const LENIS_MIN_EDGE_LERP = 0.058;

const LINE_HEIGHT_PX = 36;
const MAX_SINGLE_DELTA_PX = 480;
const SETTLE_EPSILON_PX = 0.4;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes the soft boundary cushion zone size for progressive top/bottom deceleration,
 * capped so middle scrolling remains completely unattenuated even on shorter containers.
 */
export function computeBoundaryCushionPx(viewportHeight: number, maxScroll: number): number {
  if (!Number.isFinite(maxScroll) || maxScroll <= 0) return 0;
  const safeViewport = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 640;
  const preferred = clamp(safeViewport * 0.24, 72, 200);
  return Math.min(preferred, maxScroll * 0.3);
}

/** Converts mouse-wheel pixel, line, or page deltas into clamped pixel scroll increments. */
export function normalizeWheelDelta({
  deltaY,
  deltaMode,
  viewportHeight,
}: NormalizeWheelOptions): number {
  if (!Number.isFinite(deltaY) || Math.abs(deltaY) < 0.001) return 0;

  let rawPx = deltaY;
  if (deltaMode === 1) {
    rawPx = deltaY * LINE_HEIGHT_PX;
  } else if (deltaMode === 2) {
    const pageSpan = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 640;
    rawPx = deltaY * Math.max(160, pageSpan * 0.85);
  }

  if (!Number.isFinite(rawPx)) return 0;
  return clamp(rawPx, -MAX_SINGLE_DELTA_PX, MAX_SINGLE_DELTA_PX);
}

/** Differentiates high-frequency touchpad pixel gestures from discrete mouse-wheel ticks. */
export function classifyWheelInput({
  deltaMode,
  deltaY,
  intervalMs,
}: ClassifyWheelOptions): WheelInputKind {
  if (deltaMode !== 0) return 'wheel';

  const absDelta = Math.abs(deltaY);
  if (absDelta > 0 && absDelta < 48) {
    return 'touchpad';
  }

  const isExactWheelStep = absDelta >= 80 && Math.abs(absDelta % 20) < 1;
  if (intervalMs > 0 && intervalMs < 26 && absDelta < 88 && !isExactWheelStep) {
    return 'touchpad';
  }

  return 'wheel';
}

/**
 * Computes Lenis `lerp` damping dynamically: keeps smooth coasting inertia across the page
 * and progressively lowers `lerp` when gliding toward top (`0`) or bottom (`maxScroll`) edges.
 */
export function computeLenisEdgeLerp({
  baseLerp = LENIS_WHEEL_BASE_LERP,
  minEdgeLerp = LENIS_MIN_EDGE_LERP,
  target,
  deltaPx,
  maxScroll,
  viewportHeight,
}: LenisEdgeLerpOptions): number {
  const safeMax = Math.max(0, Number.isFinite(maxScroll) ? maxScroll : 0);
  if (safeMax <= 0 || !Number.isFinite(deltaPx) || Math.abs(deltaPx) < 0.001) {
    return baseLerp;
  }

  const clampedTarget = clamp(Number.isFinite(target) ? target : 0, 0, safeMax);
  const cushion = computeBoundaryCushionPx(viewportHeight, safeMax);
  if (cushion <= 0) return baseLerp;

  const remaining = deltaPx > 0 ? safeMax - clampedTarget : clampedTarget;
  if (remaining >= cushion) {
    return baseLerp;
  }

  const ratio = clamp(remaining / cushion, 0, 1);
  const softened = minEdgeLerp + (baseLerp - minEdgeLerp) * Math.pow(ratio, 0.85);
  return clamp(softened, minEdgeLerp, baseLerp);
}

/**
 * Applies progressive resistance when approaching top (`0`) or bottom (`maxScroll`) bounds
 * while preserving full immediate responsiveness when scrolling back away from a boundary.
 */
export function applyBoundaryDeceleration({
  target,
  deltaPx,
  maxScroll,
  viewportHeight,
}: BoundaryDecelerationOptions): number {
  const safeMax = Math.max(0, Number.isFinite(maxScroll) ? maxScroll : 0);
  const clampedTarget = clamp(Number.isFinite(target) ? target : 0, 0, safeMax);
  if (safeMax <= 0 || !Number.isFinite(deltaPx) || Math.abs(deltaPx) < 0.001) {
    return clampedTarget;
  }

  const dir = deltaPx > 0 ? 1 : -1;
  const absDelta = Math.abs(deltaPx);
  const remaining = dir > 0 ? safeMax - clampedTarget : clampedTarget;
  if (remaining <= 0.25) {
    return dir > 0 ? safeMax : 0;
  }

  const cushion = computeBoundaryCushionPx(viewportHeight, safeMax);
  if (cushion <= 0) {
    return clamp(clampedTarget + deltaPx, 0, safeMax);
  }

  let effectiveStep: number;
  if (remaining >= cushion) {
    const beforeCushion = remaining - cushion;
    const pastCushion = Math.max(0, absDelta - beforeCushion);
    effectiveStep = pastCushion <= 0 ? absDelta : beforeCushion + pastCushion * 0.78;
  } else {
    const ratio = clamp(remaining / cushion, 0, 1);
    const easeFactor = 0.26 + 0.74 * Math.pow(ratio, 1.15);
    effectiveStep = absDelta * easeFactor;

    if (remaining <= 10 && absDelta >= remaining) {
      effectiveStep = Math.max(effectiveStep, remaining);
    }
  }

  return clamp(clampedTarget + dir * effectiveStep, 0, safeMax);
}

/**
 * Advances one frame-rate-independent interpolation step toward `target`,
 * softening landing speed when closing into upper or lower container limits.
 */
export function stepSmoothScrollFrame({
  current,
  target,
  maxScroll,
  viewportHeight,
  dtMs,
  inputKind,
}: SmoothScrollStepOptions): SmoothScrollStepResult {
  const safeMax = Math.max(0, Number.isFinite(maxScroll) ? maxScroll : 0);
  const clampedTarget = clamp(Number.isFinite(target) ? target : 0, 0, safeMax);
  const clampedCurrent = clamp(Number.isFinite(current) ? current : 0, 0, safeMax);

  const diff = clampedTarget - clampedCurrent;
  if (Math.abs(diff) <= SETTLE_EPSILON_PX) {
    return { next: clampedTarget, settled: true };
  }

  const dtSec = clamp(dtMs / 1000, 1 / 240, 0.05);
  const baseRate = inputKind === 'touchpad' ? 24 : 13.5;

  const cushion = computeBoundaryCushionPx(viewportHeight, safeMax);
  const approachingTop = diff < 0 && clampedTarget <= cushion * 0.5;
  const approachingBottom = diff > 0 && safeMax - clampedTarget <= cushion * 0.5;

  let effectiveRate = baseRate;
  if (cushion > 0 && (approachingTop || approachingBottom)) {
    const edgeRemaining = diff > 0 ? safeMax - clampedCurrent : clampedCurrent;
    const edgeRatio = clamp(edgeRemaining / cushion, 0, 1);
    const boundaryDamping = 0.72 + 0.28 * edgeRatio;
    effectiveRate = baseRate * boundaryDamping;
  }

  const alpha = 1 - Math.exp(-effectiveRate * dtSec);
  const next = clamp(clampedCurrent + diff * alpha, 0, safeMax);

  if (Math.abs(clampedTarget - next) <= SETTLE_EPSILON_PX) {
    return { next: clampedTarget, settled: true };
  }

  return { next, settled: false };
}
