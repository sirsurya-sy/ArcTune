'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createSpring, prefersReducedMotion, type SpringHandle } from '@/lib/motion/glisseSpring';
import { GlisseLensDefs, useGlisseLensFilter } from '@/components/motion/GlisseLensDefs';

interface LiquidGlassSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  disabled?: boolean;
  className?: string;
}

const TRACK_W = 62;
const TRACK_H = 34;
const THUMB_W = 36;
const THUMB_H = 28;
const THUMB_PAD = 3;
const OFF_X = THUMB_PAD;
const ON_X = TRACK_W - THUMB_W - THUMB_PAD;

// Smooth medium-paced underdamped springs with visible elastic bounce on both click and drag settle.
const REST_SLIDE: readonly [number, number] = [180, 13.5];
const REST_LIFT: readonly [number, number] = [210, 14.0];
const DRAG_SLIDE: readonly [number, number] = [1500, 62];
const DRAG_LIFT: readonly [number, number] = [320, 19.5];

function rubberband(overshoot: number, span = 28): number {
  return (overshoot * span * 0.32) / (span + 0.32 * Math.abs(overshoot));
}

/**
 * Glisse-inspired binary switch featuring a bouncy solid thumb at rest that expands
 * into an oversized optical Liquid Glass lens when held or dragged across the track.
 */
export function LiquidGlassSwitch({
  checked,
  onCheckedChange,
  id,
  ariaLabel,
  ariaLabelledBy,
  disabled = false,
  className = '',
}: LiquidGlassSwitchProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const springsRef = useRef<{ x: SpringHandle; lift: SpringHandle } | null>(null);
  const coordsRef = useRef({ x: checked ? ON_X : OFF_X, lift: 0 });
  const checkedRef = useRef(checked);
  const onChangeRef = useRef(onCheckedChange);
  const prevCheckedRef = useRef<boolean | null>(null);
  const gestureActiveRef = useRef(false);
  const pulseTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const [dragPreviewChecked, setDragPreviewChecked] = useState<boolean | null>(null);

  const { filterId, feImageRef, syncLensFilter } = useGlisseLensFilter();

  useEffect(() => {
    checkedRef.current = checked;
  }, [checked]);

  useEffect(() => {
    onChangeRef.current = onCheckedChange;
  }, [onCheckedChange]);

  useLayoutEffect(() => {
    const paintThumb = () => {
      const btn = buttonRef.current;
      const thumb = thumbRef.current;
      if (!btn || !thumb) return;

      const { x, lift } = coordsRef.current;
      // Dramatic overshoot swell so lifted Liquid Glass breaks cleanly outside track bounds.
      const sx = 1 + (28 / THUMB_W) * lift;
      const sy = 1 + (22 / THUMB_H) * lift;

      thumb.style.width = `${THUMB_W}px`;
      thumb.style.height = `${THUMB_H}px`;
      thumb.style.transform = `translate3d(${x.toFixed(2)}px, 0px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

      const isLiteMode = document.documentElement.dataset.performanceMode === 'lite';
      if (lift > 0.06 && !isLiteMode) {
        btn.dataset.switchLifted = 'true';
        if (syncLensFilter(THUMB_W, THUMB_H, THUMB_H / 2)) {
          thumb.style.backdropFilter = `url(#${filterId}) blur(0.6px) saturate(1.55)`;
          thumb.style.setProperty('-webkit-backdrop-filter', `url(#${filterId}) blur(0.6px) saturate(1.55)`);
        }
      } else {
        delete btn.dataset.switchLifted;
        thumb.style.removeProperty('backdrop-filter');
        thumb.style.removeProperty('-webkit-backdrop-filter');
      }
    };

    const springs = {
      x: createSpring(checkedRef.current ? ON_X : OFF_X, REST_SLIDE[0], REST_SLIDE[1], (v) => {
        coordsRef.current.x = v;
        paintThumb();
      }),
      lift: createSpring(0, REST_LIFT[0], REST_LIFT[1], (v) => {
        coordsRef.current.lift = v;
        paintThumb();
      }),
    };
    springsRef.current = springs;
    paintThumb();

    return () => {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      springs.x.stop();
      springs.lift.stop();
      springsRef.current = null;
    };
  }, [filterId, syncLensFilter]);

  useLayoutEffect(() => {
    const springs = springsRef.current;
    if (!springs || gestureActiveRef.current) return;

    const changed = prevCheckedRef.current !== null && prevCheckedRef.current !== checked;
    const instant = prevCheckedRef.current === null || prefersReducedMotion();
    prevCheckedRef.current = checked;

    const targetX = checked ? ON_X : OFF_X;
    springs.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
    springs.lift.tune(REST_LIFT[0], REST_LIFT[1]);
    springs.x.set(targetX, instant);

    if (changed && !instant) {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      springs.lift.tune(DRAG_LIFT[0], DRAG_LIFT[1]);
      springs.lift.set(1.0, false);
      pulseTimerRef.current = window.setTimeout(() => {
        pulseTimerRef.current = null;
        if (!gestureActiveRef.current) {
          springsRef.current?.lift.tune(REST_LIFT[0], REST_LIFT[1]);
          springsRef.current?.lift.set(0);
        }
      }, 300);
    } else if (instant) {
      springs.lift.set(0, true);
    }
  }, [checked]);

  useEffect(() => {
    const btn = buttonRef.current;
    if (!btn) return;

    let gesture: {
      pointerId: number;
      startClientX: number;
      startX: number;
      moved: boolean;
      previewChecked: boolean;
    } | null = null;

    const onPointerDown = (event: PointerEvent) => {
      if (disabled || !event.isPrimary || event.button !== 0 || gesture || prefersReducedMotion()) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const springs = springsRef.current;
      if (!springs) return;

      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }

      suppressClickRef.current = false;
      gestureActiveRef.current = true;

      gesture = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startX: coordsRef.current.x,
        moved: false,
        previewChecked: checkedRef.current,
      };

      springs.lift.tune(DRAG_LIFT[0], DRAG_LIFT[1]);
      springs.lift.set(1);

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const springs = springsRef.current;
      if (!springs) return;

      const dx = event.clientX - gesture.startClientX;
      if (!gesture.moved && Math.abs(dx) > 4) {
        gesture.moved = true;
        try {
          btn.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture errors on unmounted nodes.
        }
      }

      if (!gesture.moved) return;

      const rawX = gesture.startX + dx;
      const nextX =
        rawX < OFF_X
          ? OFF_X + rubberband(rawX - OFF_X)
          : rawX > ON_X
            ? ON_X + rubberband(rawX - ON_X)
            : rawX;

      const midX = (OFF_X + ON_X) / 2;
      const nextPreview = nextX >= midX;
      if (nextPreview !== gesture.previewChecked) {
        gesture.previewChecked = nextPreview;
        setDragPreviewChecked(nextPreview);
      }

      springs.x.tune(DRAG_SLIDE[0], DRAG_SLIDE[1]);
      springs.x.set(nextX);
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;

      const current = gesture;
      gesture = null;
      gestureActiveRef.current = false;
      setDragPreviewChecked(null);

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);

      try {
        if (btn.hasPointerCapture(current.pointerId)) {
          btn.releasePointerCapture(current.pointerId);
        }
      } catch {
        // Ignore capture release errors.
      }

      const springs = springsRef.current;
      if (current.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);

        const nextState = event.type === 'pointerup' ? current.previewChecked : checkedRef.current;
        if (springs) {
          springs.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
          springs.lift.tune(REST_LIFT[0], REST_LIFT[1]);
          springs.x.set(nextState ? ON_X : OFF_X);
          springs.lift.set(0);
        }
        if (nextState !== checkedRef.current) {
          onChangeRef.current(nextState);
        }
        return;
      }

      // Tap without drag: settle smoothly if click doesn't toggle state (e.g. cancelled or already settled).
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => {
        pulseTimerRef.current = null;
        if (!gestureActiveRef.current) {
          springsRef.current?.lift.tune(REST_LIFT[0], REST_LIFT[1]);
          springsRef.current?.lift.set(0);
        }
      }, 220);
    };

    const onWindowBlur = () => {
      if (!gesture) return;
      gesture = null;
      gestureActiveRef.current = false;
      setDragPreviewChecked(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      springsRef.current?.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
      springsRef.current?.lift.tune(REST_LIFT[0], REST_LIFT[1]);
      springsRef.current?.x.set(checkedRef.current ? ON_X : OFF_X);
      springsRef.current?.lift.set(0);
    };

    btn.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      btn.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [disabled]);

  const visualChecked = dragPreviewChecked ?? checked;

  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      disabled={disabled}
      onClick={() => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          return;
        }
        onCheckedChange(!checked);
      }}
      className={`relative inline-flex h-[34px] w-[62px] shrink-0 cursor-pointer items-center overflow-visible rounded-full select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <GlisseLensDefs filterId={filterId} feImageRef={feImageRef} displacementScale={40} />
      <span
        aria-hidden="true"
        data-switch-track="true"
        className={`pointer-events-none absolute inset-0 rounded-full border transition-colors duration-300 ${
          visualChecked
            ? 'border-transparent'
            : 'border-[var(--arc-border-strong)] bg-[var(--arc-surface-secondary)]'
        }`}
        style={
          visualChecked
            ? { backgroundColor: 'var(--md-sys-color-primary)' }
            : undefined
        }
      />
      <span
        ref={thumbRef}
        aria-hidden="true"
        data-switch-thumb="true"
        className="pointer-events-none absolute left-0 top-[3px] z-20 block rounded-full bg-white shadow-[0_2px_6px_rgba(15,23,42,0.22),0_1px_2px_rgba(15,23,42,0.12)]"
        style={{ width: `${THUMB_W}px`, height: `${THUMB_H}px` }}
      />
    </button>
  );
}
