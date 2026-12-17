'use client';

import { useEffect } from 'react';
import { useOptionalTheme } from '@/context/ThemeContext';
import {
  computePressStretch,
  createSpring,
  prefersReducedMotion,
  type SpringHandle,
} from '@/lib/motion/glisseSpring';

const PRESS_SELECTOR =
  '.glisse-press, .arc-card-hover, .m3-play-morph, a.m3-spring:not([data-segment-id]), button:not(:disabled):not([data-glisse-no-press]):not([data-segment-id])';

interface PressFeel {
  grow: number;
  press: readonly [number, number];
  release: readonly [number, number];
}

const MOUSE_PRESS: PressFeel = { grow: 3.5, press: [420, 29], release: [240, 19.5] };
const TOUCH_PRESS: PressFeel = { grow: 6, press: [480, 27], release: [250, 15.5] };

/**
 * Global Glisse-inspired tactile spring press & pointer-tracked rim sheen controller.
 * Delegates efficiently via document listeners so controls feel fluid without per-button React hooks.
 */
export function GlisseInteractionController() {
  const theme = useOptionalTheme();
  const glassMotionEnabled =
    (theme?.settings.glassMotionEnabled ?? true) && !(theme?.settings.lowEndMode ?? false);

  useEffect(() => {
    if (typeof window === 'undefined' || !glassMotionEnabled || prefersReducedMotion()) return;

    const supportsFineHover =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let activePress: {
      el: HTMLElement;
      pointerId: number;
      startX: number;
      startY: number;
      box: DOMRect;
      feel: PressFeel;
      allowPull: boolean;
      springs: [SpringHandle, SpringHandle, SpringHandle, SpringHandle];
      values: [number, number, number, number];
      settled: boolean;
    } | null = null;

    let activeSheenEl: HTMLElement | null = null;
    let activeSheenRect: DOMRect | null = null;
    let sheenRaf = 0;
    let pendingSheenCoords: { x: number; y: number } | null = null;

    const cleanupPressElement = (el: HTMLElement, allowPull: boolean) => {
      delete el.dataset.glissePressed;
      el.style.removeProperty('scale');
      if (allowPull) {
        el.style.removeProperty('translate');
      }
    };

    const paintPress = (
      el: HTMLElement,
      values: [number, number, number, number],
      targetIdle: boolean,
      allowPull: boolean,
    ) => {
      const atRest =
        targetIdle &&
        Math.abs(values[0] - 1) < 0.001 &&
        Math.abs(values[1] - 1) < 0.001 &&
        (!allowPull || (Math.abs(values[2]) < 0.05 && Math.abs(values[3]) < 0.05));

      if (atRest) {
        el.style.removeProperty('scale');
        if (allowPull) {
          el.style.removeProperty('translate');
        }
        return;
      }
      el.style.scale = `${values[0].toFixed(4)} ${values[1].toFixed(4)}`;
      if (allowPull && (Math.abs(values[2]) >= 0.05 || Math.abs(values[3]) >= 0.05)) {
        el.style.translate = `${values[2].toFixed(2)}px ${values[3].toFixed(2)}px`;
      }
    };

    const releasePress = (event?: PointerEvent) => {
      if (!activePress) return;
      if (event && event.pointerId !== activePress.pointerId) return;

      const current = activePress;
      activePress = null;
      current.settled = true;
      delete current.el.dataset.glissePressed;

      window.removeEventListener('pointermove', onPressMove);
      window.removeEventListener('pointerup', releasePress);
      window.removeEventListener('pointercancel', releasePress);

      const rest = [1, 1, 0, 0];
      current.springs.forEach((spring, idx) => {
        spring.tune(current.feel.release[0], current.feel.release[1]);
        spring.set(rest[idx]);
      });
    };

    const onPressMove = (event: PointerEvent) => {
      if (!activePress || event.pointerId !== activePress.pointerId) return;
      const { box, feel, el } = activePress;
      if (supportsFineHover && el.classList.contains('glisse-sheen')) {
        el.style.setProperty('--glisse-x', `${((event.clientX - box.left) / Math.max(1, box.width)) * 100}%`);
        el.style.setProperty('--glisse-y', `${((event.clientY - box.top) / Math.max(1, box.height)) * 100}%`);
      }

      const stretch = computePressStretch(
        event.clientX - activePress.startX,
        event.clientY - activePress.startY,
        box.width,
        box.height,
        feel.grow,
      );
      const targets = activePress.allowPull
        ? [stretch.scaleX, stretch.scaleY, stretch.translateX, stretch.translateY]
        : [stretch.scaleX, stretch.scaleY, 0, 0];
      activePress.springs.forEach((spring, idx) => {
        spring.tune(feel.press[0], feel.press[1]);
        spring.set(targets[idx]);
      });
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || prefersReducedMotion()) return;
      const target = (event.target as Element | null)?.closest<HTMLElement>(PRESS_SELECTOR);
      if (!target || target.matches(':disabled, [aria-disabled="true"]')) return;
      if (target.closest('.arc-spotlight-container') && !target.hasAttribute('data-spotlight-control')) {
        return;
      }

      if (activePress) {
        activePress.springs.forEach((s) => s.stop());
        cleanupPressElement(activePress.el, activePress.allowPull);
        activePress = null;
      }

      const box = target.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;

      const allowPull =
        target.hasAttribute('data-glisse-pull') &&
        window.getComputedStyle(target).translate === 'none';
      const feel = event.pointerType === 'mouse' ? MOUSE_PRESS : TOUCH_PRESS;
      const values: [number, number, number, number] = [1, 1, 0, 0];
      const pressRecord = {
        el: target,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        box,
        feel,
        allowPull,
        values,
        settled: false,
        springs: [] as unknown as [SpringHandle, SpringHandle, SpringHandle, SpringHandle],
      };

      pressRecord.springs = [0, 1, 2, 3].map((idx) =>
        createSpring(values[idx], feel.press[0], feel.press[1], (nextVal) => {
          pressRecord.values[idx] = nextVal;
          paintPress(pressRecord.el, pressRecord.values, pressRecord.settled, pressRecord.allowPull);
        }),
      ) as [SpringHandle, SpringHandle, SpringHandle, SpringHandle];

      activePress = pressRecord;
      target.dataset.glissePressed = 'true';

      const initial = computePressStretch(0, 0, box.width, box.height, feel.grow);
      pressRecord.springs[0].set(initial.scaleX);
      pressRecord.springs[1].set(initial.scaleY);

      window.addEventListener('pointermove', onPressMove);
      window.addEventListener('pointerup', releasePress);
      window.addEventListener('pointercancel', releasePress);
    };

    const clearActiveSheen = () => {
      if (activeSheenEl) {
        delete activeSheenEl.dataset.glisseHovered;
      }
      activeSheenEl = null;
      activeSheenRect = null;
      pendingSheenCoords = null;
    };

    const flushSheen = () => {
      sheenRaf = 0;
      if (!activeSheenEl || !pendingSheenCoords) return;
      if (!activeSheenRect) {
        activeSheenRect = activeSheenEl.getBoundingClientRect();
      }
      const pctX = ((pendingSheenCoords.x - activeSheenRect.left) / Math.max(1, activeSheenRect.width)) * 100;
      const pctY = ((pendingSheenCoords.y - activeSheenRect.top) / Math.max(1, activeSheenRect.height)) * 100;
      activeSheenEl.style.setProperty('--glisse-x', `${Math.max(0, Math.min(100, pctX)).toFixed(1)}%`);
      activeSheenEl.style.setProperty('--glisse-y', `${Math.max(0, Math.min(100, pctY)).toFixed(1)}%`);
    };

    const invalidateSheenRect = () => {
      activeSheenRect = null;
    };

    const onDocumentPointerMove = (event: PointerEvent) => {
      if (!supportsFineHover || event.pointerType !== 'mouse') return;
      const target = (event.target as Element | null)?.closest<HTMLElement>('.glisse-sheen');
      if (!target) {
        if (activeSheenEl) clearActiveSheen();
        return;
      }
      if (target !== activeSheenEl) {
        if (activeSheenEl) delete activeSheenEl.dataset.glisseHovered;
        activeSheenEl = target;
        activeSheenRect = target.getBoundingClientRect();
        target.dataset.glisseHovered = 'true';
      }
      pendingSheenCoords = { x: event.clientX, y: event.clientY };
      if (!sheenRaf) {
        sheenRaf = window.requestAnimationFrame(flushSheen);
      }
    };

    const onWindowBlur = () => {
      releasePress();
      clearActiveSheen();
    };

    document.addEventListener('pointerdown', onPointerDown);
    if (supportsFineHover) {
      document.addEventListener('pointermove', onDocumentPointerMove, { passive: true });
      document.addEventListener('pointerleave', clearActiveSheen);
      window.addEventListener('scroll', invalidateSheenRect, { passive: true, capture: true });
    }
    window.addEventListener('blur', onWindowBlur);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onDocumentPointerMove);
      document.removeEventListener('pointerleave', clearActiveSheen);
      window.removeEventListener('scroll', invalidateSheenRect, true);
      window.removeEventListener('pointermove', onPressMove);
      window.removeEventListener('pointerup', releasePress);
      window.removeEventListener('pointercancel', releasePress);
      window.removeEventListener('blur', onWindowBlur);
      if (sheenRaf) window.cancelAnimationFrame(sheenRaf);
      if (activePress) {
        activePress.springs.forEach((s) => s.stop());
        cleanupPressElement(activePress.el, activePress.allowPull);
      }
      clearActiveSheen();
    };
  }, [glassMotionEnabled]);

  return null;
}
