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

interface StyleScrollCacheEntry {
  scrollable: boolean;
  contain: boolean;
  checkedAt: number;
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

const SKIP_COMPUTED_STYLE_TAGS = new Set([
  'SPAN',
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'IMG',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'BUTTON',
  'A',
  'LABEL',
  'STRONG',
  'EM',
  'CODE',
  'I',
]);

const STYLE_CACHE_TTL_MS = 300;
const SUBPIXEL_FINISH_GAP_PX = 0.45;
const SUBPIXEL_FINISH_VEL_PX = 0.15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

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

function readScrollMeta(
  el: HTMLElement,
  cache: WeakMap<HTMLElement, StyleScrollCacheEntry>,
  now: number,
  skipNonScrollTags: boolean,
): StyleScrollCacheEntry {
  if (skipNonScrollTags && SKIP_COMPUTED_STYLE_TAGS.has(el.tagName) && !el.style.overflowY) {
    return { scrollable: false, contain: false, checkedAt: now };
  }

  const cached = cache.get(el);
  if (cached && now - cached.checkedAt < STYLE_CACHE_TTL_MS) {
    return cached;
  }

  const style = getComputedStyle(el);
  const rootEl = document.scrollingElement;
  const isRoot = el === rootEl || el === document.documentElement;
  const overflowY = style.overflowY;
  const scrollableCss = isRoot
    ? overflowY !== 'hidden' && overflowY !== 'clip'
    : overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';

  const scrollable = scrollableCss && el.scrollHeight - el.clientHeight > 1.5;
  const contain =
    style.overscrollBehaviorY === 'contain' ||
    style.overscrollBehaviorY === 'none' ||
    el.getAttribute('aria-modal') === 'true' ||
    style.position === 'fixed';

  const entry: StyleScrollCacheEntry = { scrollable, contain, checkedAt: now };
  cache.set(el, entry);
  return entry;
}

function findInnermostScrollableDescendant(
  target: EventTarget | null,
  stopNodes: Set<HTMLElement>,
  cache: WeakMap<HTMLElement, StyleScrollCacheEntry>,
  now: number,
): { element: HTMLElement; contain: boolean } | null {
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

    const meta = readScrollMeta(el, cache, now, true);
    if (meta.scrollable) {
      return { element: el, contain: meta.contain };
    }

    el = el.parentElement;
  }

  return null;
}

/**
 * Orchestrates frame-paced Lenis smooth scrolling with inertia glide and progressive
 * top/bottom edge deceleration across ARC Tune viewports, sidebars, dropdowns, and dialogs.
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
    const lastGestureResizeMap = new WeakMap<LenisTarget, number>();
    let styleCache = new WeakMap<HTMLElement, StyleScrollCacheEntry>();

    const mainEl = mainScrollRef?.current ?? null;
    const wrapperEl = wrapperScrollRef?.current ?? null;
    const stopNodes = new Set<HTMLElement>();
    if (mainEl) stopNodes.add(mainEl);
    if (wrapperEl) stopNodes.add(wrapperEl);

    let lastWheelTimestamp = 0;
    let rafId: number | null = null;
    let prevTickNow: number | null = null;
    let estimatedFrameMs = 1000 / 60;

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

      let frameDtMs: number;
      if (prevTickNow === null) {
        frameDtMs = estimatedFrameMs;
      } else {
        const rawDt = now - prevTickNow;
        if (rawDt >= 3 && rawDt <= 24) {
          estimatedFrameMs = estimatedFrameMs * 0.8 + rawDt * 0.2;
        }
        frameDtMs = clamp(rawDt, 2, 22);
      }
      prevTickNow = now;

      let anyAnimating = false;

      for (const [target, inst] of instances.entries()) {
        syncIfExternalScrollMoved(target, inst);
        if (inst.isScrolling === 'smooth') {
          inst.time = now - frameDtMs;
          inst.raf(now);

          if (
            inst.isScrolling === 'smooth' &&
            Math.abs(inst.targetScroll - inst.animatedScroll) <= SUBPIXEL_FINISH_GAP_PX &&
            Math.abs(inst.velocity) <= SUBPIXEL_FINISH_VEL_PX
          ) {
            target.scrollTo({ top: inst.targetScroll, behavior: 'instant' });
            inst.reset();
          }

          lastActualMap.set(target, inst.actualScroll);
          if (inst.isScrolling === 'smooth') {
            anyAnimating = true;
          }
        }
      }

      if (anyAnimating) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevTickNow = null;
      }
    };

    const ensureRaf = () => {
      if (rafId !== null) return;
      const hasAnimating = Array.from(instances.values()).some(
        (inst) => inst.isScrolling === 'smooth',
      );
      if (hasAnimating) {
        prevTickNow = null;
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

    const resolveContentNode = (target: LenisTarget): HTMLElement => {
      if (!(target instanceof HTMLElement)) return document.documentElement;
      if (target.children.length === 1 && target.firstElementChild instanceof HTMLElement) {
        return target.firstElementChild;
      }
      return target;
    };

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

        if (rawEvent.type !== 'wheel') {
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

        const now = performance.now();
        const meta = readScrollMeta(rootEl, styleCache, now, false);
        if (!meta.scrollable) {
          return false;
        }

        const lastResize = lastGestureResizeMap.get(target) ?? 0;
        if (instance.isScrolling !== 'smooth' && now - lastResize > 220) {
          instance.resize();
          lastGestureResizeMap.set(target, now);
          sweepDisconnected();
        }

        syncIfExternalScrollMoved(target, instance);

        if (instance.prefersReducedMotion) {
          if (instance.isScrolling === 'smooth') {
            instance.reset();
          }
          return false;
        }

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
          target === window ? window.innerHeight : instance.dimensions.height || window.innerHeight;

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
        content: resolveContentNode(target),
        eventsTarget: target,
        lerp: LENIS_WHEEL_BASE_LERP,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 1,
        autoResize: true,
        naiveDimensions: false,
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
      if (event.ctrlKey || event.metaKey) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (Math.abs(event.deltaY) < 0.01 || Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.15) {
        return;
      }

      const now = performance.now();
      const nested = findInnermostScrollableDescendant(event.target, stopNodes, styleCache, now);
      if (!nested || instances.has(nested.element)) return;

      mountLenis(nested.element, {
        isRoot: false,
        overscroll: !nested.contain,
      });
    };

    const onWindowResize = () => {
      styleCache = new WeakMap();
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
    window.addEventListener('resize', onWindowResize, { passive: true });
    window.addEventListener('keydown', onKeyInterrupt, { passive: true });
    window.addEventListener('pointerdown', onPointerInterrupt, { passive: true });
    window.addEventListener('click', onAnchorClick, { passive: true });

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('wheel', onWheelCapture, { capture: true });
      window.removeEventListener('resize', onWindowResize);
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
