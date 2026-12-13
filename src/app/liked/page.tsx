'use client';

import { Heart } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';

/** Dedicated Liked Songs view linked from the heart button beside the search bar. */
export default function LikedSongsPage() {
  const { t } = useOptionalLanguage();
  const { likedTracks, isLiked, toggleLike, openAddToPlaylistModal } = useLibrary();
  const player = useOptionalPlayer();

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Heart className="h-5 w-5 text-[var(--arc-accent-text)] fill-current" aria-hidden="true" />
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.likedPage.title}</h1>
        </div>
        <span className="text-xs font-semibold text-[var(--arc-text-secondary)]">
          {t.library.songsCount(likedTracks.length)}
        </span>
      </header>

      <section
        className={
          likedTracks.length === 0
            ? 'flex flex-1 flex-col items-center justify-center py-8 text-center'
            : 'space-y-2.5'
        }
        aria-label={t.likedPage.listAria}
      >
        {likedTracks.length === 0 ? (
          <div role="status" className="max-w-sm space-y-1.5 px-4">
            <p className="text-sm font-semibold">{t.library.emptyLiked}</p>
            <p className="text-xs leading-relaxed text-[var(--arc-text-muted)]">
              {t.library.emptyLikedHint}
            </p>
          </div>
        ) : (
          likedTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isActive={player?.currentTrack?.id === track.id}
              isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
              isLiked={isLiked(track.id)}
              onPlay={player ? (item) => player.playTrack(item, likedTracks) : undefined}
              onAddToQueue={player ? player.addToQueue : undefined}
              onToggleLike={toggleLike}
              onAddToPlaylist={openAddToPlaylistModal}
            />
          ))
        )}
      </section>
    </div>
  );
}
