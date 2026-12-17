'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ImagePlus, Play, Plus } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLanguage } from '@/context/LanguageContext';
import { useOptionalShellLayout } from '@/context/ShellLayoutContext';
import { PlaylistCover } from '@/components/music/PlaylistCover';
import { PlaylistCoverModal } from '@/components/music/PlaylistCoverModal';
import { CreatePlaylistModal } from '@/components/music/CreatePlaylistModal';

export default function LibraryPage() {
  const { t } = useOptionalLanguage();
  const { playlists, createPlaylist, updatePlaylistCover } = useLibrary();
  const player = useOptionalPlayer();
  const shellLayout = useOptionalShellLayout();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);

  const editingPlaylist =
    editingPlaylistId ? playlists.find((pl) => pl.id === editingPlaylistId) ?? null : null;
  const hasActiveTrack = Boolean(player?.currentTrack);
  const isRightPanelOpen = shellLayout?.isRightPanelOpen ?? false;

  return (
    <div className={`flex flex-1 flex-col space-y-6 ${playlists.length > 0 ? 'pb-20' : 'pb-12'}`}>
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.library.title}</h1>
      </header>

      <section
        className={
          playlists.length === 0
            ? 'flex flex-1 flex-col items-center justify-center py-8 text-center'
            : 'space-y-4'
        }
        aria-label={t.library.tabs.playlists(playlists.length)}
      >
        {playlists.length === 0 ? (
          <div role="status" className="max-w-sm space-y-1.5 px-4">
            <p className="text-sm font-semibold">{t.library.emptyPlaylists}</p>
            <p className="text-xs leading-relaxed text-[var(--arc-text-muted)]">
              {t.library.emptyPlaylistsHint}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4">
            {playlists.map((pl) => {
              const playlistHref = `/playlist?id=${encodeURIComponent(pl.id)}`;
              return (
                <article
                  key={pl.id}
                  className="arc-card-hover group flex flex-col justify-between rounded-[22px] p-3 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] hover:bg-[var(--arc-card-hover)] hover:border-[var(--arc-border-strong)]"
                >
                  <div>
                    <div className="relative aspect-square overflow-hidden rounded-[16px] border border-[var(--arc-border-subtle)]">
                      <Link
                        href={playlistHref}
                        aria-label={pl.name}
                        className="block h-full w-full"
                      >
                        <PlaylistCover
                          coverUrl={pl.coverUrl}
                          name={pl.name}
                          size="lg"
                          decorative
                          className="h-full w-full"
                        />
                      </Link>
                      {player && pl.tracks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => player.playTrack(pl.tracks[0], pl.tracks)}
                          aria-label={t.library.playPlaylist(pl.name)}
                          className="m3-spring absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-[22px] bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm active:scale-[0.97]"
                        >
                          <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 px-1">
                      <h2 className="text-base font-bold truncate">{pl.name}</h2>
                      <p className="mt-0.5 text-xs text-[var(--arc-text-secondary)]">
                        {t.library.songsCount(pl.tracks.length)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <Link
                      href={playlistHref}
                      className="m3-state-layer flex-1 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs font-semibold bg-[var(--arc-nav-active)] hover:bg-[var(--arc-nav-active-hover)] border border-[var(--arc-accent-border)] text-[var(--md-sys-color-on-surface)]"
                    >
                      {t.library.openPlaylist}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditingPlaylistId(pl.id)}
                      aria-label={t.library.changeCoverAria(pl.name)}
                      title={t.library.changeCover}
                      className="m3-spring m3-state-layer flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--arc-surface-secondary)] hover:bg-[var(--arc-surface-secondary-hover)] border border-[var(--arc-border-subtle)] text-[var(--md-sys-color-on-surface)] active:scale-[0.96]"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div
        className={`pointer-events-none fixed z-20 transition-[bottom,right] duration-200 ease-out ${
          hasActiveTrack ? 'bottom-[148px] lg:bottom-[108px]' : 'bottom-20 lg:bottom-9'
        } ${
          isRightPanelOpen
            ? 'right-4 sm:right-6 lg:right-9 xl:right-[356px]'
            : 'right-4 sm:right-6 lg:right-9'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          aria-label={t.library.createPlaylist}
          title={t.library.createPlaylist}
          className="pointer-events-auto m3-spring m3-state-layer flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border border-[var(--arc-accent-border)] [box-shadow:var(--arc-shadow-elevated)] hover:scale-[1.03] active:scale-[0.96]"
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <CreatePlaylistModal
        isOpen={isCreateOpen}
        onCreate={(name, coverUrl) => createPlaylist(name, undefined, [], coverUrl)}
        onClose={() => setIsCreateOpen(false)}
      />

      <PlaylistCoverModal
        isOpen={editingPlaylist !== null}
        playlistName={editingPlaylist?.name ?? ''}
        currentCoverUrl={editingPlaylist?.coverUrl}
        onSave={(nextCoverUrl) => {
          if (!editingPlaylist) return true;
          return updatePlaylistCover(editingPlaylist.id, nextCoverUrl);
        }}
        onClose={() => setEditingPlaylistId(null)}
      />
    </div>
  );
}
