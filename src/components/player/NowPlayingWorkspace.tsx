'use client';

import { useEffect } from 'react';
import { ChevronDown, Maximize2, Palette } from 'lucide-react';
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
 * mobile PIP preview, and expanded Now Playing sheet without remounting the iframe.
 */
export function NowPlayingWorkspace({
  isSheetOpen = false,
  onOpenSheet,
  onCloseSheet,
}: NowPlayingWorkspaceProps) {
  const { currentTrack } = usePlayer();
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
        className="hidden xl:flex xl:w-80 xl:shrink-0 xl:flex-col border-l border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 pb-28 m3-surface-transition space-y-4"
      >
        <div className="rounded-[24px] p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-center space-y-2">
          <p className="text-sm font-bold">Siap Memutar Musik</p>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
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
          ? 'fixed inset-0 z-40 flex flex-col bg-[var(--md-sys-color-surface)] p-5 pb-36 xl:static xl:z-auto xl:w-80 xl:shrink-0 xl:border-l xl:border-[var(--md-sys-color-outline-variant)] xl:bg-[var(--md-sys-color-surface-container-low)] xl:p-4 xl:pb-28 m3-surface-transition'
          : 'fixed right-3 bottom-36 lg:bottom-24 z-20 w-[200px] xl:static xl:z-auto xl:flex xl:w-80 xl:shrink-0 xl:flex-col xl:border-l xl:border-[var(--md-sys-color-outline-variant)] xl:bg-[var(--md-sys-color-surface-container-low)] xl:p-4 xl:pb-28 m3-surface-transition'
      }
    >
      {/* Mobile Sheet Header */}
      {isSheetOpen && (
        <div className="mb-4 flex items-center justify-between xl:hidden">
          <span className="text-sm font-bold">Sedang Diputar</span>
          {onCloseSheet && (
            <button
              type="button"
              onClick={onCloseSheet}
              aria-label="Tutup panel sedang diputar"
              className="m3-state-layer flex h-11 w-11 items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container-high)]"
            >
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Compliant YouTube Player Container (>=200x200px everywhere when active) */}
      <div
        className={
          isSheetOpen
            ? 'mx-auto w-full max-w-[360px] xl:max-w-none'
            : 'relative w-[200px] xl:w-full rounded-2xl shadow-xl xl:shadow-none'
        }
      >
        <YouTubeFrame
          className={
            isSheetOpen
              ? 'w-full h-[208px] xl:h-[200px]'
              : 'w-[200px] h-[200px] xl:w-full xl:h-[200px]'
          }
        />

        {!isSheetOpen && onOpenSheet && (
          <button
            type="button"
            onClick={onOpenSheet}
            aria-label="Perluas panel sedang diputar"
            className="xl:hidden absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Metadata + Material You Seed Badge + Queue (always shown on xl desktop or when mobile sheet open) */}
      <div
        className={
          isSheetOpen
            ? 'mt-4 flex flex-1 min-h-0 flex-col space-y-4'
            : 'hidden xl:mt-4 xl:flex xl:flex-1 xl:min-h-0 xl:flex-col xl:space-y-4'
        }
      >
        {currentTrack && (
          <div className="rounded-[20px] p-3.5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] space-y-2">
            <p className="line-clamp-2 text-sm font-bold leading-snug">{currentTrack.title}</p>
            <p className="truncate text-xs text-[var(--md-sys-color-on-surface-variant)]">
              {currentTrack.channelTitle}
            </p>
            <div className="flex items-center gap-2 pt-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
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
