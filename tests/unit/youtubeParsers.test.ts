import { describe, expect, it } from 'vitest';
import {
  buildYouTubeThumbnailUrl,
  extractYouTubePlaylistId,
  extractYouTubeVideoId,
  formatDuration,
  normalizeSearchQuery,
  parseIsoDurationToSec,
} from '@/lib/youtube/parsers';
import { CURATED_GLOBAL_TRACKS, CURATED_SHELVES } from '@/lib/youtube/seeds';

describe('YouTube parsers and helpers', () => {
  it('extracts video IDs from watch, youtu.be, music, shorts, embed, and raw IDs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractYouTubeVideoId('https://youtu.be/jfKfPfyJRdk?si=share123')).toBe('jfKfPfyJRdk');
    expect(
      extractYouTubeVideoId('https://music.youtube.com/watch?v=5qap5aO4i9A&list=RDAMVM5qap5aO4i9A'),
    ).toBe('5qap5aO4i9A');
    expect(extractYouTubeVideoId('https://youtube.com/shorts/aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://m.youtube.com/embed/M7lc1UVf-VE')).toBe('M7lc1UVf-VE');
    expect(extractYouTubeVideoId('kXYiU_JCYtU')).toBe('kXYiU_JCYtU');
  });

  it('rejects non-YouTube URLs and malformed IDs', () => {
    expect(extractYouTubeVideoId('https://vimeo.com/12345678901')).toBeNull();
    expect(extractYouTubeVideoId('not a url')).toBeNull();
    expect(extractYouTubeVideoId('short')).toBeNull();
  });

  it('extracts YouTube playlist IDs from playlist and watch URLs', () => {
    expect(
      extractYouTubePlaylistId(
        'https://www.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
      ),
    ).toBe('PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI');
    expect(
      extractYouTubePlaylistId(
        'https://music.youtube.com/watch?v=5qap5aO4i9A&list=PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i',
      ),
    ).toBe('PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i');
    expect(extractYouTubePlaylistId('https://example.com/?list=PL1234567890')).toBeNull();
  });

  it('parses ISO 8601 durations accurately', () => {
    expect(parseIsoDurationToSec('PT3M45S')).toBe(225);
    expect(parseIsoDurationToSec('PT1H2M5S')).toBe(3725);
    expect(parseIsoDurationToSec('PT45S')).toBe(45);
    expect(parseIsoDurationToSec('PT4M')).toBe(240);
    expect(parseIsoDurationToSec('INVALID')).toBe(0);
  });

  it('formats durations and normalizes queries cleanly', () => {
    expect(formatDuration(225)).toBe('3:45');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(0)).toBe('--:--');
    expect(normalizeSearchQuery('  Daft   Punk  Instant Crush  ')).toBe('daft punk instant crush');
    expect(buildYouTubeThumbnailUrl('dQw4w9WgXcQ')).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );
  });

  it('provides valid Global curated seed tracks and shelves for zero-key fallback', () => {
    expect(CURATED_GLOBAL_TRACKS.length).toBeGreaterThanOrEqual(8);
    expect(CURATED_SHELVES.length).toBeGreaterThanOrEqual(3);
    for (const track of CURATED_GLOBAL_TRACKS) {
      expect(track.id).toMatch(/^[a-zA-Z0-9_-]{11}$/);
      expect(track.title.length).toBeGreaterThan(0);
      expect(track.channelTitle.length).toBeGreaterThan(0);
      expect(track.durationSec).toBeGreaterThanOrEqual(0);
      expect(track.thumbnailUrl).toContain('i.ytimg.com');
    }
  });
});
