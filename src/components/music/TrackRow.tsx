'use client';

import { Heart, ListPlus, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '@/types/music';
import { formatDuration } from '@/lib/youtube/parsers';
import { useOptionalLanguage } from '@/context/LanguageContext';

interface TrackRowProps {
  track: Track;
  index?: number;
  isActive?: boolean;
  isPlaying?: boolean;
  isLiked?: boolean;
  onPlay?: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onToggleLike?: (track: Track) => void;
  onAddToPlaylist?: (track: Track) => void;
}

/** Compact track list row styled in the charcoal Material You surface hierarchy for Search, Playlists, and Library. */
export function TrackRow({
  track,
  index,
  isActive = false,
  isPlaying = false,
  isLiked = false,
  onPlay,
  onAddToQueue,
  onToggleLike,
  onAddToPlaylist,
}: TrackRowProps) {
  const { t } = useOptionalLanguage();
  return (
    <div
      className={`m3-spring glisse-sheen flex items-center gap-3 rounded-[18px] p-2.5 border [box-shadow:var(--arc-shadow-card)] transition-colors ${
        isActive
          ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--arc-accent-border)]'
          : 'bg-[var(--arc-card)] text-[var(--md-sys-color-on-surface)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]'
      }`}
    >
      {typeof index === 'number' && (
        <span className="hidden sm:inline-block w-6 text-center font-mono text-xs text-[var(--arc-text-muted)]">
          {index + 1}
        </span>
      )}

      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--arc-border-subtle)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.thumbnailUrl}
          alt={track.title}
          width={160}
          height={90}
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover scale-[1.34]"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{track.title}</p>
        <p
          className={`truncate text-xs ${
            isActive ? 'opacity-90' : 'text-[var(--arc-text-secondary)]'
          }`}
        >
          {track.channelTitle}
        </p>
      </div>

      <span
        className={`hidden sm:inline-block font-mono text-xs tabular-nums shrink-0 px-2 ${
          isActive ? 'opacity-90' : 'text-[var(--arc-text-muted)]'
        }`}
      >
        {formatDuration(track.durationSec)}
      </span>

      <div className="flex items-center gap-1 shrink-0">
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

        {onPlay && (
          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={isActive && isPlaying ? t.track.pause(track.title) : t.track.play(track.title)}
            className={`m3-spring flex h-11 w-11 items-center justify-center active:scale-[0.97] ${
              isActive && isPlaying ? 'rounded-2xl' : 'rounded-[22px]'
            }`}
            style={{
              backgroundColor: 'var(--md-sys-color-primary)',
              color: 'var(--md-sys-color-on-primary)',
            }}
          >
            {isActive && isPlaying ? (
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
