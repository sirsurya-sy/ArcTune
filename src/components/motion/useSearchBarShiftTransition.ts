'use client';

import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

const RIGHT_RAIL_WIDTH_PX = 320;
const HEADER_MAX_WIDTH_PX = 1400;
const DESKTOP_MEDIA_QUERY = '(min-width: 1280px)';
const SHIFT_DURATION_MS = 280;
const DEFAULT_EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

interface FlipSnapshot {
  left: number;
  width: number;
}

interface UseSearchBarShiftTransitionOptions {
  headerRowRef: RefObject<HTMLDivElement | null>;
  searchSectionRef: RefObject<HTMLDivElement | null>;
  rightControlsSpacerRef: RefObject<HTMLDivElement | null>;
  isRightPanelOpen: boolean;
}

/** Coordinates a FLIP transform + max-width WAAPI transition so the desktop search section glides smoothly in lockstep with the right panel rail. */
export function useSearchBarShiftTransition({
  headerRowRef,
  searchSectionRef,
  rightControlsSpacerRef,
  isRightPanelOpen,
}: UseSearchBarShiftTransitionOptions) {
  const pendingFirstRef = useRef<FlipSnapshot | null>(null);
  const activeAnimRef = useRef<Animation | null>(null);

  const captureBeforeToggle = useCallback(() => {
    const searchEl = searchSectionRef.current;
    if (!searchEl) return;
    const rect = searchEl.getBoundingClientRect();
    pendingFirstRef.current = { left: rect.left, width: rect.width };
  }, [searchSectionRef]);

  useLayoutEffect(() => {
    const first = pendingFirstRef.current;
    pendingFirstRef.current = null;
    if (!first) return;

    const searchEl = searchSectionRef.current;
    const rowEl = headerRowRef.current;
    if (!searchEl || !rowEl || typeof searchEl.animate !== 'function') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isDesktop =
      typeof window.matchMedia !== 'function' ||
      window.matchMedia(DESKTOP_MEDIA_QUERY).matches;

    if (prefersReducedMotion || !isDesktop) {
      activeAnimRef.current?.cancel();
      activeAnimRef.current = null;
      return;
    }

    // Cancel any in-flight WAAPI override before measuring the resting target layout.
    if (activeAnimRef.current) {
      activeAnimRef.current.cancel();
      activeAnimRef.current = null;
    }

    const last = searchEl.getBoundingClientRect();
    const dx = first.left - last.left;

    // Predict final post-transition width when opening while the right rail is still expanding.
    let targetWidth = last.width;
    if (isRightPanelOpen) {
      const mainEl = rowEl.closest('main');
      const shellFlexRow = mainEl?.parentElement;
      const contentContainer = rowEl.parentElement;
      const horizontalInset = contentContainer
        ? Math.max(0, contentContainer.clientWidth - rowEl.clientWidth)
        : 56;
      const expandedMainWidth = shellFlexRow
        ? Math.max(0, shellFlexRow.clientWidth - RIGHT_RAIL_WIDTH_PX)
        : mainEl?.clientWidth ?? rowEl.clientWidth;
      const finalRowWidth = Math.max(
        0,
        Math.min(HEADER_MAX_WIDTH_PX, expandedMainWidth) - horizontalInset,
      );
      const controlsInner = rightControlsSpacerRef.current?.firstElementChild as HTMLElement | null;
      const rightReserved = controlsInner ? controlsInner.getBoundingClientRect().width : 156;
      const rootFontPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const openRemCap = 35.5 * rootFontPx;
      targetWidth = Math.min(openRemCap, Math.max(0, finalRowWidth - rightReserved));
    }

    const hasHorizontalShift = Math.abs(dx) >= 0.5;
    const hasWidthShift = Math.abs(first.width - targetWidth) >= 0.5;
    if (!hasHorizontalShift && !hasWidthShift) return;

    const easeOut =
      getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() ||
      DEFAULT_EASE_OUT;

    const fromKeyframe: Keyframe = {
      transform: `translate3d(${dx}px, 0, 0)`,
    };
    const toKeyframe: Keyframe = {
      transform: 'translate3d(0, 0, 0)',
    };

    // Interpolate maxWidth only when a lateral glide also runs so Flexbox stays collision-free at intermediate widths.
    if (hasWidthShift && (isRightPanelOpen || hasHorizontalShift)) {
      fromKeyframe.maxWidth = `${first.width}px`;
      toKeyframe.maxWidth = `${targetWidth}px`;
    }

    const animation = searchEl.animate([fromKeyframe, toKeyframe], {
      duration: SHIFT_DURATION_MS,
      easing: easeOut,
      fill: 'none',
    });

    activeAnimRef.current = animation;
    const cleanup = () => {
      if (activeAnimRef.current === animation) {
        activeAnimRef.current = null;
      }
    };
    animation.addEventListener('finish', cleanup, { once: true });
    animation.addEventListener('cancel', cleanup, { once: true });
  }, [headerRowRef, isRightPanelOpen, rightControlsSpacerRef, searchSectionRef]);

  return { captureBeforeToggle };
}
