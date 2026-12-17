import type { RegionCode, Track } from '@/types/music';
import type { Messages } from '@/lib/i18n/messages';
import {
  buildRecommendedQueueTracks,
  extractSongIdentity,
  inferTrackLanguage,
  inferTrackProfile,
  isSameUnderlyingSong,
  type MoodGenre,
} from '@/lib/music/recommendations';
import { buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';

export interface MadeForYouMix {
  id: string;
  kind: 'daily-mix' | 'discover-weekly' | 'release-radar';
  title: string;
  subtitle: string;
  tracks: Track[];
  coverUrl: string;
  seedTrackId?: string;
}

export interface UpcomingRelease {
  id: string;
  title: string;
  artist: string;
  releaseType: 'Album' | 'Single' | 'EP';
  releaseOffsetDays: number;
  releaseOffsetHours: number;
  imageUrl: string;
  accentSeedTrackId: string;
  tracklist: string[];
}

export interface PersonalRecommendationShelf {
  id: string;
  title: string;
  tracks: Track[];
}

export const UPCOMING_RELEASES: readonly UpcomingRelease[] = [
  {
    id: 'upcoming-tulus-orbit',
    title: 'Orbit & Cahaya (Extended)',
    artist: 'Tulus',
    releaseType: 'Album',
    releaseOffsetDays: 3,
    releaseOffsetHours: 14,
    imageUrl: buildYouTubeThumbnailUrl('_N6vSc_mT6I'),
    accentSeedTrackId: '_N6vSc_mT6I',
    tracklist: ['Orbit Senja', 'Lampu Kota', 'Hati-Hati di Jalan (Reprise)', 'Langit Pagi'],
  },
  {
    id: 'upcoming-weeknd-afterglow',
    title: 'Neon Afterglow',
    artist: 'The Weeknd',
    releaseType: 'Single',
    releaseOffsetDays: 5,
    releaseOffsetHours: 8,
    imageUrl: buildYouTubeThumbnailUrl('4NRXx6U8ABQ'),
    accentSeedTrackId: '4NRXx6U8ABQ',
    tracklist: ['Neon Afterglow', 'Neon Afterglow (Instrumental)'],
  },
  {
    id: 'upcoming-coldplay-moon',
    title: 'Horizon Signals (Deluxe EP)',
    artist: 'Coldplay',
    releaseType: 'EP',
    releaseOffsetDays: 9,
    releaseOffsetHours: 20,
    imageUrl: buildYouTubeThumbnailUrl('dvgZkm1xWPE'),
    accentSeedTrackId: 'dvgZkm1xWPE',
    tracklist: ['Horizon Signals', 'Paper Stars', 'Everglow Echo'],
  },
  {
    id: 'upcoming-keshi-velvet',
    title: 'Velvet Dusk Sessions',
    artist: 'keshi',
    releaseType: 'Album',
    releaseOffsetDays: 14,
    releaseOffsetHours: 5,
    imageUrl: buildYouTubeThumbnailUrl('u6wOyMUs74I'),
    accentSeedTrackId: 'u6wOyMUs74I',
    tracklist: ['Velvet Dusk', 'Midnight Train', 'Soft Static', 'LIMBO (Acoustic)'],
  },
];

function seededHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dedupePool(tracks: readonly Track[]): Track[] {
  const seenIds = new Set<string>();
  const out: Track[] = [];
  for (const track of tracks) {
    if (seenIds.has(track.id)) continue;
    seenIds.add(track.id);
    out.push(track);
  }
  return out;
}

/** Build trending tracks with daily WIB rotation and artist diversity when a full chart pool is loaded. */
export function buildTopChartsList(
  chartTracks: readonly Track[],
  poolTracks: readonly Track[],
  region: RegionCode,
  dateKey?: string,
): Track[] {
  const maxLimit = region === 'GLOBAL' ? 200 : 50;
  if (chartTracks.length > 0) {
    const deduped = dedupePool(chartTracks);
    const cleanDay = dateKey?.trim();
    if (!cleanDay || deduped.length <= 15) {
      return deduped.slice(0, maxLimit);
    }

    // Rotate daily across the full market chart pool while keeping distinct artists in the top 10 My Wave cards.
    const rotated = [...deduped].sort(
      (a, b) =>
        seededHash(`mywave:${cleanDay}:${region}:${a.id}`) -
        seededHash(`mywave:${cleanDay}:${region}:${b.id}`),
    );
    const topDiverse: Track[] = [];
    const seenArtists = new Set<string>();
    const remainder: Track[] = [];
    for (const track of rotated) {
      const artistKey =
        extractSongIdentity(track.title, track.channelTitle).primaryArtist ||
        track.channelTitle.toLowerCase();
      if (topDiverse.length < 10 && !seenArtists.has(artistKey)) {
        seenArtists.add(artistKey);
        topDiverse.push(track);
      } else {
        remainder.push(track);
      }
    }
    return [...topDiverse, ...remainder].slice(0, maxLimit);
  }

  const regionFilteredPool = poolTracks.filter((track) => {
    const profile = inferTrackProfile(track);
    if (region === 'ID') {
      return profile.mood.startsWith('Indonesian');
    }
    return !profile.mood.startsWith('Indonesian');
  });

  const prioritizedPool = (regionFilteredPool.length > 0 ? [...regionFilteredPool] : [...poolTracks]).sort((a, b) => {
    const aIndo = inferTrackProfile(a).mood.startsWith('Indonesian') ? 0 : 1;
    const bIndo = inferTrackProfile(b).mood.startsWith('Indonesian') ? 0 : 1;
    return region === 'ID' ? aIndo - bIndo : bIndo - aIndo;
  });

  return dedupePool(prioritizedPool).slice(0, maxLimit);
}

function isIndonesianTrack(track: Track): boolean {
  if (inferTrackLanguage(track) === 'id') return true;
  return inferTrackProfile(track).mood.startsWith('Indonesian');
}

export function getDailyWibDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Select 5 daily-rotating banner tracks matching the active market selector while
 * excluding the top visible My Wave chart cards.
 */
export function buildDailySpotlightTracks(
  topCharts: readonly Track[],
  poolTracks: readonly Track[],
  region: RegionCode,
  dateKey?: string,
  limit = 5,
): Track[] {
  if (limit <= 0) return [];
  const dayKey = dateKey?.trim() || getDailyWibDateKey();
  const excludedTopCount =
    topCharts.length > 10 ? 10 : Math.min(5, Math.floor(topCharts.length / 2));
  const excludedTopTracks = topCharts.slice(0, excludedTopCount);
  const excludedTopIds = new Set(excludedTopTracks.map((track) => track.id));

  const isExcludedTop = (track: Track): boolean =>
    excludedTopIds.has(track.id) ||
    excludedTopTracks.some((top) => isSameUnderlyingSong(top, track));

  const nonTopChartTracks = dedupePool(topCharts.slice(excludedTopCount)).filter(
    (track) => !isExcludedTop(track),
  );
  const nonTopPoolTracks = dedupePool(poolTracks).filter((track) => !isExcludedTop(track));

  const matchesMarket = (track: Track): boolean =>
    region === 'ID' ? isIndonesianTrack(track) : !isIndonesianTrack(track);

  const buckets: Track[][] =
    region === 'ID'
      ? [
          nonTopChartTracks.filter(isIndonesianTrack),
          nonTopPoolTracks.filter(isIndonesianTrack),
          nonTopChartTracks,
          dedupePool(poolTracks).filter(isIndonesianTrack),
          dedupePool(topCharts).filter(isIndonesianTrack),
          dedupePool(topCharts),
        ]
      : [
          nonTopChartTracks.filter(matchesMarket),
          nonTopPoolTracks.filter(matchesMarket),
          nonTopChartTracks,
          nonTopPoolTracks,
          dedupePool(topCharts).filter(matchesMarket),
          dedupePool(topCharts),
        ];

  const picked: Track[] = [];
  for (const bucket of buckets) {
    if (picked.length >= limit) break;
    const shuffled = [...bucket].sort(
      (a, b) =>
        seededHash(`spotlight:${dayKey}:${region}:${a.id}`) -
        seededHash(`spotlight:${dayKey}:${region}:${b.id}`),
    );
    for (const candidate of shuffled) {
      if (picked.some((existing) => isSameUnderlyingSong(existing, candidate))) continue;
      picked.push(candidate);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}

/** Select daily-rotating fresh releases slice for New Music Friday & daily discovery. */
export function buildNewMusicFridayTracks(
  chartTracks: readonly Track[],
  poolTracks: readonly Track[],
  dateKey?: string,
): Track[] {
  const merged = dedupePool([...poolTracks, ...chartTracks]);
  const daySeed = dateKey?.trim() || getDailyWibDateKey();
  return [...merged]
    .sort((a, b) => seededHash(`nmf:${daySeed}:${a.id}`) - seededHash(`nmf:${daySeed}:${b.id}`))
    .slice(0, 8);
}

function getDaySeedKey(date = new Date()): string {
  return getDailyWibDateKey(date);
}

function getWeekSeedKey(date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() - (day - 1));
  return utc.toISOString().slice(0, 10);
}

/** Build algorithmic Made for You mixes (Daily Mixes, Discover Weekly 30 tracks, Release Radar). */
export function buildMadeForYouMixes(
  poolTracks: readonly Track[],
  likedTracks: readonly Track[],
  recentlyPlayed: readonly Track[],
  followedArtists: readonly string[],
  t: Messages,
): MadeForYouMix[] {
  const pool = dedupePool([...poolTracks, ...likedTracks, ...recentlyPlayed]);
  if (pool.length === 0) return [];

  const dayKey = getDaySeedKey();
  const weekKey = getWeekSeedKey();

  const preferredMoodCounts = new Map<MoodGenre, number>();
  for (const item of [...recentlyPlayed.slice(0, 12), ...likedTracks.slice(0, 12)]) {
    const mood = (item.category as MoodGenre | undefined) ?? inferTrackProfile(item).mood;
    preferredMoodCounts.set(mood, (preferredMoodCounts.get(mood) ?? 0) + 1);
  }

  const orderedMoods: MoodGenre[] = [
    ...Array.from(preferredMoodCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map((entry) => entry[0]),
    'Electronic',
    'Global Pop',
    'Indie & Chill',
    'Focus & Chill',
    'Rock & Classics',
    'Indonesian Pop',
  ];
  const uniqueMoods = Array.from(new Set(orderedMoods)).slice(0, 3);

  const mixes: MadeForYouMix[] = uniqueMoods.map((mood, idx) => {
    const moodMatches = pool.filter((item) => inferTrackProfile(item).mood === mood);
    const seedList = moodMatches.length >= 3 ? moodMatches : pool;
    const rotated = [...seedList].sort(
      (a, b) => seededHash(`${dayKey}:${mood}:${a.id}`) - seededHash(`${dayKey}:${mood}:${b.id}`),
    );
    const tracks = rotated.slice(0, 10);
    const artistsSample = Array.from(
      new Set(
        tracks
          .slice(0, 3)
          .map((item) => item.channelTitle.replace(/\s*-\s*Topic$/i, '')),
      ),
    ).join(', ');

    return {
      id: `daily-mix-${idx + 1}`,
      kind: 'daily-mix',
      title: t.home.dailyMixLabel(idx + 1),
      subtitle: artistsSample || mood,
      tracks,
      coverUrl: tracks[0]?.thumbnailUrl ?? '',
      seedTrackId: tracks[0]?.id,
    };
  });

  // Discover Weekly: up to 30 fresh tracks deterministic for current Monday week.
  const recentIds = new Set(recentlyPlayed.slice(0, 5).map((item) => item.id));
  const discoverPool = pool.filter((item) => !recentIds.has(item.id));
  const weeklySource = (discoverPool.length >= 8 ? discoverPool : pool)
    .slice()
    .sort((a, b) => seededHash(`dw:${weekKey}:${a.id}`) - seededHash(`dw:${weekKey}:${b.id}`))
    .slice(0, 30);

  if (weeklySource.length > 0) {
    mixes.push({
      id: 'discover-weekly',
      kind: 'discover-weekly',
      title: t.home.discoverWeeklyLabel,
      subtitle: t.home.tracksCount(weeklySource.length),
      tracks: weeklySource,
      coverUrl: weeklySource[0].thumbnailUrl,
      seedTrackId: weeklySource[0].id,
    });
  }

  // Release Radar: tailored toward followed artists when available, else top fresh pool.
  const followLower = followedArtists.map((a) => a.toLowerCase());
  const followHits = pool.filter((track) => {
    const identity = extractSongIdentity(track.title, track.channelTitle);
    const hay = `${track.channelTitle} ${identity.primaryArtist}`.toLowerCase();
    return followLower.some((name) => hay.includes(name));
  });
  const radarTracks = dedupePool([...followHits, ...buildNewMusicFridayTracks([], pool)]).slice(0, 12);

  if (radarTracks.length > 0) {
    mixes.push({
      id: 'release-radar',
      kind: 'release-radar',
      title: t.home.releaseRadarLabel,
      subtitle:
        followHits.length > 0
          ? `${followedArtists[0]} & more`
          : t.home.tracksCount(radarTracks.length),
      tracks: radarTracks,
      coverUrl: radarTracks[0].thumbnailUrl,
      seedTrackId: radarTracks[0].id,
    });
  }

  return mixes;
}

/** Collect tracks belonging to artists currently followed by the user. */
export function buildFollowingFeedTracks(
  poolTracks: readonly Track[],
  followedArtists: readonly string[],
): Track[] {
  if (followedArtists.length === 0) return [];
  const normFollowed = followedArtists.map((a) => a.trim().toLowerCase()).filter(Boolean);
  return dedupePool(poolTracks).filter((track) => {
    const identity = extractSongIdentity(track.title, track.channelTitle);
    const hay = `${track.channelTitle} ${track.title} ${identity.primaryArtist}`.toLowerCase();
    return normFollowed.some((artist) => hay.includes(artist));
  });
}

/** Build personal recommendation rails ("Based on recent", "More like X", "Popular with listeners of Y"). */
export function buildPersonalRecommendations(
  poolTracks: readonly Track[],
  likedTracks: readonly Track[],
  recentlyPlayed: readonly Track[],
  t: Messages,
  dateKey?: string,
): PersonalRecommendationShelf[] {
  const daySeed = dateKey?.trim() || getDailyWibDateKey();
  const pool = [...dedupePool(poolTracks)].sort(
    (a, b) => seededHash(`recpool:${daySeed}:${a.id}`) - seededHash(`recpool:${daySeed}:${b.id}`),
  );
  if (pool.length === 0) return [];

  const shelves: PersonalRecommendationShelf[] = [];
  const usedIds: string[] = [];
  const primaryAnchor = recentlyPlayed[0] ?? likedTracks[0] ?? pool[0];

  if (primaryAnchor) {
    const recentRecs = buildRecommendedQueueTracks(primaryAnchor, pool, 6, {
      excludeIds: usedIds,
    });
    if (recentRecs.length > 0) {
      usedIds.push(...recentRecs.map((item) => item.id));
      shelves.push({
        id: 'based-on-recent',
        title: t.home.basedOnRecentTitle,
        tracks: recentRecs,
      });
    }

    const artistName = primaryAnchor.channelTitle
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/vevo$/i, '')
      .trim();
    const moreLike = buildRecommendedQueueTracks(
      primaryAnchor,
      pool.filter((item) => !isSameUnderlyingSong(item, primaryAnchor)),
      6,
      { excludeIds: usedIds },
    );
    if (moreLike.length > 0) {
      usedIds.push(...moreLike.map((item) => item.id));
      shelves.push({
        id: 'more-like-anchor',
        title: t.home.moreLikeTitle(artistName || primaryAnchor.channelTitle),
        tracks: moreLike,
      });
    }
  }

  const secondaryAnchor = likedTracks.find((item) => item.id !== primaryAnchor?.id) ?? pool[4];
  if (secondaryAnchor) {
    const artistName = secondaryAnchor.channelTitle
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/vevo$/i, '')
      .trim();
    const listenersRecs = buildRecommendedQueueTracks(secondaryAnchor, pool, 6, {
      excludeIds: usedIds,
    });
    if (listenersRecs.length > 0) {
      shelves.push({
        id: 'popular-with-listeners',
        title: t.home.popularWithListenersTitle(artistName || secondaryAnchor.channelTitle),
        tracks: listenersRecs,
      });
    }
  }

  return shelves;
}

/** Format remaining countdown components DD:HH:MM:SS cleanly from a future offset relative to a stable anchor. */
export function computeReleaseTargetMs(release: UpcomingRelease, baseNowMs?: number): number {
  const anchor = baseNowMs ?? Math.floor(Date.now() / (24 * 60 * 60 * 1000)) * 24 * 60 * 60 * 1000;
  return (
    anchor +
    release.releaseOffsetDays * 24 * 60 * 60 * 1000 +
    release.releaseOffsetHours * 60 * 60 * 1000
  );
}

export function formatCountdownParts(targetMs: number, nowMs: number): {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}
