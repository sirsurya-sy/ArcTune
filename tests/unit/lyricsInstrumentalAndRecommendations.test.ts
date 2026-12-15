import { describe, expect, it } from 'vitest';
import {
  buildDisplayLyricLines,
  findActiveLyricIndex,
  parseLrcLines,
} from '@/lib/music/lyrics';
import { buildRecommendedQueueTracks, inferTrackLanguage } from '@/lib/music/recommendations';
import { buildTopChartsList } from '@/lib/music/homeDiscovery';
import { CURATED_GLOBAL_TRACKS, RELATED_MOOD_POOL } from '@/lib/youtube/seeds';
import type { Track } from '@/types/music';

describe('Lyrics instrumental note timing (♪)', () => {
  it('parses blank LRC timestamps and inserts exact-second intro, mid-song, and outro ♪ markers', () => {
    const rawLrc = `[00:10.00] Let down and hanging around
[00:13.00]
[00:26.00] Crushed like a bug in the ground
[00:29.50] Shell smashed, juices flowing`;

    const parsed = parseLrcLines(rawLrc);
    expect(parsed.some((line) => line.isInstrumental && line.timeSec === 13)).toBe(true);

    const timed = [
      {
        timeSec: 8,
        text: 'Let down and hanging around',
        words: [
          { timeSec: 8, text: 'Let' },
          { timeSec: 8.6, text: 'down' },
          { timeSec: 11.0, text: 'around' },
        ],
      },
      {
        timeSec: 21,
        text: 'Shell smashed, juices flowing',
        words: [
          { timeSec: 21, text: 'Shell' },
          { timeSec: 25.0, text: 'flowing' },
        ],
      },
    ];

    const display = buildDisplayLyricLines(timed, 36);
    expect(display).toHaveLength(5);
    // Intro instrumental starting at exact 0s
    expect(display[0]).toMatchObject({ timeSec: 0, text: '♪', isInstrumental: true });
    expect(display[1]).toMatchObject({ timeSec: 8, text: 'Let down and hanging around' });
    // Mid-song instrumental starts right after last word ends (11.0s + 1.15s = 12.15s)
    expect(display[2].isInstrumental).toBe(true);
    expect(display[2].text).toBe('♪');
    expect(display[2].timeSec).toBeCloseTo(12.15, 2);
    expect(display[3]).toMatchObject({ timeSec: 21, text: 'Shell smashed, juices flowing' });
    // Outro instrumental starts right after final vocal ends (25.0 + 1.15 = 26.15s)
    expect(display[4].isInstrumental).toBe(true);
    expect(display[4].timeSec).toBeCloseTo(26.15, 2);

    // Highlight accuracy down to the exact second
    expect(findActiveLyricIndex(display, 3)).toBe(0);
    expect(findActiveLyricIndex(display, 8)).toBe(1);
    expect(findActiveLyricIndex(display, 13)).toBe(2);
    expect(findActiveLyricIndex(display, 21)).toBe(3);
    expect(findActiveLyricIndex(display, 28)).toBe(4);
  });
});

describe('Queue & Discovery language, artist, and trend matching', () => {
  const indonesianSeed: Track = {
    id: '_N6vSc_mT6I',
    title: 'Tulus - Hati-Hati di Jalan (Official Lyric Video)',
    channelTitle: 'Tulus',
    thumbnailUrl: 'https://i.ytimg.com/vi/_N6vSc_mT6I/hqdefault.jpg',
    durationSec: 242,
    category: 'Indonesian Pop',
    language: 'id',
  };

  const englishSeed: Track = {
    id: 'yKNxeF4KMsY',
    title: 'Coldplay - Yellow (Official Video)',
    channelTitle: 'Coldplay',
    thumbnailUrl: 'https://i.ytimg.com/vi/yKNxeF4KMsY/hqdefault.jpg',
    durationSec: 272,
    category: 'Pop',
    language: 'en',
  };

  const mixedPool: Track[] = [
    {
      id: 'JGwWNGJdvx8',
      title: 'Ed Sheeran - Shape of You (Official Music Video)',
      channelTitle: 'Ed Sheeran',
      thumbnailUrl: 'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg',
      durationSec: 264,
      category: 'Pop',
      language: 'en',
      viewCount: 6200000000,
    },
    {
      id: 'uelHwf8o7_U',
      title: 'Eminem - Love The Way You Lie ft. Rihanna',
      channelTitle: 'EminemMusic',
      thumbnailUrl: 'https://i.ytimg.com/vi/uelHwf8o7_U/hqdefault.jpg',
      durationSec: 266,
      category: 'Hip-Hop & Rap',
      language: 'en',
    },
    {
      id: 'fT5PiiQ0VXg',
      title: 'Tulus - Interaksi (Official Lyric Video)',
      channelTitle: 'Tulus',
      thumbnailUrl: 'https://i.ytimg.com/vi/fT5PiiQ0VXg/hqdefault.jpg',
      durationSec: 202,
      category: 'Indonesian Pop',
      language: 'id',
      viewCount: 85000000,
    },
    {
      id: 'idTrend0001',
      title: 'Mahalini - Sial (Official Music Video)',
      channelTitle: 'Hits Records',
      thumbnailUrl: 'https://i.ytimg.com/vi/idTrend0001/hqdefault.jpg',
      durationSec: 243,
      category: 'Indonesian Pop',
      language: 'id',
      viewCount: 240000000,
      publishedAt: '2026-11-20T00:00:00Z',
    },
    {
      id: 'enPop000001',
      title: 'Coldplay - Fix You (Official Video)',
      channelTitle: 'Coldplay',
      thumbnailUrl: 'https://i.ytimg.com/vi/enPop000001/hqdefault.jpg',
      durationSec: 294,
      category: 'Pop',
      language: 'en',
      viewCount: 540000000,
    },
    {
      id: 'enMood00002',
      title: 'Keane - Somewhere Only We Know (Official Music Video)',
      channelTitle: 'Keane',
      thumbnailUrl: 'https://i.ytimg.com/vi/enMood00002/hqdefault.jpg',
      durationSec: 237,
      category: 'Pop',
      language: 'en',
      viewCount: 820000000,
    },
  ];

  it('infers Indonesian vs English languages accurately', () => {
    expect(inferTrackLanguage(indonesianSeed)).toBe('id');
    expect(inferTrackLanguage(englishSeed)).toBe('en');
    expect(
      inferTrackLanguage({
        title: 'Bernadya - Satu Bulan',
        channelTitle: 'Juni Records',
      }),
    ).toBe('id');
  });

  it('fills queue with same artist and matching-language tracks without stale repeats', () => {
    const idQueue = buildRecommendedQueueTracks(indonesianSeed, mixedPool, 4, {
      strictLanguage: true,
      legacySeedIds: ['JGwWNGJdvx8', 'uelHwf8o7_U'],
    });

    expect(idQueue.length).toBeGreaterThanOrEqual(2);
    expect(idQueue[0].id).toBe('fT5PiiQ0VXg'); // Same artist (Tulus) first
    expect(idQueue.every((t) => inferTrackLanguage(t) === 'id')).toBe(true);
    expect(idQueue.some((t) => t.id === 'JGwWNGJdvx8' || t.id === 'uelHwf8o7_U')).toBe(false);

    const enQueue = buildRecommendedQueueTracks(englishSeed, mixedPool, 4, {
      strictLanguage: true,
      excludeIds: ['JGwWNGJdvx8'],
      legacySeedIds: ['JGwWNGJdvx8', 'uelHwf8o7_U'],
    });

    expect(enQueue[0].id).toBe('enPop000001'); // Coldplay - Fix You first
    expect(enQueue.some((t) => t.id === 'JGwWNGJdvx8')).toBe(false);
    expect(enQueue.every((t) => inferTrackLanguage(t) === 'en')).toBe(true);
  });

  it('separates Top Charts cleanly by ID vs US region and corrects Tulus ID', () => {
    const idCharts = buildTopChartsList([], [...CURATED_GLOBAL_TRACKS, ...RELATED_MOOD_POOL], 'ID');
    expect(idCharts.some((t) => t.id === '_N6vSc_mT6I')).toBe(true);
    expect(idCharts.some((t) => t.id === 'cH4E_t3m3xM')).toBe(false);
    expect(idCharts.every((t) => (t.category ?? '').startsWith('Indonesian'))).toBe(true);

    const usCharts = buildTopChartsList([], [...CURATED_GLOBAL_TRACKS, ...RELATED_MOOD_POOL], 'US');
    expect(usCharts.length).toBeGreaterThan(0);
    expect(usCharts.some((t) => t.id === '_N6vSc_mT6I')).toBe(false);
  });
});
