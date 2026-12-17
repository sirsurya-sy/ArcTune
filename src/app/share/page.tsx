'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BookmarkPlus, Check, Play } from 'lucide-react';
import { decodeSharedPlaylist } from '@/lib/share/playlistCodec';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { TrackRow } from '@/components/music/TrackRow';
import { PlaylistCover } from '@/components/music/PlaylistCover';

function SharedPlaylistContent() {
  const { t } = useOptionalLanguage();
  const searchParams = useSearchParams();
  const payload = searchParams.get('p') ?? '';
  const decoded = useMemo(() => decodeSharedPlaylist(payload), [payload]);

  const { createPlaylist, isLiked, toggleLike } = useLibrary();
  const player = useOptionalPlayer();
  const [savedPlaylistId, setSavedPlaylistId] = useState<string | null>(null);

  if (!decoded.ok) {
    return (
      <div
        role="alert"
        className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] space-y-4"
      >
        <h1 className="text-xl font-bold">{t.sharePage.invalidTitle}</h1>
        <p className="text-sm opacity-90">{decoded.message}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]"
        >
          {t.sharePage.backHome}
        </Link>
      </div>
    );
  }

  const handleSaveToLibrary = () => {
    const created = createPlaylist(decoded.name, undefined, decoded.tracks, decoded.coverUrl);
    setSavedPlaylistId(created.id);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[24px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] m3-surface-transition">
        <div className="flex items-center gap-4 min-w-0">
          <PlaylistCover
            coverUrl={decoded.coverUrl}
            name={decoded.name}
            size="md"
            className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-[18px] border border-[var(--arc-border-subtle)]"
          />
          <div className="min-w-0">
            <h1 className="truncate text-2xl sm:text-3xl font-bold tracking-tight">{decoded.name}</h1>
            <p className="mt-1.5 text-xs text-[var(--arc-text-secondary)]">
              {t.sharePage.subtitle(decoded.tracks.length)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {player && (
            <button
              type="button"
              onClick={() => player.playTrack(decoded.tracks[0], decoded.tracks)}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t.sharePage.playPlaylist}
            </button>
          )}

          {!savedPlaylistId ? (
            <button
              type="button"
              onClick={handleSaveToLibrary}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] active:scale-[0.98]"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              {t.sharePage.saveToLibrary}
            </button>
          ) : (
            <Link
              href={`/playlist?id=${encodeURIComponent(savedPlaylistId)}`}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border border-[var(--arc-accent-border)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {t.sharePage.savedOpenPlaylist}
            </Link>
          )}
        </div>
      </section>

      <section aria-label={t.sharePage.trackListAria} className="space-y-2">
        {decoded.tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            isActive={player?.currentTrack?.id === track.id}
            isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
            isLiked={isLiked(track.id)}
            onPlay={player ? (item) => player.playTrack(item, decoded.tracks) : undefined}
            onAddToQueue={player ? player.addToQueue : undefined}
            onToggleLike={toggleLike}
          />
        ))}
      </section>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="rounded-[24px] p-8 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] animate-pulse h-48"
        />
      }
    >
      <SharedPlaylistContent />
    </Suspense>
  );
}
