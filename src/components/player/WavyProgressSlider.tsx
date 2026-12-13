'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

interface WavyProgressSliderProps {
  min?: number;
  max: number;
  value: number;
  isPlaying: boolean;
  wavy?: boolean;
  ariaLabel: string;
  onChange: (nextValue: number) => void;
}

const TRACK_HEIGHT = 24;
const CENTER_Y = TRACK_HEIGHT / 2;
const STROKE_WIDTH = 3.5;
const WAVE_AMPLITUDE = 3.6;
const WAVELENGTH_PX = 28;
const SPLIT_GAP_PX = 6;
const WAVE_PHASE_SPEED = 3.2; // rad/s

export function buildWavePath(
  startX: number,
  endX: number,
  amplitude: number,
  phase: number,
): string {
  if (endX <= startX) return '';
  if (amplitude < 0.08) {
    return `M ${startX.toFixed(1)} ${CENTER_Y} L ${endX.toFixed(1)} ${CENTER_Y}`;
  }

  const points: string[] = [];
  const step = 2;
  for (let x = startX; x <= endX; x += step) {
    // Adding phase moves wave crests smoothly right-to-left behind the playback head.
    const angle = ((x - startX) / WAVELENGTH_PX) * Math.PI * 2 + phase;
    const y = CENTER_Y + amplitude * Math.sin(angle);
    points.push(`${x === startX ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(2)}`);
  }

  const lastAngle = ((endX - startX) / WAVELENGTH_PX) * Math.PI * 2 + phase;
  const lastY = CENTER_Y + amplitude * Math.sin(lastAngle);
  points.push(`L ${endX.toFixed(1)} ${lastY.toFixed(2)}`);
  return points.join(' ');
}

/** Material 3 Expressive wavy seek bar that ripples smoothly while playing and flattens when paused. */
export function WavyProgressSlider({
  min = 0,
  max,
  value,
  isPlaying,
  wavy = true,
  ariaLabel,
  onChange,
}: WavyProgressSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [phase, setPhase] = useState(0);
  const [amplitude, setAmplitude] = useState(isPlaying && wavy ? WAVE_AMPLITUDE : 0);
  const [isInteracting, setIsInteracting] = useState(false);

  const amplitudeRef = useRef(amplitude);
  useEffect(() => {
    amplitudeRef.current = amplitude;
  }, [amplitude]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const next = Math.round(el.clientWidth);
      if (next > 0) setWidth(next);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetAmp = isPlaying && wavy ? WAVE_AMPLITUDE : 0;

    if (prefersReducedMotion) {
      const frame = requestAnimationFrame(() => setAmplitude(targetAmp));
      return () => cancelAnimationFrame(frame);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const currentAmp = amplitudeRef.current;
      const nextAmp = currentAmp + (targetAmp - currentAmp) * Math.min(1, dt * 12);
      const settledAmp = Math.abs(targetAmp - nextAmp) < 0.04 ? targetAmp : nextAmp;
      amplitudeRef.current = settledAmp;
      setAmplitude(settledAmp);

      if ((isPlaying && wavy) || settledAmp > 0.05) {
        setPhase((prev) => (prev + dt * WAVE_PHASE_SPEED) % (Math.PI * 2));
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, wavy]);

  const span = Math.max(1, max - min);
  const ratio = Math.min(1, Math.max(0, (value - min) / span));
  const padX = 3;
  const usableWidth = Math.max(12, width - padX * 2);
  const splitX = padX + ratio * usableWidth;
  const activeEndX = ratio <= 0.002 ? padX : Math.max(padX, splitX - SPLIT_GAP_PX / 2);
  const inactiveStartX = ratio >= 0.998 ? width - padX : Math.min(width - padX, splitX + SPLIT_GAP_PX / 2);

  const activePath = useMemo(
    () => (ratio > 0.004 ? buildWavePath(padX, activeEndX, amplitude, phase) : ''),
    [ratio, activeEndX, amplitude, phase],
  );

  return (
    <div
      ref={containerRef}
      data-playing={isPlaying ? 'true' : 'false'}
      data-testid="wavy-progress-slider"
      className="relative flex flex-1 items-center h-6 select-none"
      onPointerEnter={() => setIsInteracting(true)}
      onPointerLeave={() => setIsInteracting(false)}
    >
      <svg
        width={width}
        height={TRACK_HEIGHT}
        viewBox={`0 0 ${width} ${TRACK_HEIGHT}`}
        className="pointer-events-none block w-full h-6 overflow-visible"
        aria-hidden="true"
      >
        {inactiveStartX < width - padX - 1 && (
          <line
            x1={inactiveStartX}
            y1={CENTER_Y}
            x2={width - padX}
            y2={CENTER_Y}
            stroke="color-mix(in srgb, var(--md-sys-color-on-surface) 22%, transparent)"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
        )}

        {activePath && (
          <path
            d={activePath}
            fill="none"
            stroke="var(--md-sys-color-primary)"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {isInteracting && (
          <rect
            x={Math.max(padX - 1.5, Math.min(width - padX - 1.5, splitX - 1.5))}
            y={CENTER_Y - 7}
            width={3}
            height={14}
            rx={1.5}
            fill="var(--md-sys-color-primary)"
          />
        )}

        {ratio < 0.985 && (
          <circle
            cx={width - padX}
            cy={CENTER_Y}
            r={STROKE_WIDTH / 2}
            fill="var(--md-sys-color-primary)"
          />
        )}
      </svg>

      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={ariaLabel}
        className="arc-range-overlay absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none bg-transparent rounded-full"
      />
    </div>
  );
}
