'use client';

import { useEffect, useRef, type RefObject } from 'react';

interface LinearScrollBarProps {
  containers: readonly RefObject<HTMLElement | null>[];
}

/** GPU-composited linear top progress bar tracking whichever scroll container is active. */
export function LinearScrollBar({ containers }: LinearScrollBarProps) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const syncBar = (source?: HTMLElement | null) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const bar = barRef.current;
        if (!bar) return;

        let target = source;
        if (!target || target.scrollHeight <= target.clientHeight + 1) {
          target =
            containers
              .map((ref) => ref.current)
              .find((el) => el && el.scrollHeight > el.clientHeight + 1) ?? null;
        }

        if (!target || target.scrollHeight <= target.clientHeight + 1) {
          bar.style.transform = 'scaleX(0)';
          return;
        }

        const maxScroll = target.scrollHeight - target.clientHeight;
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, target.scrollTop / maxScroll)) : 0;
        bar.style.transform = `scaleX(${progress})`;
      });
    };

    const listeners: Array<{ el: HTMLElement; handler: () => void }> = [];
    for (const ref of containers) {
      const el = ref.current;
      if (!el) continue;
      const handler = () => syncBar(el);
      el.addEventListener('scroll', handler, { passive: true });
      listeners.push({ el, handler });
    }

    const onResize = () => syncBar();
    window.addEventListener('resize', onResize, { passive: true });
    syncBar();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      for (const { el, handler } of listeners) {
        el.removeEventListener('scroll', handler);
      }
    };
  }, [containers]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none sticky top-0 z-30 h-[2px] w-full -mb-[2px] overflow-hidden bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-[var(--md-sys-color-primary)] will-change-transform"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  );
}
