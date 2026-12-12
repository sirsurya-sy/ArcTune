'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import Lenis, { type VirtualScrollData } from 'lenis';
import {
  LENIS_TOUCHPAD_BASE_LERP,
  LENIS_WHEEL_BASE_LERP,
  applyBoundaryDeceleration,
  classifyWheelInput,
  computeLenisEdgeLerp,
} from '@/lib/scroll/smoothScrollEngine';

interface SmoothScrollControllerProps {
  mainScrollRef?: RefObject<HTMLElement | null>;
  wrapperScrollRef?: RefObject<HTMLElement | null>;
}

type LenisTarget = HTMLElement | Window;
type LenisWheelEvent = (WheelEvent | TouchEvent) & { lenisStopPropagation?: boolean };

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

function shouldContainOverscroll(el: HTMLElement): boolean {
  const style = getComputedStyle(el);
  if (style.overscrollBehaviorY === 'contain' || style.overscrollBehaviorY === 'none') {
    return true;
  }
  return el.getAttribute('aria-modal') === 'true' || style.position === 'fixed';
}

function isInsideBlockedModalOutsideContainer(
  target: EventTarget | null,
  containerEl: HTMLElement,
): boolean {
  const startNode =
    target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  if (!startNode) return false;
  const modal = startNode.closest('[aria-modal="true"]');
  if (!modal) return false;
  return modal !== containerEl && !modal.contains(containerEl);
}

function findInnermostScrollableDescendant(
  target: EventTarget | null,
  stopNodes: Set<HTMLElement>,
): HTMLElement | null {
  const startNode =
    target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  if (!startNode || startNode.closest(NATIVE_SCROLL_EXCLUDE_SELECTOR)) {
    return null;
  }

  let el: HTMLElement | null = startNode instanceof HTMLElement ? startNode : startNode.parentElement;
  while (el) {
    if (el === document.body || el === document.documentElement || stopNodes.has(el)) {
      return null;
    }

    const style = getComputedStyle(el);
    if (isVerticallyScrollableElement(el, style)) {
      return el;
    }

    el = el.parentElement;
  }

  return null;
}

/**
 * Orchestrates Lenis smooth scrolling with inertia glide and progressive top/bottom
 * edge deceleration across all ARC Tune viewports, sidebars, dropdowns, and dialogs.
 */
export function SmoothScrollController({
  mainScrollRef,
  wrapperScrollRef,
}: SmoothScrollControllerProps) {
  const pathname = usePathname();
  const prevPathnameRef = useRef(pathname);
  const instancesRef = useRef<Map<LenisTarget, Lenis>>(new Map());
  const rootTargetsRef = useRef<LenisTarget[]>([]);
  const dynamicElementsRef = useRef<Set<HTMLElement>>(new Set());

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function' ||
      typeof ResizeObserver !== 'function'
    ) {
      return;
    }

    const instances = instancesRef.current;
    const dynamicElements = dynamicElementsRef.current;
    const lastActualMap = new WeakMap<LenisTarget, number>();
    const mainEl = mainScrollRef?.current ?? null;
    const wrapperEl = wrapperScrollRef?.current ?? null;
    const stopNodes = new Set<HTMLElement>();
    if (mainEl) stopNodes.add(mainEl);
    if (wrapperEl) stopNodes.add(wrapperEl);

    let lastWheelTimestamp = 0;
    let rafId: number | null = null;

    const syncIfExternalScrollMoved = (target: LenisTarget, inst: Lenis) => {
      const actual = inst.actualScroll;
      if (inst.isScrolling === 'smooth') {
        const lastKnown = lastActualMap.get(target) ?? actual;
        if (Math.abs(actual - lastKnown) > 3) {
          inst.reset();
          lastActualMap.set(target, inst.actualScroll);
        }
      } else {
        lastActualMap.set(target, actual);
      }
    };

    const tick = (now: number) => {
      rafId = null;
      let anyAnimating = false;

      for (const [target, inst] of instances.entries()) {
        syncIfExternalScrollMoved(target, inst);
        if (inst.isScrolling === 'smooth') {
          if (!inst.time || now - inst.time > 100) {
            inst.time = now - 1000 / 60;
          }
          inst.raf(now);
          lastActualMap.set(target, inst.actualScroll);
          if (inst.isScrolling === 'smooth') {
            anyAnimating = true;
          }
        }
      }

      if (anyAnimating) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureRaf = () => {
      if (rafId !== null) return;
      const hasAnimating = Array.from(instances.values()).some(
        (inst) => inst.isScrolling === 'smooth',
      );
      if (hasAnimating) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const sweepDisconnected = () => {
      for (const el of Array.from(dynamicElements)) {
        if (!el.isConnected) {
          instances.get(el)?.destroy();
          instances.delete(el);
          dynamicElements.delete(el);
        }
      }
    };

    const isPreventedNode = (node: HTMLElement): boolean =>
      Boolean(node.closest(NATIVE_SCROLL_EXCLUDE_SELECTOR));

    const mountLenis = (target: LenisTarget, opts: { isRoot: boolean; overscroll: boolean }): Lenis => {
      const existing = instances.get(target);
      if (existing) return existing;

      const htmlElement = target instanceof HTMLElement ? target : null;
      const rootEl =
        htmlElement ??
        ((document.scrollingElement as HTMLElement | null) ?? document.documentElement);

      let instance!: Lenis;

      const handleVirtualScroll = (data: VirtualScrollData): boolean => {
        const rawEvent = data.event as LenisWheelEvent;
        if (rawEvent.ctrlKey || (rawEvent instanceof WheelEvent && rawEvent.metaKey)) {
          return false;
        }

        const isWheel = rawEvent.type === 'wheel';
        if (!isWheel) {
          return true;
        }

        if (isInsideBlockedModalOutsideContainer(rawEvent.target, rootEl)) {
          if (rawEvent.cancelable) rawEvent.preventDefault();
          return false;
        }

        if (
          Math.abs(data.deltaY) < 0.01 ||
          Math.abs(data.deltaX) > Math.abs(data.deltaY) * 1.15
        ) {
          return false;
        }

        const style = getComputedStyle(rootEl);
        if (!isVerticallyScrollableElement(rootEl, style)) {
          return false;
        }

        sweepDisconnected();
        syncIfExternalScrollMoved(target, instance);

        if (instance.prefersReducedMotion) {
          if (instance.isScrolling === 'smooth') {
            instance.reset();
          }
          return false;
        }

        const now = performance.now();
        const intervalMs = lastWheelTimestamp > 0 ? now - lastWheelTimestamp : 100;
        lastWheelTimestamp = now;

        const wheelEvent = rawEvent as WheelEvent;
        const inputKind = classifyWheelInput({
          deltaMode: wheelEvent.deltaMode,
          deltaY: wheelEvent.deltaY,
          intervalMs,
        });
        const baseLerp =
          inputKind === 'touchpad' ? LENIS_TOUCHPAD_BASE_LERP : LENIS_WHEEL_BASE_LERP;

        const maxScroll = instance.limit;
        if (maxScroll <= 1.5) {
          return false;
        }

        // Drop opposite residual queue immediately when user reverses direction mid-glide
        const remainingQueue = instance.targetScroll - instance.animatedScroll;
        if (Math.abs(remainingQueue) > 2 && Math.sign(data.deltaY) !== Math.sign(remainingQueue)) {
          instance.targetScroll = instance.animatedScroll;
        }

        const viewportHeight =
          target === window ? window.innerHeight : rootEl.clientHeight || window.innerHeight;

        const currentTarget = instance.targetScroll;
        const nextTarget = applyBoundaryDeceleration({
          target: currentTarget,
          deltaPx: data.deltaY,
          maxScroll,
          viewportHeight,
        });

        const cushionedDelta = nextTarget - currentTarget;
        if (Math.abs(cushionedDelta) < 0.01) {
          if (!opts.overscroll) {
            if (rawEvent.cancelable) rawEvent.preventDefault();
            rawEvent.lenisStopPropagation = true;
          }
          return false;
        }

        instance.options.lerp = computeLenisEdgeLerp({
          baseLerp,
          target: currentTarget,
          deltaPx: cushionedDelta,
          maxScroll,
          viewportHeight,
        });

        data.deltaY = cushionedDelta;
        lastActualMap.set(target, instance.actualScroll);
        queueMicrotask(ensureRaf);
        return true;
      };

      instance = new Lenis({
        wrapper: target,
        content: htmlElement ?? document.documentElement,
        eventsTarget: target,
        lerp: LENIS_WHEEL_BASE_LERP,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 1,
        autoResize: true,
        naiveDimensions: true,
        autoRaf: false,
        overscroll: opts.overscroll,
        allowNestedScroll: false,
        anchors: opts.isRoot,
        stopInertiaOnNavigate: opts.isRoot,
        respectReducedMotion: true,
        prevent: isPreventedNode,
        virtualScroll: handleVirtualScroll,
      });

      lastActualMap.set(target, instance.actualScroll);
      instance.on('scroll', (inst) => {
        lastActualMap.set(target, inst.actualScroll);
      });

      instances.set(target, instance);
      if (htmlElement) {
        dynamicElements.add(htmlElement);
      }
      return instance;
    };

    const mountedRoots: LenisTarget[] = [];
    if (mainEl) mountedRoots.push(mainEl);
    if (wrapperEl) mountedRoots.push(wrapperEl);
    mountedRoots.push(window);
    rootTargetsRef.current = mountedRoots;

    for (const rootTarget of mountedRoots) {
      mountLenis(rootTarget, { isRoot: rootTarget === window, overscroll: true });
    }

    const onWheelCapture = (event: WheelEvent) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaY) < 0.01 || Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.15) {
        return;
      }

      const nested = findInnermostScrollableDescendant(event.target, stopNodes);
      if (!nested || instances.has(nested)) return;

      mountLenis(nested, {
        isRoot: false,
        overscroll: !shouldContainOverscroll(nested),
      });
    };

    const onKeyInterrupt = (event: KeyboardEvent) => {
      if (!EXTERNAL_SCROLL_KEYS.has(event.key) || isEditableTarget(event.target)) {
        return;
      }
      for (const inst of instances.values()) {
        if (inst.isScrolling === 'smooth') {
          inst.reset();
        }
      }
    };

    const onPointerInterrupt = (event: PointerEvent) => {
      const targetEl =
        event.target instanceof Element
          ? event.target
          : event.target instanceof Node
            ? event.target.parentElement
            : null;
      if (!targetEl) return;

      for (const [targetKey, inst] of instances.entries()) {
        if (inst.isScrolling !== 'smooth') continue;
        if (!(targetKey instanceof HTMLElement)) {
          if (event.clientX >= document.documentElement.clientWidth) {
            inst.reset();
          }
          continue;
        }
        const rect = targetKey.getBoundingClientRect();
        if (
          event.clientX >= rect.left + targetKey.clientWidth &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        ) {
          inst.reset();
        }
      }
    };

    const onAnchorClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href*="#"]')) {
        queueMicrotask(ensureRaf);
      }
    };

    window.addEventListener('wheel', onWheelCapture, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyInterrupt, { passive: true });
    window.addEventListener('pointerdown', onPointerInterrupt, { passive: true });
    window.addEventListener('click', onAnchorClick, { passive: true });

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('wheel', onWheelCapture, { capture: true });
      window.removeEventListener('keydown', onKeyInterrupt);
      window.removeEventListener('pointerdown', onPointerInterrupt);
      window.removeEventListener('click', onAnchorClick);
      for (const inst of instances.values()) {
        inst.destroy();
      }
      instances.clear();
      dynamicElements.clear();
      rootTargetsRef.current = [];
    };
  }, [mainScrollRef, wrapperScrollRef]);

  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    const instances = instancesRef.current;
    for (const el of Array.from(dynamicElementsRef.current)) {
      if (!el.isConnected) {
        instances.get(el)?.destroy();
        instances.delete(el);
        dynamicElementsRef.current.delete(el);
      }
    }

    if (typeof window !== 'undefined' && window.location.hash) {
      return;
    }

    for (const target of rootTargetsRef.current) {
      const inst = instances.get(target);
      if (inst) {
        inst.scrollTo(0, { immediate: true, force: true });
      } else if (target === window && typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }, [pathname]);

  return null;
}
