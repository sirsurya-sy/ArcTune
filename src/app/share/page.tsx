'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BookmarkPlus, Check, Play } from 'lucide-react';
import { decodeSharedPlaylist } from '@/lib/share/playlistCodec';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { AppShell } from '@/components/layout/AppShell';
import { TrackRow } from '@/components/music/TrackRow';

function SharedPlaylistContent() {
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
        className="rounded-[28px] p-8 text-center bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] space-y-4"
      >
        <h1 className="text-xl font-bold">Tautan Playlist Tidak Valid</h1>
        <p className="text-sm opacity-90">{decoded.message}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]"
        >
          Kembali ke Home
        </Link>
      </div>
    );
  }

  const handleSaveToLibrary = () => {
    const created = createPlaylist(decoded.name, undefined, decoded.tracks);
    setSavedPlaylistId(created.id);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition">
        <span className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]">
          Playlist Dibagikan
        </span>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">{decoded.name}</h1>
        <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
          {decoded.tracks.length} lagu siap diputar atau disimpan ke Library lokalmu.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {player && (
            <button
              type="button"
              onClick={() => player.playTrack(decoded.tracks[0], decoded.tracks)}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Putar Semua
            </button>
          )}

          {!savedPlaylistId ? (
            <button
              type="button"
              onClick={handleSaveToLibrary}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Simpan ke Library Saya
            </button>
          ) : (
            <Link
              href={`/playlist/${encodeURIComponent(savedPlaylistId)}`}
              className="m3-spring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Tersimpan, Buka Playlist
            </Link>
          )}
        </div>
      </section>

      <section aria-label="Daftar lagu dibagikan" className="space-y-2.5">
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
    <AppShell>
      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="rounded-[28px] p-8 text-center bg-[var(--md-sys-color-surface-container)]"
          >
            Memuat playlist yang dibagikan...
          </div>
        }
      >
        <SharedPlaylistContent />
      </Suspense>
    </AppShell>
  );
}
