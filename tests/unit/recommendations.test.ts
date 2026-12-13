import { describe, expect, it } from 'vitest';
import type { Track } from '@/types/music';
import {
  buildRecommendedQueueTracks,
  extractSongIdentity,
  filterAndRankSearchTracks,
  isSameUnderlyingSong,
} from '@/lib/music/recommendations';
import { RELATED_MOOD_POOL } from '@/lib/youtube/seeds';

const HANNAH_OFFICIAL: Track = {
  id: 'rexHannah01',
  title: 'Rex Orange County - Hannah Montana (Official Video)',
  channelTitle: 'Rex Orange County',
  thumbnailUrl: 'https://i.ytimg.com/vi/rexHannah01/hqdefault.jpg',
  durationSec: 214,
};

const HANNAH_LYRICS_FAN: Track = {
  id: 'rexHannah02',
  title: 'Rex Orange County "Hannah Montana" Official Lyrics',
  channelTitle: 'Genius',
  thumbnailUrl: 'https://i.ytimg.com/vi/rexHannah02/hqdefault.jpg',
  durationSec: 231,
};

const HANNAH_7CLOUDS: Track = {
  id: 'rexHannah03',
  title: 'Rex Orange County - Hannah Montana (Lyrics)',
  channelTitle: '7clouds',
  thumbnailUrl: 'https://i.ytimg.com/vi/rexHannah03/hqdefault.jpg',
  durationSec: 214,
};

const HANNAH_ALT_CH: Track = {
  id: 'rexHannah04',
  title: 'Rex Orange County - Hannah Montana (Audio)',
  channelTitle: 'Mr. Orange County',
  thumbnailUrl: 'https://i.ytimg.com/vi/rexHannah04/hqdefault.jpg',
  durationSec: 184,
};

describe('recommendations & accurate search filtering', () => {
  it('detects duplicate versions of the exact same song across channels and brackets', () => {
    const id1 = extractSongIdentity(HANNAH_OFFICIAL.title, HANNAH_OFFICIAL.channelTitle);
    const id2 = extractSongIdentity(HANNAH_7CLOUDS.title, HANNAH_7CLOUDS.channelTitle);

    expect(id1.coreTitle).toBe('hannah montana');
    expect(id2.coreTitle).toBe('hannah montana');
    expect(isSameUnderlyingSong(HANNAH_OFFICIAL, HANNAH_LYRICS_FAN)).toBe(true);
    expect(isSameUnderlyingSong(HANNAH_OFFICIAL, HANNAH_7CLOUDS)).toBe(true);
    expect(isSameUnderlyingSong(HANNAH_OFFICIAL, HANNAH_ALT_CH)).toBe(true);
  });

  it('populates Up Next with mood/genre-matched tracks and zero duplicate same-song entries', () => {
    const dirtySearchResults = [
      HANNAH_OFFICIAL,
      HANNAH_LYRICS_FAN,
      HANNAH_7CLOUDS,
      HANNAH_ALT_CH,
      ...RELATED_MOOD_POOL,
    ];

    const queue = buildRecommendedQueueTracks(HANNAH_OFFICIAL, dirtySearchResults, 10);

    expect(queue.length).toBeGreaterThanOrEqual(6);
    for (const item of queue) {
      expect(isSameUnderlyingSong(HANNAH_OFFICIAL, item)).toBe(false);
    }
    // Should include Indie & Chill tracks ahead of unrelated rock
    const topCategories = queue.slice(0, 4).map((t) => t.category);
    expect(topCategories).toContain('Indie & Chill');
  });

  it('filters out non-music spam and ranks exact track matches highest without duplicates', () => {
    const noisyPool: Track[] = [
      {
        id: 'spam0000001',
        title: 'Rex Orange County Hannah Montana Reaction & Breakdown Review',
        channelTitle: 'Random Reactor',
        thumbnailUrl: 'https://i.ytimg.com/vi/spam0000001/hqdefault.jpg',
        durationSec: 600,
      },
      HANNAH_7CLOUDS,
      HANNAH_OFFICIAL,
      {
        id: 'rexBest0001',
        title: 'Rex Orange County - Best Friend (Official Audio)',
        channelTitle: 'Rex Orange County',
        thumbnailUrl: 'https://i.ytimg.com/vi/rexBest0001/hqdefault.jpg',
        durationSec: 260,
      },
    ];

    const ranked = filterAndRankSearchTracks('Rex Orange County Hannah Montana', noisyPool, 10);
    expect(ranked.map((t) => t.id)).toContain('rexHannah01');
    expect(ranked.map((t) => t.id)).not.toContain('spam0000001');
    expect(ranked.filter((t) => t.title.toLowerCase().includes('hannah montana'))).toHaveLength(1);
    expect(ranked[0]?.id).toBe('rexHannah01');
    expect(ranked[0]?.fallbackIds).toEqual(['rexHannah03']);
  });

  it('prefers Topic / Official Audio over Official Music Video for standard song queries and stores alternates as fallbacks', () => {
    const akonMv: Track = {
      id: 'JWA5hJl4Dv0',
      title: "Akon - Don't Matter (Official Music Video)",
      channelTitle: 'AkonVEVO',
      thumbnailUrl: 'https://i.ytimg.com/vi/JWA5hJl4Dv0/hqdefault.jpg',
      durationSec: 250,
    };
    const akonTopic: Track = {
      id: 'akonTopic01',
      title: "Don't Matter",
      channelTitle: 'Akon - Topic',
      thumbnailUrl: 'https://i.ytimg.com/vi/akonTopic01/hqdefault.jpg',
      durationSec: 294,
    };
    const akonAudio: Track = {
      id: 'akonAudio02',
      title: "Akon - Don't Matter (Official Audio)",
      channelTitle: 'Akon',
      thumbnailUrl: 'https://i.ytimg.com/vi/akonAudio02/hqdefault.jpg',
      durationSec: 294,
    };

    const standardRanked = filterAndRankSearchTracks(
      "Akon Don't Matter",
      [akonMv, akonTopic, akonAudio],
      10,
    );
    expect(standardRanked).toHaveLength(1);
    expect(standardRanked[0]?.id).not.toBe(akonMv.id);
    expect(standardRanked[0]?.fallbackIds).toContain(akonMv.id);

    const videoRanked = filterAndRankSearchTracks(
      "Akon Don't Matter official music video",
      [akonTopic, akonMv],
      10,
    );
    expect(videoRanked).toHaveLength(1);
    expect(videoRanked[0]?.id).toBe(akonMv.id);
    expect(videoRanked[0]?.fallbackIds).toEqual(['akonTopic01']);
  });
});
