'use client';

import { useState } from 'react';
import { Heart, ListPlus, Plus } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { YouTubeFrame } from '@/components/player/YouTubeFrame';
import { NextInQueueCard, QueuePanel } from '@/components/player/QueuePanel';
import { LyricsCard } from '@/components/player/LyricsCard';
import type { Track } from '@/types/music';

interface NowPlayingWorkspaceProps {
  isDesktopOpen?: boolean;
  isSheetOpen?: boolean;
  onOpenSheet?: () => void;
  onCloseSheet?: () => void;
}

interface NowPlayingActionsProps {
  track: Track;
  compact?: boolean;
  testId?: string;
}

function NowPlayingActions({ track, compact = false, testId }: NowPlayingActionsProps) {
  const { addToQueue } = usePlayer();
  const library = useOptionalLibrary();
  const { t } = useOptionalLanguage();

  const liked = library ? library.isLiked(track.id) : false;
  const sizeClass = compact ? 'h-8 w-8' : 'h-9 w-9';
  const iconClass = compact ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const baseButtonClass = `m3-spring inline-flex ${sizeClass} items-center justify-center rounded-full border-0 bg-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]`;
  const neutralButtonClass = `${baseButtonClass} text-[var(--arc-text-secondary)] hover:text-[var(--md-sys-color-on-surface)]`;
  const activeLikeClass = `${baseButtonClass} text-[var(--md-sys-color-primary)]`;

  return (
    <div data-testid={testId} className="flex items-center gap-0.5 shrink-0">
      {library && (
        <button
          type="button"
          onClick={() => library.toggleLike(track)}
          aria-label={liked ? t.track.unlike(track.title) : t.track.like(track.title)}
          title={liked ? t.track.unlike(track.title) : t.track.like(track.title)}
          aria-pressed={liked}
          className={liked ? activeLikeClass : neutralButtonClass}
        >
          <Heart className={`${iconClass} ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        onClick={() => addToQueue(track)}
        aria-label={t.track.addToQueue(track.title)}
        title={t.track.addToQueue(track.title)}
        className={neutralButtonClass}
      >
        <ListPlus className={iconClass} aria-hidden="true" />
      </button>
      {library && (
        <button
          type="button"
          onClick={() => library.openAddToPlaylistModal(track)}
          aria-label={t.track.saveToPlaylist(track.title)}
          title={t.track.saveToPlaylist(track.title)}
          className={neutralButtonClass}
        >
          <Plus className={iconClass} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Keeps a single compliant >=200x200px YouTubeFrame mounted inside the collapsible desktop right rail. */
export function NowPlayingWorkspace({
  isDesktopOpen = true,
}: NowPlayingWorkspaceProps) {
  const { currentTrack, currentTimeSec, seekTo } = usePlayer();
  const { t } = useOptionalLanguage();
  const [queueOpen, setQueueOpen] = useState(false);

  const isDesktopCollapsed = !isDesktopOpen;
  const desktopRailClasses = isDesktopOpen
    ? 'w-72 lg:w-80 px-4 py-4 border-l border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-rail-right)] opacity-100 translate-x-0'
    : 'w-0 px-0 py-4 border-l-0 [box-shadow:none] opacity-0 translate-x-6 pointer-events-none';

  const hasPlayerStage = Boolean(currentTrack);

  return (
    <aside
      id="arctune-right-panel"
      aria-label={hasPlayerStage ? t.player.nowPlayingPanelAria : t.player.panelAria}
      aria-hidden={isDesktopCollapsed ? true : undefined}
      inert={isDesktopCollapsed ? true : undefined}
      data-panel-state={isDesktopOpen ? 'expanded' : 'collapsed'}
      className={`flex shrink-0 flex-col min-h-0 overflow-hidden bg-[var(--arc-sidebar)] arc-right-rail ${desktopRailClasses}`}
    >
      {!hasPlayerStage ? (
        <div className="flex flex-1 min-h-0 w-[255px] lg:w-[279px] shrink-0 flex-col space-y-5">
          <div className="py-4 px-2 text-center space-y-1.5">
            <p className="text-sm font-semibold">{t.player.nothingPlayingTitle}</p>
            <p className="text-xs leading-relaxed text-[var(--arc-text-secondary)]">
              {t.player.nothingPlayingBody}
            </p>
          </div>
          <QueuePanel />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 w-[255px] lg:w-[279px] shrink-0 flex-col">
          <div className="relative w-full shrink-0 rounded-2xl overflow-hidden">
            <YouTubeFrame
              fullscreenButtonClassName="inline-flex"
              className="w-full h-[200px] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)]"
            />
          </div>

          <div className="mt-2 flex flex-1 min-h-0 flex-col">
            {queueOpen ? (
              <QueuePanel onClose={() => setQueueOpen(false)} />
            ) : (
              <div className="min-h-0 flex-1 flex flex-col gap-2 overflow-y-auto arc-scrollbar pr-0.5">
                {currentTrack && (
                  <div data-testid="now-playing-info" className="shrink-0 px-0.5">
                    <div className="flex min-h-[58px] items-center justify-between gap-2 min-w-0">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold leading-[20px]">
                          {currentTrack.title}
                        </p>
                        <p className="truncate text-xs text-[var(--arc-text-secondary)]">
                          {currentTrack.channelTitle}
                        </p>
                      </div>
                      <NowPlayingActions track={currentTrack} testId="now-playing-actions" />
                    </div>
                  </div>
                )}

                {currentTrack && (
                  <LyricsCard
                    track={currentTrack}
                    currentTimeSec={currentTimeSec}
                    onSeekTo={seekTo}
                  />
                )}

                <NextInQueueCard onOpenQueue={() => setQueueOpen(true)} />
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
