'use client';

import { Heart, ListPlus, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '@/types/music';
import { formatDuration } from '@/lib/youtube/parsers';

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

/** Playful Material You expressive music card with clear focus, hover, and active track states. */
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
  const durationLabel = track.durationSec > 0 ? formatDuration(track.durationSec) : null;

  return (
    <article
      className={`m3-spring group flex flex-col rounded-[24px] p-3 border transition-all ${
        isActive
          ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]'
          : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:-translate-y-0.5'
      }`}
    >
      <div className="relative overflow-hidden rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] aspect-video">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.thumbnailUrl}
          alt={track.title}
          width={480}
          height={270}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
            aria-label={isActive && isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
            className={`m3-spring absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center shadow-lg active:scale-95 ${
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

      <div className="mt-3 flex-1 min-w-0">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug">{track.title}</h3>
        <p
          className={`mt-1 truncate text-xs ${
            isActive ? 'opacity-90' : 'text-[var(--md-sys-color-on-surface-variant)]'
          }`}
        >
          {track.channelTitle}
        </p>
      </div>

      {(onAddToQueue || onToggleLike || onAddToPlaylist) && (
        <div className="mt-3 flex items-center justify-end gap-1.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)]/60">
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
        </div>
      )}
    </article>
  );
}
