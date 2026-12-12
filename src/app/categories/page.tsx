'use client';

import { useMemo, useState } from 'react';
import { LayoutGrid, Play } from 'lucide-react';
import type { Track } from '@/types/music';
import { TrackCard } from '@/components/music/TrackCard';
import { useCatalog } from '@/context/CatalogContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

export default function CategoriesPage() {
  const { t } = useOptionalLanguage();
  const { allPoolTracks, categories } = useCatalog();
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const [selectedCategory, setSelectedCategory] = useState<string>('__ALL__');

  const categoryTabs = useMemo(
    () => [
      { id: '__ALL__', label: t.categories.allTracks },
      ...categories.map((cat) => ({ id: cat, label: cat })),
    ],
    [categories, t.categories.allTracks],
  );

  const filteredTracks = useMemo(() => {
    if (selectedCategory === '__ALL__') return allPoolTracks;
    return allPoolTracks.filter((track) => track.category === selectedCategory);
  }, [allPoolTracks, selectedCategory]);

  const handlePlay = (track: Track) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
    } else {
      player.playTrack(track, filteredTracks);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[24px] p-6 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)] m3-surface-transition">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <LayoutGrid className="h-5 w-5 text-[var(--arc-accent-text)]" aria-hidden="true" />
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.categories.title}</h1>
            </div>
            <p className="text-xs sm:text-sm text-[var(--arc-text-secondary)]">{t.categories.subtitle}</p>
          </div>

          {player && filteredTracks.length > 0 && (
            <button
              type="button"
              onClick={() => player.playTrack(filteredTracks[0], filteredTracks)}
              className="m3-spring inline-flex shrink-0 whitespace-nowrap self-start sm:self-auto min-h-11 items-center gap-2 rounded-full px-5 text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t.categories.playCategory}
            </button>
          )}
        </div>

        <div
          className="mt-5 flex flex-wrap gap-2"
          role="group"
          aria-label={t.home.filterGroupLabel}
        >
          {categoryTabs.map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(tab.id)}
                className={`m3-spring m3-state-layer min-h-10 rounded-full px-4 py-1.5 text-xs font-semibold border ${
                  active
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                    : 'bg-[var(--arc-surface-secondary)] text-[var(--arc-text-secondary)] border-[var(--arc-border-subtle)] hover:bg-[var(--arc-surface-secondary-hover)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--arc-text-secondary)]">
          {t.categories.trackCount(filteredTracks.length)}
        </p>
      </div>

      {filteredTracks.length === 0 ? (
        <div
          role="status"
          className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
        >
          <p className="text-sm font-semibold">{t.categories.emptyTitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {filteredTracks.map((track, idx) => (
            <TrackCard
              key={track.id}
              track={track}
              priority={idx < 2}
              isActive={player?.currentTrack?.id === track.id}
              isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
              isLiked={library?.isLiked(track.id) ?? false}
              onPlay={player ? handlePlay : undefined}
              onAddToQueue={player ? player.addToQueue : undefined}
              onToggleLike={library ? library.toggleLike : undefined}
              onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
