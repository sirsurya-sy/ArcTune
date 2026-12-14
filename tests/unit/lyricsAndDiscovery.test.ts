import { describe, expect, it } from 'vitest';
import {
  buildTrackCredits,
  findActiveLyricIndex,
  parseLrcLines,
} from '@/lib/music/lyrics';
import {
  buildFollowingFeedTracks,
  buildMadeForYouMixes,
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
      '[00:12.50]First line\n[00:18.00][01:05.25]Chorus line\n[00:25.00]Third line',
    );
    expect(parsed.map((l) => l.timeSec)).toEqual([12.5, 18, 25, 65.25]);
    expect(findActiveLyricIndex(parsed, 14)).toBe(0);
    expect(findActiveLyricIndex(parsed, 18.1)).toBe(1);
    expect(findActiveLyricIndex(parsed, 66)).toBe(3);

    const credits = buildTrackCredits(
      'Wiz Khalifa - See You Again ft. Charlie Puth',
      'Wiz Khalifa Official',
    );
    expect(credits.mainArtist).toBe('Wiz Khalifa');
    expect(credits.entries.some((e) => e.name.includes('Charlie Puth'))).toBe(true);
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
});
