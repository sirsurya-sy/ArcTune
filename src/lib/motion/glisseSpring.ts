export interface SpringState {
  value: number;
  target: number;
  velocity: number;
  stiffness: number;
  damping: number;
}

export interface SpringHandle {
  paint: () => void;
  set: (target: number, instant?: boolean, velocity?: number) => void;
  tune: (stiffness: number, damping: number) => void;
  stop: () => void;
  getValue: () => number;
}

const activeSprings = new Set<{
  state: SpringState;
  paint: (value: number) => void;
}>();

let rafId = 0;
let lastFrameMs = 0;

/** Returns true when the user prefers reduced motion or explicitly disabled glass motion. */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.glisseMotion === 'off') {
    return true;
  }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Exact closed-form damped harmonic spring step used for interruptible UI motion. */
export function stepSpringState(s: SpringState, dtSec: number): boolean {
  const x = s.value - s.target;
  const v = s.velocity;
  const half = s.damping / 2;
  const discriminant = half * half - s.stiffness;

  if (Math.abs(discriminant) < 1e-4) {
    const decay = Math.exp(-half * dtSec);
    const b = v + half * x;
    s.value = s.target + decay * (x + b * dtSec);
    s.velocity = decay * (v - half * b * dtSec);
  } else if (discriminant > 0) {
    const root = Math.sqrt(discriminant);
    const r1 = -half + root;
    const r2 = -half - root;
    const a = (v - r2 * x) / (r1 - r2);
    const b = x - a;
    s.value = s.target + a * Math.exp(r1 * dtSec) + b * Math.exp(r2 * dtSec);
    s.velocity = a * r1 * Math.exp(r1 * dtSec) + b * r2 * Math.exp(r2 * dtSec);
  } else {
    const omega = Math.sqrt(-discriminant);
    const decay = Math.exp(-half * dtSec);
    const cos = Math.cos(omega * dtSec);
    const sin = Math.sin(omega * dtSec);
    s.value = s.target + decay * (x * cos + ((v + half * x) / omega) * sin);
    s.velocity = decay * (v * cos - ((half * v + s.stiffness * x) / omega) * sin);
  }

  if (Math.abs(s.value - s.target) < 1e-4 && Math.abs(s.velocity) < 1e-3) {
    s.value = s.target;
    s.velocity = 0;
    return false;
  }
  return true;
}

function tickFrame(timestamp: number): void {
  rafId = 0;
  const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastFrameMs) / 1000));
  lastFrameMs = timestamp;

  for (const entry of [...activeSprings]) {
    const stillMoving = stepSpringState(entry.state, dt);
    if (!stillMoving) {
      activeSprings.delete(entry);
    }
    entry.paint(entry.state.value);
  }

  if (activeSprings.size > 0) {
    rafId = window.requestAnimationFrame(tickFrame);
  }
}

/** Create an interruptible velocity-preserving damped spring controller. */
export function createSpring(
  initialValue: number,
  stiffness: number,
  damping: number,
  paint: (value: number) => void,
): SpringHandle {
  const entry = {
    state: {
      value: initialValue,
      target: initialValue,
      velocity: 0,
      stiffness,
      damping,
    },
    paint,
  };

  return {
    paint: () => entry.paint(entry.state.value),
    getValue: () => entry.state.value,
    set(target: number, instant = false, velocity?: number) {
      entry.state.target = target;
      if (velocity !== undefined) {
        entry.state.velocity = velocity;
      }

      const hidden = typeof document !== 'undefined' && document.hidden;
      if (instant || hidden || prefersReducedMotion() || typeof window === 'undefined') {
        entry.state.value = target;
        entry.state.velocity = 0;
        activeSprings.delete(entry);
        entry.paint(target);
        return;
      }

      activeSprings.add(entry);
      if (!rafId) {
        lastFrameMs = performance.now();
        rafId = window.requestAnimationFrame(tickFrame);
      }
    },
    tune(nextStiffness: number, nextDamping: number) {
      entry.state.stiffness = nextStiffness;
      entry.state.damping = nextDamping;
    },
    stop() {
      activeSprings.delete(entry);
    },
  };
}

/** Computes Glisse-style tactile swell + gentle directional stretch-squash factors while dragging. */
export function computePressStretch(
  dx: number,
  dy: number,
  width: number,
  height: number,
  growPx = 4,
): { scaleX: number; scaleY: number; translateX: number; translateY: number } {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const baseScale = 1 + Math.min(0.055, growPx / Math.max(safeW, safeH));
  const aspect = safeW / safeH;
  const normDx = dx / Math.max(0.4, aspect);
  const length = Math.hypot(normDx, dy);

  if (length < 1) {
    return { scaleX: baseScale, scaleY: baseScale, translateX: 0, translateY: 0 };
  }

  const nx = normDx / length;
  const ny = dy / length;
  const rubber = 1 - 1 / (1 + length / Math.max(24, safeH) / (4 * Math.max(0.5, aspect)));
  const stretch =
    1 + Math.min(0.06, (4 / safeH) * rubber * Math.abs(Math.abs(nx) - Math.abs(ny)));
  const horizontal = Math.abs(nx) > Math.abs(ny);

  return {
    scaleX: baseScale * (horizontal ? stretch : 1 / stretch),
    scaleY: baseScale * (horizontal ? 1 / stretch : stretch),
    translateX: nx * 4.5 * rubber,
    translateY: ny * 4.5 * rubber,
  };
}
