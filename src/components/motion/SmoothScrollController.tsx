'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { useOptionalTheme } from '@/context/ThemeContext';
import {
  applyBoundaryDeceleration,
  classifyWheelInput,
  normalizeWheelDelta,
  stepSmoothScrollFrame,
  type WheelInputKind,
} from '@/lib/scroll/smoothScrollEngine';

interface SmoothScrollControllerProps {
  mainScrollRef?: RefObject<HTMLElement | null>;
  wrapperScrollRef?: RefObject<HTMLElement | null>;
}

interface ContainerScrollState {
  current: number;
  target: number;
  lastWrittenScrollTop: number;
  rafId: number | null;
  lastFrameTime: number;
  inputKind: WheelInputKind;
  prevScrollBehavior: string;
  scrollBehaviorOverridden: boolean;
}

const NATIVE_SCROLL_EXCLUDE_SELECTOR =
  '[data-native-scroll], select, textarea, input[type="range"], [role="slider"], [contenteditable="true"]';

const EXTERNAL_SCROLL_KEYS = new Set([
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'ArrowUp',
  'ArrowDown',
  ' ',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

function getMaxScrollTop(el: HTMLElement): number {
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

function isVerticallyScrollableElement(el: HTMLElement, style: CSSStyleDeclaration): boolean {
  const rootEl = document.scrollingElement;
  const isRoot = el === rootEl || el === document.documentElement;
  const overflowY = style.overflowY;
  const scrollableCss = isRoot
    ? overflowY !== 'hidden' && overflowY !== 'clip'
    : overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';

  return scrollableCss && getMaxScrollTop(el) > 1.5;
}

function canScrollInDirection(el: HTMLElement, deltaY: number): boolean {
  const maxScroll = getMaxScrollTop(el);
  if (maxScroll <= 1.5) return false;
  if (deltaY > 0) return el.scrollTop < maxScroll - 0.5;
  if (deltaY < 0) return el.scrollTop > 0.5;
  return false;
}

function resolveScrollContainer(
  target: EventTarget | null,
  deltaY: number,
  activeContainers: Set<HTMLElement>,
): { container: HTMLElement | null; blockedByContain: boolean } {
  const startNode =
    target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  if (!startNode) return { container: null, blockedByContain: false };

  if (startNode.closest(NATIVE_SCROLL_EXCLUDE_SELECTOR)) {
    return { container: null, blockedByContain: false };
  }

  const rootScrolling = document.scrollingElement as HTMLElement | null;
  let el: HTMLElement | null = startNode instanceof HTMLElement ? startNode : startNode.parentElement;

  while (el) {
    if (el === document.body && rootScrolling && rootScrolling !== document.body) {
      el = rootScrolling;
      continue;
    }

    const style = getComputedStyle(el);
    const isScrollable = isVerticallyScrollableElement(el, style);
    const hasPendingOrRoom = isScrollable && (canScrollInDirection(el, deltaY) || activeContainers.has(el));

    if (hasPendingOrRoom) {
      return { container: el, blockedByContain: false };
    }

    const containsOverscroll =
      style.overscrollBehaviorY === 'contain' || style.overscrollBehaviorY === 'none';
    const isModalOverlay = el.getAttribute('aria-modal') === 'true' || style.position === 'fixed';

    if ((isScrollable && containsOverscroll) || (isModalOverlay && el !== document.documentElement)) {
      return { container: null, blockedByContain: true };
    }

    el = el.parentElement;
  }

  return { container: null, blockedByContain: false };
}

/**
 * Provides lightweight, frame-rate-independent smooth vertical scrolling and gentle
 * top/bottom boundary deceleration across all scrollable ARC Tune viewports and panels.
 */
export function SmoothScrollController({
  mainScrollRef,
  wrapperScrollRef,
}: SmoothScrollControllerProps) {
  const pathname = usePathname();
  const prevPathnameRef = useRef(pathname);
  const theme = useOptionalTheme();
  const smoothScrollEnabled =
    (theme?.settings.smoothScrollEnabled ?? true) && !(theme?.settings.lowEndMode ?? false);

  const statesRef = useRef<WeakMap<HTMLElement, ContainerScrollState>>(new WeakMap());
  const activeContainersRef = useRef<Set<HTMLElement>>(new Set());

  useEffect(() => {
    if (!smoothScrollEnabled) return;
    const states = statesRef.current;
    const activeContainers = activeContainersRef.current;
    let lastWheelTimestamp = 0;

    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = motionQuery?.matches ?? false;

    const stopContainerAnimation = (el: HTMLElement) => {
      const state = states.get(el);
      if (!state) return;

      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }

      if (state.scrollBehaviorOverridden) {
        el.style.scrollBehavior = state.prevScrollBehavior;
        state.scrollBehaviorOverridden = false;
      }

      activeContainers.delete(el);
    };

    const stopAllAnimations = () => {
      for (const el of Array.from(activeContainers)) {
        stopContainerAnimation(el);
      }
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        stopAllAnimations();
      }
    };

    motionQuery?.addEventListener?.('change', handleMotionChange);

    const scheduleTick = (el: HTMLElement, state: ContainerScrollState) => {
      if (state.rafId !== null) return;
      state.lastFrameTime = performance.now();

      const step = (now: number) => {
        if (!el.isConnected || reducedMotion) {
          stopContainerAnimation(el);
          return;
        }

        const externalDrift = Math.abs(el.scrollTop - state.lastWrittenScrollTop);
        if (externalDrift > 2.5) {
          state.current = el.scrollTop;
          state.target = el.scrollTop;
          state.lastWrittenScrollTop = el.scrollTop;
          stopContainerAnimation(el);
          return;
        }

        const dtMs = now - state.lastFrameTime;
        state.lastFrameTime = now;

        const maxScroll = getMaxScrollTop(el);
        const { next, settled } = stepSmoothScrollFrame({
          current: state.current,
          target: state.target,
          maxScroll,
          viewportHeight: el.clientHeight,
          dtMs,
          inputKind: state.inputKind,
        });

        state.current = next;
        el.scrollTop = next;
        state.lastWrittenScrollTop = el.scrollTop;

        if (settled) {
          stopContainerAnimation(el);
          return;
        }

        state.rafId = requestAnimationFrame(step);
      };

      state.rafId = requestAnimationFrame(step);
    };

    const onWheel = (event: WheelEvent) => {
      if (reducedMotion || event.defaultPrevented || event.ctrlKey || event.metaKey) {
        return;
      }

      if (Math.abs(event.deltaY) < 0.01 || Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.15) {
        return;
      }

      const { container, blockedByContain } = resolveScrollContainer(
        event.target,
        event.deltaY,
        activeContainers,
      );

      if (!container) {
        if (blockedByContain) {
          event.preventDefault();
        }
        return;
      }

      const deltaPx = normalizeWheelDelta({
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        viewportHeight: container.clientHeight,
      });
      if (Math.abs(deltaPx) < 0.01) return;

      const now = performance.now();
      const intervalMs = lastWheelTimestamp > 0 ? now - lastWheelTimestamp : 100;
      lastWheelTimestamp = now;

      const inputKind = classifyWheelInput({
        deltaMode: event.deltaMode,
        deltaY: event.deltaY,
        intervalMs,
      });

      const maxScroll = getMaxScrollTop(container);
      if (maxScroll <= 1.5) return;

      event.preventDefault();

      let state = states.get(container);
      const isAnimating = state ? activeContainers.has(container) : false;

      if (!state) {
        state = {
          current: container.scrollTop,
          target: container.scrollTop,
          lastWrittenScrollTop: container.scrollTop,
          rafId: null,
          lastFrameTime: now,
          inputKind,
          prevScrollBehavior: container.style.scrollBehavior,
          scrollBehaviorOverridden: false,
        };
        states.set(container, state);
      } else if (!isAnimating || Math.abs(container.scrollTop - state.lastWrittenScrollTop) > 2.5) {
        state.current = container.scrollTop;
        state.target = container.scrollTop;
        state.lastWrittenScrollTop = container.scrollTop;
      }

      // Reversing wheel direction drops stale opposite momentum so direction changes feel instant
      const remainingQueue = state.target - state.current;
      if (Math.abs(remainingQueue) > 1 && Math.sign(deltaPx) !== Math.sign(remainingQueue)) {
        state.target = state.current;
      }

      state.inputKind = inputKind;
      state.target = applyBoundaryDeceleration({
        target: state.target,
        deltaPx,
        maxScroll,
        viewportHeight: container.clientHeight,
      });

      if (!state.scrollBehaviorOverridden) {
        state.prevScrollBehavior = container.style.scrollBehavior;
        container.style.scrollBehavior = 'auto';
        state.scrollBehaviorOverridden = true;
      }

      activeContainers.add(container);
      scheduleTick(container, state);
    };

    const onPointerOrKeyInterrupt = (event: Event) => {
      if (activeContainers.size === 0) return;

      if (event.type === 'keydown') {
        const keyEvent = event as KeyboardEvent;
        if (!EXTERNAL_SCROLL_KEYS.has(keyEvent.key) || isEditableTarget(keyEvent.target)) {
          return;
        }
      }

      stopAllAnimations();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', onPointerOrKeyInterrupt, { passive: true });
    window.addEventListener('touchstart', onPointerOrKeyInterrupt, { passive: true });
    window.addEventListener('keydown', onPointerOrKeyInterrupt, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onPointerOrKeyInterrupt);
      window.removeEventListener('touchstart', onPointerOrKeyInterrupt);
      window.removeEventListener('keydown', onPointerOrKeyInterrupt);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
      stopAllAnimations();
    };
  }, [smoothScrollEnabled]);

  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    for (const el of Array.from(activeContainersRef.current)) {
      const state = statesRef.current.get(el);
      if (state?.rafId != null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      if (state?.scrollBehaviorOverridden) {
        el.style.scrollBehavior = state.prevScrollBehavior;
        state.scrollBehaviorOverridden = false;
      }
      activeContainersRef.current.delete(el);
    }

    if (typeof window !== 'undefined' && window.location.hash) {
      return;
    }

    for (const node of [mainScrollRef?.current, wrapperScrollRef?.current]) {
      if (node && node.scrollTop !== 0) {
        const prev = node.style.scrollBehavior;
        node.style.scrollBehavior = 'auto';
        node.scrollTop = 0;
        node.style.scrollBehavior = prev;
      }
    }

    const rootEl = document.scrollingElement;
    if (rootEl && rootEl.scrollTop !== 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, mainScrollRef, wrapperScrollRef]);

  return null;
}
