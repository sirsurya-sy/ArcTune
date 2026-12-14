'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Track } from '@/types/music';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface TrackSpotlightProps {
  tracks: readonly Track[];
  activeTrackId?: string;
  isPlaying?: boolean;
  onPlay?: (track: Track) => void;
}

function circularDelta(idx: number, center: number, length: number): number {
  let delta = idx - center;
  if (delta > length / 2) delta -= length;
  if (delta < -length / 2) delta += length;
  return delta;
}

/** Opaque stacked artwork carousel supporting click navigation and smooth horizontal pointer swipe. */
export function TrackSpotlight({
  tracks,
  activeTrackId,
  isPlaying = false,
  onPlay,
}: TrackSpotlightProps) {
  const { t } = useOptionalLanguage();
  const featured = tracks.slice(0, 5);
  const len = featured.length;

  const [navState, setNavState] = useState<{ index: number; prevIndex: number }>({
    index: 0,
    prevIndex: 0,
  });
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);

  if (len === 0) return null;

  const safeIndex = ((navState.index % len) + len) % len;
  const safePrevIndex = ((navState.prevIndex % len) + len) % len;

  const goTo = (nextRaw: number) => {
    const target = ((nextRaw % len) + len) % len;
    if (target === safeIndex) return;
    setNavState({ index: target, prevIndex: safeIndex });
  };

  const stepPrev = () => goTo(safeIndex - 1);
  const stepNext = () => goTo(safeIndex + 1);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (len <= 1) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button[data-spotlight-control="true"]')) return;
    dragStartXRef.current = event.clientX;
    dragMovedRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const diff = event.clientX - dragStartXRef.current;
    if (Math.abs(diff) > 8) {
      dragMovedRef.current = true;
    }

    const swipeThreshold = 42;
    if (Math.abs(diff) >= swipeThreshold) {
      dragStartXRef.current = null;
      setIsDragging(false);
      setDragX(0);
      if (diff < 0) {
        stepNext();
      } else {
        stepPrev();
      }
      return;
    }

    const dampedFeedback = Math.sign(diff) * Math.min(18, Math.abs(diff) * 0.42);
    setDragX(dampedFeedback);
  };

  const finishDrag = () => {
    const hadActiveDrag = dragStartXRef.current !== null || dragMovedRef.current;
    if (!hadActiveDrag) return;
    dragStartXRef.current = null;
    setIsDragging(false);
    setDragX(0);

    window.setTimeout(() => {
      dragMovedRef.current = false;
    }, 60);
  };

  return (
    <div
      className="arc-spotlight-container group/spotlight relative w-full py-3 overflow-x-clip overflow-y-visible select-none touch-pan-y"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onPointerLeave={() => {
        if (dragStartXRef.current !== null) finishDrag();
      }}
    >
      <div
        className="arc-spotlight-stage isolate relative flex items-center justify-center w-full overflow-x-clip overflow-y-visible"
        style={{ height: 'calc(var(--spot-active-h) + 20px)' }}
      >
        {featured.map((track, idx) => {
          const delta = circularDelta(idx, safeIndex, len);
          const prevDelta = circularDelta(idx, safePrevIndex, len);
          const absDelta = Math.abs(delta);
          const isCenter = delta === 0;
          const isNear = absDelta === 1;
          const isFar = absDelta === 2;
          const isVisibleSlot = isCenter || isNear || isFar;

          if (!isVisibleSlot) return null;

          const isWrappingRear = len >= 3 && Math.abs(delta - prevDelta) > Math.floor(len / 2);
          const cardActive = activeTrackId === track.id;
          const cardPlaying = Boolean(cardActive && isPlaying);

          // Active center card uses wider ~1.4:1 landscape bounds; flanking cards stay compact (~0.71x width) and morph smoothly on slide change.
          const cardWidth = isCenter
            ? 'var(--spot-active-w)'
            : isNear
              ? 'var(--spot-near-w)'
              : 'var(--spot-far-w)';
          const cardHeight = isCenter
            ? 'var(--spot-active-h)'
            : isNear
              ? 'var(--spot-near-h)'
              : 'var(--spot-far-h)';
          const baseOffsetCss = isCenter
            ? '0px'
            : isNear
              ? `calc(${delta} * var(--spot-x-near))`
              : `calc(${delta > 0 ? 1 : -1} * var(--spot-x-far))`;
          const dragFactor = isCenter ? 1 : isNear ? 0.5 : 0;
          const dragPx = dragX * dragFactor;
          const translateXCss =
            dragPx === 0 ? baseOffsetCss : `calc(${baseOffsetCss} + ${dragPx}px)`;
          const zIndex = isCenter ? 30 : isNear ? 20 : 10;

          const visibilityClasses = isCenter
            ? 'flex'
            : isNear
              ? 'arc-spot-near'
              : 'arc-spot-far';

          const radiusClass = isCenter
            ? 'rounded-[26px]'
            : isNear
              ? 'rounded-[22px]'
              : 'rounded-[20px]';

          return (
            <div
              key={track.id}
              data-spotlight-active={isCenter ? 'true' : 'false'}
              data-dragging={isNear && isDragging && dragX !== 0 ? 'true' : undefined}
              style={{
                width: cardWidth,
                height: cardHeight,
                transform: `translate3d(${translateXCss}, 0, 0)`,
                zIndex,
                opacity: 1,
                transition:
                  isDragging || isWrappingRear
                    ? 'none'
                    : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), width 480ms cubic-bezier(0.22, 1, 0.36, 1), height 480ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 480ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms ease',
              }}
              className={`arc-spotlight-card group ${visibilityClasses} absolute overflow-hidden ${radiusClass} border ${
                isCenter
                  ? 'glisse-sheen border-[var(--arc-border-strong)] [box-shadow:var(--arc-shadow-spotlight)] cursor-grab active:cursor-grabbing'
                  : 'border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-spotlight-side)] cursor-pointer hover:border-[var(--arc-border-strong)]'
              } bg-[var(--arc-media-backdrop)]`}
              onClick={() => {
                if (dragMovedRef.current || isCenter) return;
                goTo(idx);
              }}
              role={isCenter ? undefined : 'button'}
              tabIndex={isCenter ? undefined : 0}
              aria-label={isCenter ? undefined : t.spotlight.viewTrack(track.title)}
              onKeyDown={
                isCenter
                  ? undefined
                  : (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        goTo(idx);
                      }
                    }
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={track.thumbnailUrl}
                alt={isCenter ? track.title : ''}
                width={480}
                height={270}
                draggable={false}
                loading={isCenter ? 'eager' : 'lazy'}
                fetchPriority={isCenter ? 'high' : 'auto'}
                className="h-full w-full object-cover scale-[1.36] pointer-events-none"
              />

              {/* Opaque dimming scrim on side cards instead of container opacity prevents background bleed */}
              {isCenter ? (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/15"
                  aria-hidden="true"
                />
              ) : (
                <div
                  className={`pointer-events-none absolute inset-0 transition-colors duration-200 ${
                    isNear ? 'bg-black/32 group-hover:bg-black/18' : 'bg-black/48 group-hover:bg-black/32'
                  }`}
                  aria-hidden="true"
                />
              )}

              {isCenter && (
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm sm:text-base font-bold leading-snug text-white">
                      {track.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-white/85">{track.channelTitle}</p>
                  </div>

                  {onPlay && (
                    <button
                      type="button"
                      data-spotlight-control="true"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (dragMovedRef.current) return;
                        onPlay(track);
                      }}
                      aria-label={
                        cardPlaying
                          ? t.spotlight.pauseTrack(track.title)
                          : t.spotlight.playTrack(track.title)
                      }
                      aria-pressed={cardPlaying}
                      data-playing={cardPlaying ? 'true' : 'false'}
                      className="m3-play-morph flex h-12 w-12 shrink-0 items-center justify-center active:scale-[0.97]"
                      style={{
                        backgroundColor: 'var(--md-sys-color-primary)',
                        color: 'var(--md-sys-color-on-primary)',
                      }}
                    >
                      {cardPlaying ? (
                        <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {len > 1 && (
          <>
            <button
              type="button"
              data-spotlight-control="true"
              onClick={stepPrev}
              aria-label={t.spotlight.previous}
              className="m3-state-layer glisse-glass-elevated glisse-sheen absolute top-1/2 left-1 sm:left-2.5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] opacity-0 transition-opacity duration-200 group-hover/spotlight:opacity-100 focus-visible:opacity-100 [transform:translateY(-50%)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-spotlight-control="true"
              onClick={stepNext}
              aria-label={t.spotlight.next}
              className="m3-state-layer glisse-glass-elevated glisse-sheen absolute top-1/2 right-1 sm:right-2.5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--arc-border-strong)] text-[var(--md-sys-color-on-surface)] opacity-0 transition-opacity duration-200 group-hover/spotlight:opacity-100 focus-visible:opacity-100 [transform:translateY(-50%)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
