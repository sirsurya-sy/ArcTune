'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Heart, ListMusic, ListPlus, Maximize2, Plus } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useIsDesktopViewport } from '@/lib/layout/rightPanelStorage';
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

/** Keeps a single compliant >=200x200px YouTubeFrame mounted across collapsible desktop rail, mobile preview, and overlay drawer. */
export function NowPlayingWorkspace({
  isDesktopOpen = true,
  isSheetOpen = false,
  onOpenSheet,
  onCloseSheet,
}: NowPlayingWorkspaceProps) {
  const { currentTrack, queue, currentTimeSec, seekTo } = usePlayer();
  const { t } = useOptionalLanguage();
  const isDesktopViewport = useIsDesktopViewport();
  const [queueOpen, setQueueOpen] = useState(false);

  useEffect(() => {
    if (!isSheetOpen || !onCloseSheet) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseSheet();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSheetOpen, onCloseSheet]);

  const isDesktopCollapsed = isDesktopViewport && !isDesktopOpen && !isSheetOpen;
  const desktopRailClasses = isDesktopOpen
    ? 'xl:w-80 xl:px-4 xl:py-4 xl:border-l xl:border-[var(--arc-border-subtle)] xl:[box-shadow:var(--arc-shadow-rail-right)] xl:opacity-100 xl:translate-x-0'
    : 'xl:w-0 xl:px-0 xl:py-4 xl:border-l-0 xl:[box-shadow:none] xl:opacity-0 xl:translate-x-6 xl:pointer-events-none';

  const hasPlayerStage = Boolean(currentTrack || isSheetOpen);

  return (
    <>
      {isSheetOpen && onCloseSheet && (
        <div
          className="hidden md:block xl:hidden fixed inset-0 z-[35] bg-black/45 backdrop-blur-[1px]"
          aria-hidden="true"
          onClick={onCloseSheet}
        />
      )}

      <aside
        id="arctune-right-panel"
        aria-label={hasPlayerStage ? t.player.nowPlayingPanelAria : t.player.panelAria}
        aria-hidden={isDesktopCollapsed ? true : undefined}
        inert={isDesktopCollapsed ? true : undefined}
        data-panel-state={isDesktopOpen ? 'expanded' : 'collapsed'}
        className={
          !hasPlayerStage
            ? `hidden xl:flex xl:shrink-0 xl:flex-col xl:min-h-0 xl:overflow-hidden xl:bg-[var(--arc-sidebar)] arc-right-rail ${desktopRailClasses}`
            : isSheetOpen
              ? `arc-drawer-enter fixed inset-0 z-40 flex flex-col bg-[var(--arc-shell)] p-5 pb-36 md:inset-y-0 md:left-auto md:right-0 md:w-80 md:bg-[var(--arc-sidebar)] md:border-l md:border-[var(--arc-border-subtle)] md:[box-shadow:var(--arc-shadow-elevated)] lg:pb-5 xl:static xl:z-auto xl:shrink-0 xl:min-h-0 xl:overflow-hidden xl:[box-shadow:none] xl:bg-[var(--arc-sidebar)] arc-right-rail ${desktopRailClasses}`
              : `order-first xl:order-none px-4 pt-4 sm:px-6 lg:px-7 xl:static xl:shrink-0 xl:flex xl:flex-col xl:min-h-0 xl:overflow-hidden xl:bg-[var(--arc-sidebar)] arc-right-rail ${desktopRailClasses}`
        }
      >
        {!hasPlayerStage ? (
          <div className="flex flex-1 min-h-0 w-full flex-col space-y-5 xl:w-[279px] xl:shrink-0">
            <div className="py-4 px-2 text-center space-y-1.5">
              <p className="text-sm font-semibold">{t.player.nothingPlayingTitle}</p>
              <p className="text-xs leading-relaxed text-[var(--arc-text-secondary)]">
                {t.player.nothingPlayingBody}
              </p>
            </div>
            <QueuePanel />
          </div>
        ) : (
          <div className="flex flex-1 min-h-0 w-full flex-col xl:w-[279px] xl:shrink-0">
            {isSheetOpen && (
              <div className="mb-4 flex items-center justify-between xl:hidden">
                <span className="text-sm font-semibold">{t.player.nowPlayingTitle}</span>
                {onCloseSheet && (
                  <button
                    type="button"
                    onClick={onCloseSheet}
                    aria-label={t.player.closeNowPlaying}
                    className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)]"
                  >
                    <ChevronDown className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div
              className={
                isSheetOpen
                  ? 'mx-auto w-full max-w-[360px] xl:max-w-none'
                  : 'flex flex-col min-[460px]:flex-row xl:flex-col items-start min-[460px]:items-center xl:items-stretch gap-3.5 rounded-[22px] xl:rounded-none p-3 xl:p-0 bg-[var(--arc-card)] xl:bg-transparent border border-[var(--arc-border-subtle)] xl:border-0 [box-shadow:var(--arc-shadow-card)] xl:[box-shadow:none]'
              }
            >
              <div
                className={
                  isSheetOpen
                    ? 'relative w-full'
                    : 'relative w-full min-[460px]:w-[200px] xl:w-full shrink-0 rounded-2xl overflow-hidden'
                }
              >
                <YouTubeFrame
                  fullscreenButtonClassName={
                    !isSheetOpen && onOpenSheet ? 'hidden xl:inline-flex' : 'inline-flex'
                  }
                  className={
                    isSheetOpen
                      ? 'w-full h-[208px] xl:h-[200px] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)]'
                      : 'w-full h-[200px] min-[460px]:w-[200px] xl:w-full xl:h-[200px] border border-[var(--arc-border-subtle)] [box-shadow:var(--arc-shadow-card)]'
                  }
                />

                {!isSheetOpen && onOpenSheet && (
                  <button
                    type="button"
                    onClick={onOpenSheet}
                    aria-label={t.player.expandNowPlaying}
                    className="xl:hidden absolute top-2 right-2 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                  >
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {!isSheetOpen && currentTrack && (
                <div className="flex flex-1 min-w-0 flex-col justify-between gap-2 xl:hidden">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">
                      {currentTrack.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--arc-text-secondary)]">
                      {currentTrack.channelTitle}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <NowPlayingActions track={currentTrack} compact />
                    {onOpenSheet && (
                      <button
                        type="button"
                        onClick={onOpenSheet}
                        className="m3-state-layer inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
                      >
                        <ListMusic
                          className="h-3.5 w-3.5 text-[var(--arc-accent-text)]"
                          aria-hidden="true"
                        />
                        <span>{t.queue.mobileButton(queue.length)}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div
              className={
                isSheetOpen
                  ? 'mt-2 flex flex-1 min-h-0 flex-col'
                  : 'hidden xl:mt-2 xl:flex xl:flex-1 xl:min-h-0 xl:flex-col'
              }
            >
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
    </>
  );
}
