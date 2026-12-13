'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createSpring, prefersReducedMotion, type SpringHandle } from '@/lib/motion/glisseSpring';

interface SlidingSegmentedGroupProps {
  activeKey: string;
  role?: 'group' | 'radiogroup';
  ariaLabel?: string;
  className?: string;
  pillClassName?: string;
  pillStyle?: CSSProperties;
  children: ReactNode;
}

/**
 * Glisse-inspired segmented group featuring a spring-animated indicator pill that glides smoothly
 * across active items with subtle tactile lift and instant settling on initial paint or reduced motion.
 */
export function SlidingSegmentedGroup({
  activeKey,
  role = 'group',
  ariaLabel,
  className = '',
  pillClassName = 'rounded-full bg-[var(--md-sys-color-primary)]',
  pillStyle,
  children,
}: SlidingSegmentedGroupProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const springsRef = useRef<{
    x: SpringHandle;
    y: SpringHandle;
    w: SpringHandle;
    h: SpringHandle;
    lift: SpringHandle;
  } | null>(null);
  const coordsRef = useRef({ x: 0, y: 0, w: 0, h: 0, lift: 1 });
  const prevKeyRef = useRef<string | null>(null);
  const [pillReady, setPillReady] = useState(false);

  useLayoutEffect(() => {
    const paintPill = () => {
      const pill = pillRef.current;
      if (!pill) return;
      const { x, y, w, h, lift } = coordsRef.current;
      pill.style.width = `${w.toFixed(1)}px`;
      pill.style.height = `${h.toFixed(1)}px`;
      pill.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${lift.toFixed(4)})`;
    };

    const springs = {
      x: createSpring(0, 620, 42, (v) => {
        coordsRef.current.x = v;
        paintPill();
      }),
      y: createSpring(0, 620, 42, (v) => {
        coordsRef.current.y = v;
        paintPill();
      }),
      w: createSpring(0, 620, 42, (v) => {
        coordsRef.current.w = v;
        paintPill();
      }),
      h: createSpring(0, 620, 42, (v) => {
        coordsRef.current.h = v;
        paintPill();
      }),
      lift: createSpring(1, 520, 28, (v) => {
        coordsRef.current.lift = v;
        paintPill();
      }),
    };
    springsRef.current = springs;

    return () => {
      Object.values(springs).forEach((s) => s.stop());
      springsRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const springs = springsRef.current;
    if (!container || !springs) return;

    const measureAndMove = (forceInstant: boolean) => {
      const escapedKey =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(activeKey)
          : activeKey.replace(/"/g, '\\"');
      const target = container.querySelector<HTMLElement>(`[data-segment-id="${escapedKey}"]`);
      if (!target) {
        setPillReady(false);
        return;
      }

      const nextW = target.offsetWidth;
      const nextH = target.offsetHeight;
      if (nextW <= 0 || nextH <= 0) {
        setPillReady(false);
        return;
      }

      const nextX = target.offsetLeft;
      const nextY = target.offsetTop;
      const instant =
        forceInstant || prevKeyRef.current === null || prefersReducedMotion();

      prevKeyRef.current = activeKey;
      setPillReady(true);

      springs.x.set(nextX, instant);
      springs.y.set(nextY, instant);
      springs.w.set(nextW, instant);
      springs.h.set(nextH, instant);

      if (!instant) {
        springs.lift.set(1.03, false, 0.25);
        window.setTimeout(() => {
          springsRef.current?.lift.set(1);
        }, 70);
      } else {
        springs.lift.set(1, true);
      }
    };

    measureAndMove(false);

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureAndMove(true));
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeKey]);

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      data-glisse-ready={pillReady ? 'true' : 'false'}
      className={`relative ${className}`}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        data-glisse-pill="true"
        className={`pointer-events-none absolute left-0 top-0 z-0 transition-opacity duration-150 ${
          pillReady ? 'opacity-100' : 'opacity-0'
        } ${pillClassName}`}
        style={pillStyle}
      />
      {children}
    </div>
  );
}
