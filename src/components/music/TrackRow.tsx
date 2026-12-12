'use client';

import { Heart, ListPlus, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '@/types/music';
import { formatDuration } from '@/lib/youtube/parsers';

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

/** Compact Material You track list row for Search results, Playlists, and Queue views. */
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
  return (
    <div
      className={`m3-spring flex items-center gap-3 rounded-[20px] p-2.5 border transition-colors ${
        isActive
          ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]'
          : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
      }`}
    >
      {typeof index === 'number' && (
        <span className="hidden sm:inline-block w-6 text-center font-mono text-xs opacity-70">
          {index + 1}
        </span>
      )}

      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--md-sys-color-surface-container-lowest)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.thumbnailUrl}
          alt={track.title}
          width={160}
          height={90}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{track.title}</p>
        <p
          className={`truncate text-xs ${
            isActive ? 'opacity-90' : 'text-[var(--md-sys-color-on-surface-variant)]'
          }`}
        >
          {track.channelTitle}
        </p>
      </div>

      <span className="hidden sm:inline-block font-mono text-xs opacity-80 shrink-0 px-2">
        {formatDuration(track.durationSec)}
      </span>

      <div className="flex items-center gap-1 shrink-0">
        {onToggleLike && (
          <button
            type="button"
            onClick={() => onToggleLike(track)}
            aria-label={isLiked ? `Hapus suka ${track.title}` : `Sukai ${track.title}`}
            aria-pressed={isLiked}
            className="m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-90"
          >
            <Heart
              className={`h-4 w-4 ${isLiked ? 'fill-current text-[var(--md-sys-color-primary)]' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}

        {onAddToQueue && (
          <button
            type="button"
            onClick={() => onAddToQueue(track)}
            aria-label={`Tambah ${track.title} ke antrean`}
            className="m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-90"
          >
            <ListPlus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {onAddToPlaylist && (
          <button
            type="button"
            onClick={() => onAddToPlaylist(track)}
            aria-label={`Simpan ${track.title} ke playlist`}
            className="m3-spring m3-state-layer flex h-11 w-11 items-center justify-center rounded-full active:scale-90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {onPlay && (
          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={isActive && isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
            className={`m3-spring flex h-11 w-11 items-center justify-center active:scale-95 ${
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
