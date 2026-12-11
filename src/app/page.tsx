'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Globe, Info, RefreshCw, Search } from 'lucide-react';
import type { RegionCode, Track } from '@/types/music';
import type { CuratedShelf } from '@/lib/youtube/seeds';
import { AppShell } from '@/components/layout/AppShell';
import { TrackCard } from '@/components/music/TrackCard';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';

interface DiscoverResponse {
  ok: true;
  data: {
    region: RegionCode;
    tracks: Track[];
    shelves: CuratedShelf[];
    apiKeyConfigured: boolean;
  };
}

const REGION_OPTIONS: readonly { code: RegionCode; label: string }[] = [
  { code: 'US', label: 'Global' },
  { code: 'ID', label: 'Indonesia' },
];

export default function HomePage() {
  const [region, setRegion] = useState<RegionCode>('US');
  const [loadedRegion, setLoadedRegion] = useState<RegionCode | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [shelves, setShelves] = useState<CuratedShelf[]>([]);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean>(true);
  const [activeCategory, setActiveCategory] = useState<string>('Semua');
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const handlePlayTrack = (track: Track, list: readonly Track[]) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
    } else {
      player.playTrack(track, list);
    }
  };

  const loading = !error && loadedRegion !== region;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/youtube/discover?region=${region}`, {
          signal: controller.signal,
        });
        const json = (await response.json()) as
          | DiscoverResponse
          | { ok: false; error?: { message?: string } };
        if (!response.ok || !json.ok) {
          throw new Error(
            json.ok ? 'Gagal memuat data musik.' : json.error?.message || 'Gagal memuat data musik.',
          );
        }
        if (cancelled) return;
        setTracks(json.data.tracks);
        setShelves(json.data.shelves);
        setApiKeyConfigured(json.data.apiKeyConfigured);
        setError(null);
        setLoadedRegion(region);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat musik dari server.');
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [region, retryCount]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    for (const track of tracks) {
      if (track.category) set.add(track.category);
    }
    return Array.from(set);
  }, [tracks]);

  const visibleTracks = useMemo(() => {
    if (activeCategory === 'Semua') return tracks;
    return tracks.filter((track) => track.category === activeCategory);
  }, [tracks, activeCategory]);

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Expressive Header Card */}
        <section className="rounded-[28px] p-6 sm:p-8 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                Temukan Musik Global
              </h1>
              <p className="mt-2 max-w-xl text-sm text-[var(--md-sys-color-on-surface-variant)]">
                Nikmati chart musik YouTube dan koleksi kurasi dalam antarmuka Material You yang bersih tanpa iklan tambahan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-full p-1 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]"
                role="group"
                aria-label="Pilih region chart"
              >
                {REGION_OPTIONS.map((item) => {
                  const active = region === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setActiveCategory('Semua');
                        setError(null);
                        setRegion(item.code);
                      }}
                      className={`m3-spring flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
                        active
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'text-[var(--md-sys-color-on-surface-variant)]'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <Link
                href="/search"
                className="m3-spring m3-state-layer inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] active:scale-95"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Cari / Tempel URL
              </Link>
            </div>
          </div>

          {!loading && !apiKeyConfigured && (
            <div
              role="status"
              className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-3.5 text-xs bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <Info className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span>
                  Mode Kurasi Global aktif. Pencarian teks penuh aktif setelah{' '}
                  <code className="font-mono font-semibold">YOUTUBE_API_KEY</code> dipasang, atau langsung tempel tautan YouTube di halaman Cari.
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Category Filter Chips */}
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori musik">
            {categories.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCategory(category)}
                  className={`m3-spring m3-state-layer min-h-10 rounded-full px-4 py-1.5 text-xs font-semibold border ${
                    selected
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Discover Grid */}
        <section aria-labelledby="discover-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="discover-heading" className="text-xl font-bold tracking-tight">
              {region === 'US' ? 'Pilihan & Chart Global' : 'Pilihan & Chart Indonesia'}
            </h2>
          </div>

          {loading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Memuat daftar lagu"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-[24px] p-3 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] animate-pulse"
                >
                  <div className="aspect-video rounded-2xl bg-[var(--md-sys-color-surface-container-highest)]" />
                  <div className="mt-3 h-4 w-4/5 rounded bg-[var(--md-sys-color-surface-container-highest)]" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-[var(--md-sys-color-surface-container-highest)]" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-[24px] p-6 bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-bold">Gagal memuat musik</p>
                <p className="text-xs opacity-90 mt-1">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setLoadedRegion(null);
                  setRetryCount((prev) => prev + 1);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Coba Lagi
              </button>
            </div>
          ) : visibleTracks.length === 0 ? (
            <div
              role="status"
              className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
            >
              <p className="text-sm font-semibold">Belum ada lagu untuk kategori ini.</p>
              <button
                type="button"
                onClick={() => setActiveCategory('Semua')}
                className="mt-3 inline-flex min-h-11 items-center rounded-full px-5 py-2 text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              >
                Tampilkan Semua Lagu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleTracks.map((track, idx) => (
                <TrackCard
                  key={track.id}
                  track={track}
                  priority={idx === 0}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={library?.isLiked(track.id) ?? false}
                  onPlay={player ? (item) => handlePlayTrack(item, visibleTracks) : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={library ? library.toggleLike : undefined}
                  onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                />
              ))}
            </div>
          )}
        </section>

        {/* Curated Shelves */}
        {!loading && !error && shelves.length > 0 && activeCategory === 'Semua' && (
          <div className="space-y-8 pt-2">
            {shelves.map((shelf) => (
              <section key={shelf.id} className="space-y-3">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">{shelf.title}</h2>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    {shelf.subtitle}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {shelf.tracks.map((track) => (
                    <TrackCard
                      key={`${shelf.id}-${track.id}`}
                      track={track}
                      isActive={player?.currentTrack?.id === track.id}
                      isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                      isLiked={library?.isLiked(track.id) ?? false}
                      onPlay={player ? (item) => handlePlayTrack(item, shelf.tracks) : undefined}
                      onAddToQueue={player ? player.addToQueue : undefined}
                      onToggleLike={library ? library.toggleLike : undefined}
                      onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Recently Played Shelf */}
        {!loading && library && library.recentlyPlayed.length > 0 && activeCategory === 'Semua' && (
          <section className="space-y-3 pt-2" aria-label="Baru Diputar">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Baru Diputar</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Lagu terakhir yang kamu putar di browser ini
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {library.recentlyPlayed.slice(0, 4).map((track) => (
                <TrackCard
                  key={`recent-${track.id}`}
                  track={track}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={library.isLiked(track.id)}
                  onPlay={player ? (item) => handlePlayTrack(item, library.recentlyPlayed) : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={library.toggleLike}
                  onAddToPlaylist={library.openAddToPlaylistModal}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
