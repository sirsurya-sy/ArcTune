'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Globe, Info, RefreshCw, Search } from 'lucide-react';
import type { RegionCode, Track } from '@/types/music';
import type { CuratedShelf } from '@/lib/youtube/seeds';
import { TrackCard } from '@/components/music/TrackCard';
import { TrackSpotlight } from '@/components/music/TrackSpotlight';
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

  const shelfTrackPool = useMemo(() => {
    const byId = new Map<string, Track>();
    for (const track of tracks) {
      byId.set(track.id, track);
    }
    for (const shelf of shelves) {
      for (const track of shelf.tracks) {
        if (!byId.has(track.id)) {
          byId.set(track.id, track);
        }
      }
    }
    return Array.from(byId.values());
  }, [tracks, shelves]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    for (const track of tracks) {
      if (track.category) set.add(track.category);
    }
    for (const shelf of shelves) {
      for (const track of shelf.tracks) {
        if (track.category) set.add(track.category);
      }
    }
    return Array.from(set);
  }, [tracks, shelves]);

  const visibleTracks = useMemo(() => {
    if (activeCategory === 'Semua') return tracks;
    const matchedFromMain = tracks.filter((track) => track.category === activeCategory);
    if (matchedFromMain.length > 0) return matchedFromMain;
    return shelfTrackPool.filter((track) => track.category === activeCategory);
  }, [tracks, shelfTrackPool, activeCategory]);

  return (
    <div className="space-y-7">
      {/* Top Action Bar: Minimalist Search Trigger Pill & Region Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/search"
          aria-label="Cari / Tempel URL"
          className="m3-spring group flex min-h-11 w-full sm:max-w-md items-center justify-between gap-3 rounded-full px-4 py-2 text-sm bg-[var(--arc-input-bg)] border border-[var(--arc-border-subtle)] hover:border-[var(--arc-border-strong)] text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]"
        >
          <span className="truncate">Cari lagu atau tempel URL YouTube...</span>
          <Search
            className="h-4 w-4 shrink-0 text-[var(--arc-text-muted)] group-hover:text-[var(--md-sys-color-primary)] transition-colors"
            aria-hidden="true"
          />
        </Link>

        <div
          className="inline-flex self-start sm:self-auto rounded-full p-1 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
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
                    : 'text-[var(--arc-text-muted)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Page Heading */}
      <header className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Temukan Musik Global</h1>
        <p className="max-w-2xl text-xs sm:text-sm text-[var(--arc-text-muted)]">
          Nikmati chart musik YouTube dan koleksi kurasi dalam antarmuka Material You yang bersih tanpa iklan tambahan.
        </p>
      </header>

      {/* Visual Spotlight Carousel using real loaded tracks */}
      {!loading && !error && visibleTracks.length > 0 && (
        <TrackSpotlight
          tracks={visibleTracks}
          activeTrackId={player?.currentTrack?.id}
          isPlaying={Boolean(player?.isPlaying)}
          onPlay={player ? (item) => handlePlayTrack(item, visibleTracks) : undefined}
        />
      )}

      {!loading && !apiKeyConfigured && (
        <div
          role="status"
          className="flex items-start sm:items-center gap-2.5 rounded-2xl px-4 py-3 text-xs bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] text-[var(--arc-text-muted)]"
        >
          <Info className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
          <span>
            Mode Kurasi Global aktif. Pencarian teks penuh aktif setelah{' '}
            <code className="font-mono font-semibold text-[var(--md-sys-color-on-surface)]">YOUTUBE_API_KEY</code> dipasang, atau langsung tempel tautan YouTube di halaman Cari.
          </span>
        </div>
      )}

      {/* Category Filter Row */}
      {categories.length > 1 && (
        <section aria-labelledby="categories-heading" className="space-y-3">
          <h2 id="categories-heading" className="text-base sm:text-lg font-bold tracking-tight">
            Pilih Kategori
          </h2>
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
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                      : 'bg-[var(--arc-card)] text-[var(--arc-text-muted)] border-[var(--arc-border-subtle)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--arc-border-strong)]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Discover Grid */}
      <section aria-labelledby="discover-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="discover-heading" className="text-lg sm:text-xl font-bold tracking-tight">
            {region === 'US' ? 'Pilihan & Chart Global' : 'Pilihan & Chart Indonesia'}
          </h2>
        </div>

        {loading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Memuat daftar lagu"
            className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[22px] p-2.5 bg-[var(--arc-card)] border border-[var(--arc-border-subtle)] animate-pulse"
              >
                <div className="aspect-square rounded-[16px] bg-[var(--arc-card-elevated)]" />
                <div className="mt-3 h-4 w-4/5 rounded bg-[var(--arc-card-elevated)]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-[var(--arc-card-elevated)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[22px] p-6 bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
            className="rounded-[22px] p-8 text-center bg-[var(--arc-card)] border border-[var(--arc-border-subtle)]"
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
          <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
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
            <section key={shelf.id} className="space-y-3.5">
              <div>
                <h2 className="text-lg font-bold tracking-tight">{shelf.title}</h2>
                <p className="text-xs text-[var(--arc-text-muted)]">{shelf.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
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
        <section className="space-y-3.5 pt-2" aria-label="Baru Diputar">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Baru Diputar</h2>
            <p className="text-xs text-[var(--arc-text-muted)]">
              Lagu terakhir yang kamu putar di browser ini
            </p>
          </div>
          <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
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
  );
}
