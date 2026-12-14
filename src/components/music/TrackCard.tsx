'use client';

import type { Track } from '@/types/music';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { CoverMediaCard } from '@/components/music/CoverMediaCard';

interface TrackCardProps {
  track: Track;
  isActive?: boolean;
  isPlaying?: boolean;
  priority?: boolean;
  onPlay?: (track: Track) => void;
}

/** Minimalist cover-adapted track card matching the artwork's palette without overlay clutter. */
export function TrackCard({
  track,
  isActive = false,
  isPlaying = false,
  priority = false,
  onPlay,
}: TrackCardProps) {
  const { t } = useOptionalLanguage();

  return (
    <CoverMediaCard
      title={track.title}
      subtitle={track.channelTitle}
      imageUrl={track.thumbnailUrl}
      imageAlt={track.title}
      seedTrackId={track.id}
      isActive={isActive}
      priority={priority}
      ariaLabel={isActive && isPlaying ? t.track.pause(track.title) : t.track.play(track.title)}
      ariaPressed={isActive ? true : undefined}
      onClick={onPlay ? () => onPlay(track) : undefined}
    />
  );
}
