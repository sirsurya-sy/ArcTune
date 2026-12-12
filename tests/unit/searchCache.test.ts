import { beforeEach, describe, expect, it } from 'vitest';
import type { Track } from '@/types/music';
import {
  CLIENT_SEARCH_CACHE_TTL_MS,
  SEARCH_CACHE_STORAGE_KEY,
  getAllCachedSearchTracks,
  getCachedSearchTracks,
  saveCachedSearchTracks,
} from '@/lib/search/searchCache';

const SAMPLE_TRACK: Track = {
  id: '4NRXx6U8ABQ',
  title: 'The Weeknd - Blinding Lights',
  channelTitle: 'TheWeekndVEVO',
  thumbnailUrl: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg',
  durationSec: 202,
};

describe('client searchCache persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores and retrieves normalized search queries and exposes pooled cached tracks', () => {
    saveCachedSearchTracks('  Blinding   Lights ', [SAMPLE_TRACK]);

    expect(getCachedSearchTracks('blinding lights')).toEqual([SAMPLE_TRACK]);
    expect(getAllCachedSearchTracks()).toEqual([SAMPLE_TRACK]);
  });

  it('drops expired entries and recovers safely from malformed JSON', () => {
    localStorage.setItem(
      SEARCH_CACHE_STORAGE_KEY,
      JSON.stringify({
        'old song': {
          tracks: [SAMPLE_TRACK],
          savedAt: Date.now() - CLIENT_SEARCH_CACHE_TTL_MS - 1000,
        },
      }),
    );
    expect(getCachedSearchTracks('old song')).toBeNull();

    localStorage.setItem(SEARCH_CACHE_STORAGE_KEY, '{corrupt');
    expect(getCachedSearchTracks('anything')).toBeNull();
    expect(getAllCachedSearchTracks()).toEqual([]);
  });
});
