'use client';

import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import type { Track } from '@/types/music';
import { TrackCard } from '@/components/music/TrackCard';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
import { useCatalog } from '@/context/CatalogContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';

export default function CategoriesPage() {
  const { t } = useOptionalLanguage();
  const { allPoolTracks, categories } = useCatalog();
  const player = useOptionalPlayer();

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
    <div className="flex flex-1 flex-col space-y-6">
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.categories.title}</h1>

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

        <SlidingSegmentedGroup
          activeKey={selectedCategory}
          orientation="grid"
          role="group"
          ariaLabel={t.home.filterGroupLabel}
          className="flex flex-wrap gap-2"
          pillClassName="rounded-full bg-[var(--md-sys-color-primary)] [box-shadow:var(--arc-shadow-control)]"
        >
          {categoryTabs.map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-segment-id={tab.id}
                aria-pressed={active}
                onClick={() => setSelectedCategory(tab.id)}
                className={`relative z-10 m3-state-layer min-h-10 rounded-full px-4 py-1.5 text-xs font-semibold border [box-shadow:var(--arc-shadow-control)] transition-colors ${
                  active
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                    : 'bg-[var(--arc-card)] text-[var(--arc-text-secondary)] border-[var(--arc-border-strong)] hover:bg-[var(--arc-card-hover)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-text-secondary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </SlidingSegmentedGroup>
      </section>

      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--arc-text-secondary)]">
          {t.categories.trackCount(filteredTracks.length)}
        </p>
      </div>

      {filteredTracks.length === 0 ? (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center py-8 text-center"
        >
          <p className="text-sm font-semibold">{t.categories.emptyTitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,185px),1fr))] gap-3.5 sm:gap-4">
          {filteredTracks.map((track, idx) => (
            <TrackCard
              key={track.id}
              track={track}
              priority={idx < 2}
              isActive={player?.currentTrack?.id === track.id}
              isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
              onPlay={player ? handlePlay : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
