'use client';

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Link2, Search, X } from 'lucide-react';
import type { ApiSource, Track } from '@/types/music';
import { extractYouTubePlaylistId, extractYouTubeVideoId } from '@/lib/youtube/parsers';
import { AppShell } from '@/components/layout/AppShell';
import { TrackRow } from '@/components/music/TrackRow';
import { useOptionalPlayer } from '@/context/PlayerContext';
import { useOptionalLibrary } from '@/context/LibraryContext';

interface SearchResponse {
  ok: true;
  cached: boolean;
  source: ApiSource;
  data: {
    query: string;
    tracks: Track[];
    apiKeyConfigured: boolean;
    mode: 'search' | 'url-video' | 'url-playlist';
  };
}

const QUICK_SUGGESTIONS = [
  'Daft Punk',
  'Synthwave',
  'https://youtu.be/K4DyBUG242c',
] as const;

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultSource, setResultSource] = useState<ApiSource | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(null);
  const player = useOptionalPlayer();
  const library = useOptionalLibrary();

  const handlePlayTrack = (track: Track) => {
    if (!player) return;
    if (player.currentTrack?.id === track.id) {
      player.togglePlayPause();
    } else {
      player.playTrack(track, tracks);
    }
  };

  const urlHint = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    const videoId = extractYouTubeVideoId(trimmed);
    const playlistId = extractYouTubePlaylistId(trimmed);
    if (playlistId && (!videoId || trimmed.toLowerCase().includes('/playlist'))) {
      return 'Tautan playlist YouTube terdeteksi (hemat kuota 1 unit)';
    }
    if (videoId) {
      return 'Tautan video YouTube terdeteksi (hemat kuota 0-1 unit)';
    }
    return null;
  }, [query]);

  const executeSearch = useCallback(async (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (trimmed.length < 2) {
      setError('Masukkan minimal 2 karakter kata kunci atau tempel URL YouTube.');
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
      const json = (await response.json()) as
        | SearchResponse
        | { ok: false; error?: { message?: string } };

      if (!response.ok || !json.ok) {
        throw new Error(
          json.ok ? 'Pencarian gagal.' : json.error?.message || 'Gagal memproses pencarian.',
        );
      }

      setTracks(json.data.tracks);
      setResultSource(json.source);
      setApiKeyConfigured(json.data.apiKeyConfigured);
    } catch (err) {
      setTracks([]);
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mencari lagu.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void executeSearch(query);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Cari Lagu atau Tempel URL YouTube
          </h1>
          <p className="mt-1.5 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Ketik judul lagu/artis, atau tempel tautan YouTube/YouTube Music langsung agar hemat kuota harian.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <label htmlFor="arctune-search-input" className="sr-only">
                Cari lagu atau tempel URL YouTube
              </label>
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)]"
                aria-hidden="true"
              />
              <input
                id="arctune-search-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Judul lagu, artis, atau https://youtu.be/..."
                aria-label="Cari lagu atau tempel URL YouTube"
                className="min-h-12 w-full rounded-full pl-12 pr-11 py-2.5 text-sm bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline)]"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="m3-spring m3-state-layer min-h-12 rounded-full px-7 py-2.5 text-sm font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] active:scale-95 disabled:opacity-60"
            >
              {urlHint ? 'Muat Tautan' : 'Cari Musik'}
            </button>
          </form>

          {urlHint && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{urlHint}</span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Coba cepat:</span>
            {QUICK_SUGGESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuery(item);
                  void executeSearch(item);
                }}
                className="m3-spring m3-state-layer min-h-9 rounded-full px-3.5 py-1 text-xs font-medium bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]"
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        {apiKeyConfigured === false && resultSource === 'curated-fallback' && (
          <div
            role="status"
            className="rounded-2xl p-3.5 text-xs bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
          >
            YOUTUBE_API_KEY belum terpasang di server. Hasil kata kunci saat ini hanya menyaring katalog kurasi lokal, tetapi menempel link YouTube langsung tetap bisa memutar lagu mana pun.
          </div>
        )}

        {loading && (
          <div role="status" aria-busy="true" aria-label="Sedang mencari lagu" className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-18 rounded-[20px] bg-[var(--md-sys-color-surface-container-high)] animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-[24px] p-5 bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
          >
            <p className="text-sm font-bold">Pencarian tidak dapat diproses</p>
            <p className="text-xs mt-1 opacity-90">{error}</p>
          </div>
        )}

        {!loading && !error && hasSearched && tracks.length === 0 && (
          <div
            role="status"
            className="rounded-[24px] p-8 text-center bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
          >
            <p className="text-sm font-semibold">Tidak ada lagu yang cocok ditemukan.</p>
            <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Coba kata kunci lain atau langsung tempel URL YouTube lagu yang ingin kamu putar.
            </p>
          </div>
        )}

        {!loading && !error && tracks.length > 0 && (
          <section aria-label="Hasil pencarian" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Hasil ({tracks.length})
              </h2>
              {resultSource && (
                <span className="font-mono text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  sumber: {resultSource}
                </span>
              )}
            </div>
            <div className="space-y-2.5">
              {tracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isActive={player?.currentTrack?.id === track.id}
                  isPlaying={Boolean(player?.isPlaying && player?.currentTrack?.id === track.id)}
                  isLiked={library?.isLiked(track.id) ?? false}
                  onPlay={player ? handlePlayTrack : undefined}
                  onAddToQueue={player ? player.addToQueue : undefined}
                  onToggleLike={library ? library.toggleLike : undefined}
                  onAddToPlaylist={library ? library.openAddToPlaylistModal : undefined}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
