'use client';

import { useEffect } from 'react';
import { ChevronDown, Disc3, ListMusic, Maximize2, Palette } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useTheme } from '@/context/ThemeContext';
import { YouTubeFrame } from '@/components/player/YouTubeFrame';
import { QueuePanel } from '@/components/player/QueuePanel';

interface NowPlayingWorkspaceProps {
  isSheetOpen?: boolean;
  onOpenSheet?: () => void;
  onCloseSheet?: () => void;
}

/**
 * Keeps a single compliant >=200x200px YouTubeFrame mounted across desktop sidebar,
 * non-overlapping compact in-flow preview on tablet/mobile, and expanded Now Playing sheet without remounting the iframe.
 */
export function NowPlayingWorkspace({
  isSheetOpen = false,
  onOpenSheet,
  onCloseSheet,
}: NowPlayingWorkspaceProps) {
  const { currentTrack, queue } = usePlayer();
  const { effectiveSeedColor, settings } = useTheme();

  useEffect(() => {
    if (!isSheetOpen || !onCloseSheet) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseSheet();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSheetOpen, onCloseSheet]);

  if (!currentTrack && !isSheetOpen) {
    return (
      <aside
        aria-label="Panel Sedang Diputar"
        className="hidden xl:flex xl:w-80 xl:shrink-0 xl:flex-col border-l border-[var(--arc-border-subtle)] bg-[var(--arc-sidebar)] p-5 m3-surface-transition space-y-5"
      >
        <div className="rounded-[20px] p-5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] text-center space-y-2.5">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--arc-nav-active)] text-[var(--md-sys-color-primary)]">
            <Disc3 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold">Siap Memutar Musik</p>
          <p className="text-xs leading-relaxed text-[var(--arc-text-muted)]">
            Pilih lagu di halaman Home atau tempel link YouTube di halaman Cari untuk memunculkan pemutar resmi YouTube.
          </p>
        </div>
        <QueuePanel />
      </aside>
    );
  }

  return (
    <aside
      aria-label="Sedang Diputar & Antrean"
      className={
        isSheetOpen
          ? 'fixed inset-0 z-40 flex flex-col bg-[var(--arc-shell)] p-5 pb-36 xl:static xl:z-auto xl:w-80 xl:shrink-0 xl:border-l xl:border-[var(--arc-border-subtle)] xl:bg-[var(--arc-sidebar)] xl:p-5 xl:pb-5 m3-surface-transition'
          : 'order-first xl:order-none px-4 pt-4 sm:px-6 lg:px-7 xl:p-5 xl:w-80 xl:shrink-0 xl:flex xl:flex-col xl:border-l xl:border-[var(--arc-border-subtle)] xl:bg-[var(--arc-sidebar)] m3-surface-transition'
      }
    >
      {/* Mobile Sheet Header */}
      {isSheetOpen && (
        <div className="mb-4 flex items-center justify-between xl:hidden">
          <span className="text-sm font-semibold">Sedang Diputar</span>
          {onCloseSheet && (
            <button
              type="button"
              onClick={onCloseSheet}
              aria-label="Tutup panel sedang diputar"
              className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full bg-[var(--arc-card-elevated)] border border-[var(--arc-border-subtle)]"
            >
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Compliant YouTube Player Card (in-flow on < xl so zero overlap; right rail on xl+) */}
      <div
        className={
          isSheetOpen
            ? 'mx-auto w-full max-w-[360px] xl:max-w-none'
            : 'flex flex-col min-[460px]:flex-row xl:flex-col items-start min-[460px]:items-center xl:items-stretch gap-3.5 rounded-[22px] xl:rounded-none p-3 xl:p-0 bg-[var(--arc-card)] xl:bg-transparent border border-[var(--arc-border-subtle)] xl:border-0'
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
            className={
              isSheetOpen
                ? 'w-full h-[208px] xl:h-[200px] border border-[var(--arc-border-subtle)]'
                : 'w-full h-[200px] min-[460px]:w-[200px] xl:w-full xl:h-[200px] border border-[var(--arc-border-subtle)]'
            }
          />

          {!isSheetOpen && onOpenSheet && (
            <button
              type="button"
              onClick={onOpenSheet}
              aria-label="Perluas panel sedang diputar"
              className="xl:hidden absolute top-2 right-2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Compact < xl metadata + queue shortcut right beside the in-flow 200x200 player */}
        {!isSheetOpen && currentTrack && (
          <div className="flex flex-1 min-w-0 flex-col justify-between gap-2.5 xl:hidden">
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{currentTrack.title}</p>
              <p className="mt-0.5 truncate text-xs text-[var(--arc-text-muted)]">
                {currentTrack.channelTitle}
              </p>
            </div>
            {onOpenSheet && (
              <button
                type="button"
                onClick={onOpenSheet}
                className="m3-state-layer inline-flex self-start min-h-10 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-[var(--arc-card-elevated)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)]"
              >
                <ListMusic className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                <span>Antrean ({queue.length})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Metadata + Material You Seed Badge + Queue (xl desktop rail or expanded mobile/tablet sheet) */}
      <div
        className={
          isSheetOpen
            ? 'mt-4 flex flex-1 min-h-0 flex-col space-y-4'
            : 'hidden xl:mt-4 xl:flex xl:flex-1 xl:min-h-0 xl:flex-col xl:space-y-4'
        }
      >
        {currentTrack && (
          <div className="rounded-[20px] p-3.5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] space-y-2">
            <p className="line-clamp-2 text-sm font-semibold leading-snug">{currentTrack.title}</p>
            <p className="truncate text-xs text-[var(--arc-text-muted)]">
              {currentTrack.channelTitle}
            </p>
            <div className="flex items-center gap-2 pt-1 text-[11px] text-[var(--arc-text-muted)]">
              <span
                className="inline-block h-3 w-3 rounded-full border border-white/25"
                style={{ backgroundColor: effectiveSeedColor }}
                aria-hidden="true"
              />
              <Palette className="h-3 w-3" aria-hidden="true" />
              <span>
                {settings.colorSource === 'dynamic' ? 'Tema adaptif lagu aktif' : 'Tema terkunci'}
              </span>
            </div>
          </div>
        )}

        <QueuePanel />
      </div>
    </aside>
  );
}
