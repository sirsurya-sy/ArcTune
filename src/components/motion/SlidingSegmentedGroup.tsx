'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createSpring, prefersReducedMotion, type SpringHandle } from '@/lib/motion/glisseSpring';
import { GlisseLensDefs, useGlisseLensFilter } from '@/components/motion/GlisseLensDefs';

export type SegmentOrientation = 'horizontal' | 'vertical' | 'grid';
export type SegmentVariant = 'segmented' | 'tab-bar';

interface SlidingSegmentedGroupProps {
  activeKey: string;
  orientation?: SegmentOrientation;
  variant?: SegmentVariant;
  role?: 'group' | 'radiogroup' | 'tablist' | 'none';
  ariaLabel?: string;
  className?: string;
  pillClassName?: string;
  pillStyle?: CSSProperties;
  children: ReactNode;
}

interface SlotBox {
  el: HTMLElement;
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

// Smooth medium-paced underdamped springs with distinct elastic bounce on both click and drag settle.
const REST_SLIDE: readonly [number, number] = [180, 13.5];
const REST_LIFT: readonly [number, number] = [210, 14.0];
const DRAG_SLIDE: readonly [number, number] = [1500, 62];
const DRAG_LIFT: readonly [number, number] = [320, 19.5];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function rubberband(overshoot: number, span = 48): number {
  return (overshoot * span * 0.35) / (span + 0.35 * Math.abs(overshoot));
}

function measureSlotBoxes(container: HTMLElement): SlotBox[] {
  const containerRect = container.getBoundingClientRect();
  const scaleX = container.offsetWidth && containerRect.width ? containerRect.width / container.offsetWidth : 1;
  const scaleY = container.offsetHeight && containerRect.height ? containerRect.height / container.offsetHeight : 1;
  // Pill is absolutely positioned relative to container's inner padding box (inside any CSS border).
  const borderLeft = container.clientLeft || 0;
  const borderTop = container.clientTop || 0;

  return [...container.querySelectorAll<HTMLElement>('[data-segment-id]')].map((el) => {
    const r = el.getBoundingClientRect();
    const x = (r.left - containerRect.left) / scaleX - borderLeft;
    const y = (r.top - containerRect.top) / scaleY - borderTop;
    const w = r.width / scaleX;
    const h = r.height / scaleY;
    return {
      el,
      key: el.dataset.segmentId ?? '',
      x,
      y,
      w,
      h,
      cx: x + w / 2,
      cy: y + h / 2,
    };
  });
}

function findClosestSlot(slots: readonly SlotBox[], targetCx: number, targetCy: number): SlotBox | null {
  let best: SlotBox | null = null;
  let bestDistSq = Infinity;
  for (const slot of slots) {
    const dx = slot.cx - targetCx;
    const dy = slot.cy - targetCy;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = slot;
    }
  }
  return best;
}

/**
 * Glisse-inspired spring indicator group supporting click pulse, hold-to-lift Liquid Glass lens,
 * and smooth pointer/touch drag switching across horizontal, vertical, and wrapped tab/switch tracks.
 */
export function SlidingSegmentedGroup({
  activeKey,
  orientation = 'horizontal',
  variant = 'segmented',
  role = 'group',
  ariaLabel,
  className = '',
  pillClassName = 'rounded-full bg-[var(--md-sys-color-primary)]',
  pillStyle,
  children,
}: SlidingSegmentedGroupProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const glossRef = useRef<HTMLSpanElement>(null);
  const springsRef = useRef<{
    x: SpringHandle;
    y: SpringHandle;
    w: SpringHandle;
    h: SpringHandle;
    lift: SpringHandle;
  } | null>(null);
  const coordsRef = useRef({ x: 0, y: 0, w: 0, h: 0, lift: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const prevKeyRef = useRef<string | null>(null);
  const gestureActiveRef = useRef(false);
  const pulseTimerRef = useRef<number | null>(null);
  const activeKeyRef = useRef(activeKey);
  const orientationRef = useRef(orientation);
  const variantRef = useRef(variant);

  const { filterId, feImageRef, syncLensFilter } = useGlisseLensFilter();
  const [pillReady, setPillReady] = useState(false);

  useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  useEffect(() => {
    orientationRef.current = orientation;
  }, [orientation]);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useLayoutEffect(() => {
    const paintPill = () => {
      const pill = pillRef.current;
      const gloss = glossRef.current;
      const container = containerRef.current;
      if (!pill || !container) return;

      const { x, y, w, h, lift } = coordsRef.current;
      const safeW = Math.max(1, w);
      const safeH = Math.max(1, h);

      // Match Settings LiquidGlassSwitch compact proportions (~14-18px horizontal, 14-16px vertical swell).
      const growX = variantRef.current === 'tab-bar' ? (orientationRef.current === 'vertical' ? 14 : 16) : 18;
      const growY = variantRef.current === 'tab-bar' ? 14 : 16;
      const lagX = clamp((targetRef.current.x - x) / safeW, -0.35, 0.35);
      const lagY = clamp((targetRef.current.y - y) / safeH, -0.35, 0.35);
      const flowX = lift > 0.06 ? 1 + Math.abs(lagX) * 0.16 - Math.abs(lagY) * 0.06 : 1;
      const flowY = lift > 0.06 ? 1 + Math.abs(lagY) * 0.16 - Math.abs(lagX) * 0.06 : 1;
      const sx = (1 + (growX / safeW) * lift) * flowX;
      const sy = (1 + (growY / safeH) * lift) * flowY;

      const transformStr = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      pill.style.width = `${w.toFixed(1)}px`;
      pill.style.height = `${h.toFixed(1)}px`;
      pill.style.transform = transformStr;

      if (gloss) {
        gloss.style.width = `${w.toFixed(1)}px`;
        gloss.style.height = `${h.toFixed(1)}px`;
        gloss.style.transform = transformStr;
        gloss.style.opacity = lift > 0.06 ? String(Math.min(1, lift)) : '0';
      }

      const isLiteMode = document.documentElement.dataset.performanceMode === 'lite';
      if (lift > 0.06 && !isLiteMode) {
        container.dataset.lifted = 'true';
        const cornerRadius = variantRef.current === 'tab-bar' ? 18 : h / 2;
        if (syncLensFilter(w, h, cornerRadius)) {
          const opticalLayer = gloss ?? pill;
          opticalLayer.style.backdropFilter = `url(#${filterId}) blur(0.35px) saturate(1.75)`;
          opticalLayer.style.setProperty(
            '-webkit-backdrop-filter',
            `url(#${filterId}) blur(0.35px) saturate(1.75)`
          );
        }
        if (gloss) {
          pill.style.removeProperty('backdrop-filter');
          pill.style.removeProperty('-webkit-backdrop-filter');
        }
      } else {
        delete container.dataset.lifted;
        pill.style.removeProperty('backdrop-filter');
        pill.style.removeProperty('-webkit-backdrop-filter');
        if (gloss) {
          gloss.style.removeProperty('backdrop-filter');
          gloss.style.removeProperty('-webkit-backdrop-filter');
        }
      }
    };

    const springs = {
      x: createSpring(0, REST_SLIDE[0], REST_SLIDE[1], (v) => {
        coordsRef.current.x = v;
        paintPill();
      }),
      y: createSpring(0, REST_SLIDE[0], REST_SLIDE[1], (v) => {
        coordsRef.current.y = v;
        paintPill();
      }),
      w: createSpring(0, REST_SLIDE[0], REST_SLIDE[1], (v) => {
        coordsRef.current.w = v;
        paintPill();
      }),
      h: createSpring(0, REST_SLIDE[0], REST_SLIDE[1], (v) => {
        coordsRef.current.h = v;
        paintPill();
      }),
      lift: createSpring(0, REST_LIFT[0], REST_LIFT[1], (v) => {
        coordsRef.current.lift = v;
        paintPill();
      }),
    };
    springsRef.current = springs;

    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      Object.values(springs).forEach((s) => s.stop());
      springsRef.current = null;
    };
  }, [filterId, syncLensFilter]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const springs = springsRef.current;
    if (!container || !springs || gestureActiveRef.current) return;

    const measureAndSettle = (fromResize: boolean) => {
      const slots = measureSlotBoxes(container);
      const target = slots.find((slot) => slot.key === activeKey);
      if (!target || target.w <= 0 || target.h <= 0) {
        if (pulseTimerRef.current !== null) {
          window.clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
        container.querySelectorAll<HTMLElement>('[data-glisse-over]').forEach((node) => {
          delete node.dataset.glisseOver;
        });
        prevKeyRef.current = null;
        springs.lift.set(0, true);
        setPillReady(false);
        return;
      }

      const keyChanged = prevKeyRef.current !== null && prevKeyRef.current !== activeKey;
      // Only force instant snap on initial mount or reduced motion; never snap-kill an ongoing click bounce on resize.
      const instant = prevKeyRef.current === null || prefersReducedMotion();
      if (fromResize && !instant && (pulseTimerRef.current !== null || keyChanged)) {
        return;
      }

      prevKeyRef.current = activeKey;
      setPillReady(true);

      springs.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
      springs.y.tune(REST_SLIDE[0], REST_SLIDE[1]);
      springs.w.tune(REST_SLIDE[0], REST_SLIDE[1]);
      springs.h.tune(REST_SLIDE[0], REST_SLIDE[1]);
      springs.lift.tune(REST_LIFT[0], REST_LIFT[1]);

      const alignNow = instant || (fromResize && pulseTimerRef.current === null && Math.abs(coordsRef.current.lift) < 0.05);
      targetRef.current = { x: target.x, y: target.y };
      springs.x.set(target.x, alignNow);
      springs.y.set(target.y, alignNow);
      springs.w.set(target.w, alignNow);
      springs.h.set(target.h, alignNow);

      const wasLifted = coordsRef.current.lift > 0.05;
      if ((keyChanged || wasLifted) && !instant) {
        if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
        springs.lift.tune(DRAG_LIFT[0], DRAG_LIFT[1]);
        springs.lift.set(1.0, false);
        pulseTimerRef.current = window.setTimeout(() => {
          pulseTimerRef.current = null;
          if (!gestureActiveRef.current) {
            springsRef.current?.lift.tune(REST_LIFT[0], REST_LIFT[1]);
            springsRef.current?.lift.set(0);
          }
        }, 320);
      } else if (instant) {
        springs.lift.set(0, true);
      }
    };

    measureAndSettle(false);

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (!gestureActiveRef.current) measureAndSettle(true);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let gesture: {
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originSlot: SlotBox;
      slots: SlotBox[];
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      scaleX: number;
      scaleY: number;
      containerLeft: number;
      containerTop: number;
      moved: boolean;
      currentOver: SlotBox;
    } | null = null;

    let suppressNextClickTarget: HTMLElement | null = null;
    let suppressClearTimer = 0;

    const clearHoverMarks = () => {
      container.querySelectorAll<HTMLElement>('[data-glisse-over]').forEach((node) => {
        delete node.dataset.glisseOver;
      });
    };

    const setOverSlot = (slot: SlotBox | null) => {
      clearHoverMarks();
      if (slot) {
        slot.el.dataset.glisseOver = 'true';
      }
    };

    const settleToCurrentActive = (instant = false) => {
      const springs = springsRef.current;
      if (!springs) return;
      const slots = measureSlotBoxes(container);
      const target = slots.find((s) => s.key === activeKeyRef.current);
      clearHoverMarks();
      springs.lift.tune(REST_LIFT[0], REST_LIFT[1]);
      springs.lift.set(0, instant);
      if (target) {
        targetRef.current = { x: target.x, y: target.y };
        springs.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
        springs.y.tune(REST_SLIDE[0], REST_SLIDE[1]);
        springs.w.tune(REST_SLIDE[0], REST_SLIDE[1]);
        springs.h.tune(REST_SLIDE[0], REST_SLIDE[1]);
        springs.x.set(target.x, instant);
        springs.y.set(target.y, instant);
        springs.w.set(target.w, instant);
        springs.h.set(target.h, instant);
      }
    };

    const updateLensLight = (clientX: number) => {
      const pill = pillRef.current;
      const gloss = glossRef.current;
      if (!pill || !gesture) return;
      const lensLeftScreen = gesture.containerLeft + coordsRef.current.x * gesture.scaleX;
      const lensW = Math.max(1, coordsRef.current.w * gesture.scaleX);
      const pct = clamp(((clientX - lensLeftScreen) / lensW) * 100, 5, 95);
      const pctVal = `${pct.toFixed(1)}%`;
      pill.style.setProperty('--glisse-pill-x', pctVal);
      gloss?.style.setProperty('--glisse-pill-x', pctVal);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || gesture || prefersReducedMotion()) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      suppressNextClickTarget = null;
      window.clearTimeout(suppressClearTimer);

      const targetEl = event.target as HTMLElement | null;
      if (!targetEl || targetEl.closest('[data-glisse-ignore="true"]')) return;

      const segEl = targetEl.closest<HTMLElement>('[data-segment-id]');
      if (!segEl || !container.contains(segEl) || segEl.matches(':disabled, [aria-disabled="true"]')) {
        return;
      }

      const springs = springsRef.current;
      if (!springs) return;

      const slots = measureSlotBoxes(container);
      const originSlot = slots.find((s) => s.el === segEl);
      if (!originSlot || originSlot.w <= 0 || originSlot.h <= 0) return;

      const containerRect = container.getBoundingClientRect();
      const scaleX = container.offsetWidth && containerRect.width ? containerRect.width / container.offsetWidth : 1;
      const scaleY = container.offsetHeight && containerRect.height ? containerRect.height / container.offsetHeight : 1;

      const minX = Math.min(...slots.map((s) => s.x));
      const maxX = Math.max(...slots.map((s) => s.x));
      const minY = Math.min(...slots.map((s) => s.y));
      const maxY = Math.max(...slots.map((s) => s.y));

      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }

      gestureActiveRef.current = true;
      setPillReady(true);

      const activeSlot = slots.find((s) => s.key === activeKeyRef.current) ?? originSlot;
      gesture = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originSlot,
        slots,
        minX,
        maxX,
        minY,
        maxY,
        scaleX,
        scaleY,
        containerLeft: containerRect.left,
        containerTop: containerRect.top,
        moved: false,
        currentOver: originSlot,
      };

      setOverSlot(activeSlot);
      updateLensLight(event.clientX);

      // Hold lifts smoothly into Liquid Glass; keep active position anchored until click commits or user drags.
      springs.lift.tune(DRAG_LIFT[0], DRAG_LIFT[1]);
      if (prevKeyRef.current === null) {
        targetRef.current = { x: activeSlot.x, y: activeSlot.y };
        springs.x.set(activeSlot.x, true);
        springs.y.set(activeSlot.y, true);
        springs.w.set(activeSlot.w, true);
        springs.h.set(activeSlot.h, true);
        prevKeyRef.current = activeSlot.key;
      }
      springs.lift.set(1);

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const springs = springsRef.current;
      if (!springs) return;

      const rawDx = (event.clientX - gesture.startClientX) / gesture.scaleX;
      const rawDy = (event.clientY - gesture.startClientY) / gesture.scaleY;
      if (!gesture.moved && Math.hypot(rawDx, rawDy) > 5) {
        gesture.moved = true;
        try {
          container.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture rejection on detached controls.
        }
      }

      if (!gesture.moved) {
        updateLensLight(event.clientX);
        return;
      }

      const orient = orientationRef.current;
      let nextX = gesture.originSlot.x;
      let nextY = gesture.originSlot.y;

      if (orient !== 'vertical') {
        const rawX = gesture.originSlot.x + rawDx;
        if (rawX < gesture.minX) nextX = gesture.minX + rubberband(rawX - gesture.minX);
        else if (rawX > gesture.maxX) nextX = gesture.maxX + rubberband(rawX - gesture.maxX);
        else nextX = rawX;
      }

      if (orient !== 'horizontal') {
        const rawY = gesture.originSlot.y + rawDy;
        if (rawY < gesture.minY) nextY = gesture.minY + rubberband(rawY - gesture.minY);
        else if (rawY > gesture.maxY) nextY = gesture.maxY + rubberband(rawY - gesture.maxY);
        else nextY = rawY;
      }

      const curW = coordsRef.current.w || gesture.originSlot.w;
      const curH = coordsRef.current.h || gesture.originSlot.h;
      const closest = findClosestSlot(gesture.slots, nextX + curW / 2, nextY + curH / 2);

      if (closest) {
        gesture.currentOver = closest;
        setOverSlot(closest);
        springs.w.tune(DRAG_SLIDE[0], DRAG_SLIDE[1]);
        springs.h.tune(DRAG_SLIDE[0], DRAG_SLIDE[1]);
        springs.w.set(closest.w);
        springs.h.set(closest.h);
      }

      targetRef.current = { x: nextX, y: nextY };
      springs.x.tune(DRAG_SLIDE[0], DRAG_SLIDE[1]);
      springs.y.tune(DRAG_SLIDE[0], DRAG_SLIDE[1]);
      springs.x.set(nextX);
      springs.y.set(nextY);
      updateLensLight(event.clientX);
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;

      const current = gesture;
      gesture = null;
      gestureActiveRef.current = false;

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);

      try {
        if (container.hasPointerCapture(current.pointerId)) {
          container.releasePointerCapture(current.pointerId);
        }
      } catch {
        // Ignore capture release errors.
      }

      const releasedOver = current.currentOver;
      const didDrag = current.moved;

      if (event.type === 'pointerup' && didDrag && releasedOver) {
        // Suppress only the trailing native click from this pointer gesture before yielding to the next task.
        suppressNextClickTarget = current.originSlot.el;
        window.clearTimeout(suppressClearTimer);
        suppressClearTimer = window.setTimeout(() => {
          suppressNextClickTarget = null;
        }, 0);

        clearHoverMarks();
        // Snap spring directly toward released selection before Next/React updates state.
        const springs = springsRef.current;
        if (springs) {
          targetRef.current = { x: releasedOver.x, y: releasedOver.y };
          springs.x.tune(REST_SLIDE[0], REST_SLIDE[1]);
          springs.y.tune(REST_SLIDE[0], REST_SLIDE[1]);
          springs.w.tune(REST_SLIDE[0], REST_SLIDE[1]);
          springs.h.tune(REST_SLIDE[0], REST_SLIDE[1]);
          springs.lift.tune(REST_LIFT[0], REST_LIFT[1]);
          springs.x.set(releasedOver.x);
          springs.y.set(releasedOver.y);
          springs.w.set(releasedOver.w);
          springs.h.set(releasedOver.h);
          springs.lift.set(0);
        }

        if (releasedOver.key !== activeKeyRef.current) {
          prevKeyRef.current = releasedOver.key;
          releasedOver.el.click();
        }
        return;
      }

      // Non-drag tap: let browser/Next.js click commit cleanly and always settle lift if no new transition takes over.
      clearHoverMarks();
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => {
        pulseTimerRef.current = null;
        if (!gestureActiveRef.current) {
          settleToCurrentActive(false);
        }
      }, 240);
    };

    const onCaptureClick = (event: MouseEvent) => {
      if (!event.isTrusted || !suppressNextClickTarget) return;
      const clicked = (event.target as Element | null)?.closest<HTMLElement>('[data-segment-id]');
      if (clicked && clicked === suppressNextClickTarget) {
        suppressNextClickTarget = null;
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onDragStart = (event: DragEvent) => {
      if ((event.target as Element | null)?.closest('[data-segment-id]')) {
        event.preventDefault();
      }
    };

    const onTouchMove = (event: TouchEvent) => {
      if (gesture?.moved && event.cancelable) {
        event.preventDefault();
      }
    };

    const onWindowBlur = () => {
      if (!gesture) return;
      gesture = null;
      gestureActiveRef.current = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      settleToCurrentActive(true);
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('click', onCaptureClick, true);
    container.addEventListener('dragstart', onDragStart);
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('blur', onWindowBlur);

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('click', onCaptureClick, true);
      container.removeEventListener('dragstart', onDragStart);
      container.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
      window.clearTimeout(suppressClearTimer);
      clearHoverMarks();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role={role === 'none' ? undefined : role}
      aria-label={ariaLabel}
      data-glisse-ready={pillReady ? 'true' : 'false'}
      data-glisse-orientation={orientation}
      data-glisse-variant={variant}
      className={`relative select-none touch-pan-y overflow-visible ${className}`}
    >
      <GlisseLensDefs filterId={filterId} feImageRef={feImageRef} displacementScale={13} />
      <span
        ref={pillRef}
        aria-hidden="true"
        data-glisse-pill="true"
        className={`pointer-events-none absolute left-0 top-0 z-0 ${
          pillReady ? 'opacity-100' : 'opacity-0'
        } ${pillClassName}`}
        style={pillStyle}
      />
      <span
        ref={glossRef}
        aria-hidden="true"
        data-glisse-gloss="true"
        className={`pointer-events-none absolute left-0 top-0 z-[34] opacity-0 ${
          variant === 'tab-bar' ? 'rounded-2xl' : 'rounded-full'
        }`}
      />
      {children}
    </div>
  );
}
