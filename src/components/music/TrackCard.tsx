'use client';

import { Heart, ListPlus, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '@/types/music';
import { formatDuration } from '@/lib/youtube/parsers';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface TrackCardProps {
  track: Track;
  isActive?: boolean;
  isPlaying?: boolean;
  isLiked?: boolean;
  priority?: boolean;
  onPlay?: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onToggleLike?: (track: Track) => void;
  onAddToPlaylist?: (track: Track) => void;
}

/** Minimalist charcoal music card inspired by modern cover-first layouts while preserving Material You accent states. */
export function TrackCard({
  track,
  isActive = false,
  isPlaying = false,
  isLiked = false,
  priority = false,
  onPlay,
  onAddToQueue,
  onToggleLike,
  onAddToPlaylist,
}: TrackCardProps) {
  const { t } = useOptionalLanguage();
  const durationLabel = track.durationSec > 0 ? formatDuration(track.durationSec) : null;

  return (
    <article
      className={`arc-card-hover [contain:layout_style] group flex flex-col rounded-[22px] p-2.5 border transition-[background-color,border-color,color] duration-200 ${
        isActive
          ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--arc-accent-border)]'
          : 'bg-[var(--arc-card)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]'
      }`}
    >
      <div className="relative overflow-hidden rounded-[16px] bg-[var(--md-sys-color-surface-container-lowest)] aspect-square">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.thumbnailUrl}
          alt={track.title}
          width={480}
          height={270}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className="arc-card-img h-full w-full object-cover scale-[1.36]"
        />

        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
          aria-hidden="true"
        />

        {durationLabel && (
          <span className="absolute bottom-2 left-2 rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold bg-black/75 text-white">
            {durationLabel}
          </span>
        )}

        {onPlay && (
          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={isActive && isPlaying ? t.track.pause(track.title) : t.track.play(track.title)}
            className={`m3-spring absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center shadow-sm active:scale-[0.97] ${
              isActive && isPlaying ? 'rounded-2xl' : 'rounded-[22px]'
            }`}
            style={{
              backgroundColor: 'var(--md-sys-color-primary)',
              color: 'var(--md-sys-color-on-primary)',
            }}
          >
            {isActive && isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="mt-2.5 flex-1 min-w-0 px-1">
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug">{track.title}</h3>
        <p
          className={`mt-0.5 truncate text-xs ${
            isActive ? 'opacity-90' : 'text-[var(--arc-text-secondary)]'
          }`}
        >
          {track.channelTitle}
        </p>
      </div>

      {(onAddToQueue || onToggleLike || onAddToPlaylist) && (
        <div
          className={`mt-2.5 flex items-center justify-end gap-0.5 pt-1.5 border-t ${
            isActive
              ? 'border-[var(--md-sys-color-on-primary-container)]/15'
              : 'border-[var(--arc-border-subtle)]'
          }`}
        >
          {onToggleLike && (
            <button
              type="button"
              onClick={() => onToggleLike(track)}
              aria-label={isLiked ? t.track.unlike(track.title) : t.track.like(track.title)}
              aria-pressed={isLiked}
              className={`m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-[0.96] ${
                isActive
                  ? 'text-[var(--md-sys-color-on-primary-container)]'
                  : isLiked
                    ? 'text-[var(--arc-accent-text)]'
                    : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
          )}
          {onAddToQueue && (
            <button
              type="button"
              onClick={() => onAddToQueue(track)}
              aria-label={t.track.addToQueue(track.title)}
              className={`m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-[0.96] ${
                isActive
                  ? 'text-[var(--md-sys-color-on-primary-container)]'
                  : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <ListPlus className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {onAddToPlaylist && (
            <button
              type="button"
              onClick={() => onAddToPlaylist(track)}
              aria-label={t.track.saveToPlaylist(track.title)}
              className={`m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-[0.96] ${
                isActive
                  ? 'text-[var(--md-sys-color-on-primary-container)]'
                  : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </article>
  );
}
