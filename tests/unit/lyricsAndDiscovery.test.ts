import { describe, expect, it } from 'vitest';
import {
  buildTrackCredits,
  cleanTitleForLyricsQuery,
  findActiveLyricIndex,
  findActiveWordIndex,
  parseLrcLines,
} from '@/lib/music/lyrics';
import {
  buildDailySpotlightTracks,
  buildFollowingFeedTracks,
  buildMadeForYouMixes,
  buildNewMusicFridayTracks,
  buildPersonalRecommendations,
  buildTopChartsList,
  formatCountdownParts,
  UPCOMING_RELEASES,
} from '@/lib/music/homeDiscovery';
import { CURATED_GLOBAL_TRACKS, RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
import {
  createEmptyLibrary,
  toggleFollowedArtist,
  togglePresavedRelease,
} from '@/lib/storage/libraryStorage';
import { getMessages } from '@/lib/i18n/messages';

describe('Lyrics parser, library social toggles & Home discovery engine', () => {
  it('parses synced LRC timestamps accurately and selects the active lyric line by playback cursor', () => {
    const parsed = parseLrcLines(
      '[offset:500]\n[00:12.50]First line\n[00:18.00][01:05.25]Chorus line\n[00:25.00]Third line',
    );
    expect(parsed.map((l) => l.timeSec)).toEqual([13, 18.5, 25.5, 65.75]);
    expect(findActiveLyricIndex(parsed, 14)).toBe(0);
    expect(findActiveLyricIndex(parsed, 18.6)).toBe(1);
    expect(findActiveLyricIndex(parsed, 66)).toBe(3);

    const credits = buildTrackCredits(
      'Wiz Khalifa - See You Again ft. Charlie Puth',
      'Wiz Khalifa Official',
    );
    expect(credits.mainArtist).toBe('Wiz Khalifa');
    expect(credits.entries.some((e) => e.name.includes('Charlie Puth'))).toBe(true);

    // Enhanced LRC word-level timestamps & clean title parsing
    expect(cleanTitleForLyricsQuery('Let Down (Remastered)')).toBe('Let Down');
    const enhanced = parseLrcLines('[00:10.00]<00:10.00>Today <00:10.60>is <00:11.10>bright');
    expect(enhanced).toHaveLength(1);
    expect(enhanced[0].text).toBe('Today is bright');
    expect(enhanced[0].words).toHaveLength(3);
    expect(findActiveWordIndex(enhanced[0].words!, 10.7)).toBe(1);
    expect(findActiveWordIndex(enhanced[0].words!, 11.2)).toBe(2);
  });

  it('persists followedArtists & presavedReleaseIds and drives Home discovery sections cleanly', () => {
    let lib = createEmptyLibrary();
    lib = toggleFollowedArtist(lib, 'The Weeknd');
    lib = togglePresavedRelease(lib, UPCOMING_RELEASES[0].id);

    expect(lib.followedArtists).toEqual(['The Weeknd']);
    expect(lib.presavedReleaseIds).toEqual([UPCOMING_RELEASES[0].id]);

    const feedTracks = buildFollowingFeedTracks(RELATED_MOOD_POOL, lib.followedArtists ?? []);
    expect(feedTracks.some((t) => /Weeknd/i.test(t.title))).toBe(true);

    const t = getMessages('en');
    const mixes = buildMadeForYouMixes(
      RELATED_MOOD_POOL,
      [CURATED_GLOBAL_TRACKS[0]],
      [CURATED_GLOBAL_TRACKS[5]],
      lib.followedArtists ?? [],
      t,
    );
    expect(mixes.some((m) => m.kind === 'daily-mix')).toBe(true);
    const dw = mixes.find((m) => m.kind === 'discover-weekly');
    expect(dw).toBeDefined();
    expect(dw!.tracks.length).toBeLessThanOrEqual(30);
    expect(mixes.some((m) => m.kind === 'release-radar')).toBe(true);

    const countdown = formatCountdownParts(1000 * 60 * 60 * 26 + 65_000, 0);
    expect(countdown).toEqual({ days: '01', hours: '02', minutes: '01', seconds: '05' });
  });

  it('builds daily-rotating region-matched banner tracks excluding the top 10 My Wave cards', () => {
    const globalCharts = RELATED_MOOD_POOL.filter(
      (t) => !t.category?.startsWith('Indonesian'),
    ).slice(0, 20);
    const idCharts = [
      ...Array.from({ length: 12 }, (_, idx) => ({
        id: `idTop${idx}`,
        title: `Tulus - Lagu Indonesia ${idx + 1}`,
        channelTitle: 'Tulus',
        thumbnailUrl: `https://i.ytimg.com/vi/idTop${idx}/hqdefault.jpg`,
        durationSec: 210,
        category: 'Indonesian Pop',
        language: 'id' as const,
      })),
      ...Array.from({ length: 8 }, (_, idx) => ({
        id: `idExtra${idx}`,
        title: `Nadin Amizah - Bertaut ${idx + 1}`,
        channelTitle: 'Nadin Amizah',
        thumbnailUrl: `https://i.ytimg.com/vi/idExtra${idx}/hqdefault.jpg`,
        durationSec: 220,
        category: 'Indonesian Indie',
        language: 'id' as const,
      })),
      {
        id: 'globalNoiseInIdChart',
        title: 'The Weeknd - Blinding Lights',
        channelTitle: 'TheWeekndVEVO',
        thumbnailUrl: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg',
        durationSec: 200,
        category: 'Global Pop',
        language: 'en' as const,
      },
    ];

    // Global selector excludes top 10 Global My Wave tracks and rotates across days
    const globalDay1 = buildDailySpotlightTracks(globalCharts, RELATED_MOOD_POOL, 'GLOBAL', '2026-12-15');
    const globalDay2 = buildDailySpotlightTracks(globalCharts, RELATED_MOOD_POOL, 'GLOBAL', '2026-12-16');
    const globalTop10Ids = new Set(globalCharts.slice(0, 10).map((t) => t.id));

    expect(globalDay1).toHaveLength(5);
    expect(globalDay2).toHaveLength(5);
    expect(globalDay1.every((t) => !globalTop10Ids.has(t.id))).toBe(true);
    expect(globalDay1.every((t) => !t.category?.startsWith('Indonesian'))).toBe(true);
    expect(globalDay1.map((t) => t.id)).not.toEqual(globalDay2.map((t) => t.id));

    // Indonesia selector excludes top 10 ID My Wave tracks, shows only Indonesian tracks, and rotates across days
    const idDay1 = buildDailySpotlightTracks(idCharts, [...idCharts, ...RELATED_MOOD_POOL], 'ID', '2026-12-15');
    const idDay2 = buildDailySpotlightTracks(idCharts, [...idCharts, ...RELATED_MOOD_POOL], 'ID', '2026-12-16');
    const idTop10Ids = new Set(idCharts.slice(0, 10).map((t) => t.id));

    expect(idDay1).toHaveLength(5);
    expect(idDay2).toHaveLength(5);
    expect(idDay1.every((t) => !idTop10Ids.has(t.id))).toBe(true);
    expect(idDay1.every((t) => t.id !== 'globalNoiseInIdChart')).toBe(true);
    expect(idDay1.every((t) => t.category?.startsWith('Indonesian') || t.language === 'id')).toBe(true);
    expect(idDay1.map((t) => t.id)).not.toEqual(idDay2.map((t) => t.id));
  });

  it('rotates My Wave charts, New Music Friday, and personal recommendations daily across different dateKeys', () => {
    const largeChartPool = Array.from({ length: 40 }, (_, idx) => ({
      id: `chartTrack${String(idx).padStart(2, '0')}`,
      title: `Artist ${idx} - Track ${idx}`,
      channelTitle: `Artist ${idx}`,
      thumbnailUrl: `https://i.ytimg.com/vi/chartTrack${String(idx).padStart(2, '0')}/hqdefault.jpg`,
      durationSec: 200,
      category: idx % 2 === 0 ? 'Global Pop' : 'Electronic',
      language: 'en' as const,
    }));

    const waveDay1 = buildTopChartsList(largeChartPool, largeChartPool, 'GLOBAL', '2026-12-16');
    const waveDay2 = buildTopChartsList(largeChartPool, largeChartPool, 'GLOBAL', '2026-12-17');
    expect(waveDay1.slice(0, 10).map((t) => t.id)).not.toEqual(
      waveDay2.slice(0, 10).map((t) => t.id),
    );

    const nmfDay1 = buildNewMusicFridayTracks(largeChartPool, largeChartPool, '2026-12-16');
    const nmfDay2 = buildNewMusicFridayTracks(largeChartPool, largeChartPool, '2026-12-17');
    expect(nmfDay1.map((t) => t.id)).not.toEqual(nmfDay2.map((t) => t.id));

    const t = getMessages('en');
    const recDay1 = buildPersonalRecommendations(largeChartPool, [], [], t, '2026-12-16');
    const recDay2 = buildPersonalRecommendations(largeChartPool, [], [], t, '2026-12-17');
    expect(recDay1[0]?.tracks.map((item) => item.id)).not.toEqual(
      recDay2[0]?.tracks.map((item) => item.id),
    );
  });
});
