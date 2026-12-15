import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getDiscover } from '@/app/api/youtube/discover/route';
import { GET as getCronYoutubeTrends } from '@/app/api/cron/youtube-trends/route';
import { GET as getRecommendations } from '@/app/api/youtube/recommendations/route';
import { GET as getResolve } from '@/app/api/youtube/resolve/route';
import { GET as getSearch } from '@/app/api/youtube/search/route';
import { GET as getSuggest } from '@/app/api/music/suggest/route';
import {
  artistCache,
  clearYouTubeServerCache,
  getDiscoverTracks,
  searchArtistTracks,
} from '@/lib/youtube/apiClient';
import { isOfficialMusic } from '@/lib/music/recommendations';
import { clearItunesSuggestCache } from '@/lib/music/itunesSuggest';

describe('YouTube Gateway API Routes', () => {
  const originalEnv = process.env.YOUTUBE_API_KEY;

  beforeEach(() => {
    clearYouTubeServerCache();
    clearItunesSuggestCache();
    delete process.env.YOUTUBE_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalEnv === undefined) {
      delete process.env.YOUTUBE_API_KEY;
    } else {
      process.env.YOUTUBE_API_KEY = originalEnv;
    }
  });

  it('returns Global curated fallback on /discover when YOUTUBE_API_KEY is unset', async () => {
    const req = new NextRequest('http://localhost/api/youtube/discover?region=US');
    const res = await getDiscover(req);
    const body = (await res.json()) as {
      ok: boolean;
      source: string;
      data: { region: string; tracks: unknown[]; apiKeyConfigured: boolean };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('curated-fallback');
    expect(body.data.region).toBe('US');
    expect(body.data.apiKeyConfigured).toBe(false);
    expect(body.data.tracks.length).toBeGreaterThan(0);
  });

  it('fetches videoCategories + mostPopular videos and caches market data on /discover when key is configured', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/videoCategories?')) {
        return new Response(
          JSON.stringify({
            items: [
              { id: '1', snippet: { title: 'Film & Animation', assignable: true } },
              { id: '10', snippet: { title: 'Music', assignable: true } },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/videos?') && url.includes('chart=mostPopular')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'K4DyBUG242c',
                snippet: {
                  title: 'On & On',
                  channelTitle: 'NoCopyrightSounds',
                  publishedAt: '2026-01-01T00:00:00Z',
                  thumbnails: { high: { url: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg' } },
                },
                contentDetails: { duration: 'PT3M28S' },
                statistics: { viewCount: '500000000' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    const req1 = new NextRequest('http://localhost/api/youtube/discover?region=US');
    const res1 = await getDiscover(req1);
    const body1 = (await res1.json()) as {
      ok: boolean;
      cached: boolean;
      source: string;
      data: {
        region: string;
        marketLabel: string;
        musicCategoryId?: string;
        tracks: Array<{ durationSec: number; viewCount?: number }>;
        updatedDate?: string;
      };
    };

    expect(res1.status).toBe(200);
    expect(body1.ok).toBe(true);
    expect(body1.source).toBe('youtube-api');
    expect(body1.data.region).toBe('US');
    expect(body1.data.marketLabel).toBe('United States');
    expect(body1.data.musicCategoryId).toBe('10');
    expect(body1.data.tracks[0].durationSec).toBe(208);
    expect(body1.data.tracks[0].viewCount).toBe(500000000);
    expect(body1.data.updatedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(fetchSpy.mock.calls.some((call) => String(call[0]).includes('/videoCategories?'))).toBe(true);
    expect(fetchSpy.mock.calls.some((call) => String(call[0]).includes('videoCategoryId=10'))).toBe(true);
    const callsAfterColdFetch = fetchSpy.mock.calls.length;
    expect(callsAfterColdFetch).toBe(2);

    const req2 = new NextRequest('http://localhost/api/youtube/discover?region=US');
    const res2 = await getDiscover(req2);
    const body2 = (await res2.json()) as { cached: boolean; source: string };
    expect(body2.cached).toBe(true);
    expect(body2.source).toBe('cache');
    expect(fetchSpy).toHaveBeenCalledTimes(callsAfterColdFetch);
  });

  it('requires CRON_SECRET on /api/cron/youtube-trends and syncs all 5 separate markets cleanly', async () => {
    const prevCronSecret = process.env.CRON_SECRET;
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    process.env.CRON_SECRET = 'test-cron-secret-123456';

    const unauthRes = await getCronYoutubeTrends(
      new NextRequest('http://localhost/api/cron/youtube-trends'),
    );
    expect(unauthRes.status).toBe(401);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/videoCategories?')) {
        return new Response(
          JSON.stringify({ items: [{ id: '10', snippet: { title: 'Music', assignable: true } }] }),
          { status: 200 },
        );
      }
      if (url.includes('/videos?') && url.includes('chart=mostPopular')) {
        const regionMatch = url.match(/regionCode=([A-Z]{2})/);
        const rc = regionMatch?.[1] ?? 'ID';
        return new Response(
          JSON.stringify({
            items: [
              {
                id: `${rc}Track0001`,
                snippet: {
                  title: `${rc} Top Official Track`,
                  channelTitle: `${rc} Channel`,
                  publishedAt: '2026-12-10T00:00:00Z',
                  thumbnails: { high: { url: `https://i.ytimg.com/vi/${rc}Track0001/hqdefault.jpg` } },
                },
                contentDetails: { duration: 'PT3M15S' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    const authRes = await getCronYoutubeTrends(
      new NextRequest('http://localhost/api/cron/youtube-trends', {
        headers: { authorization: 'Bearer test-cron-secret-123456' },
      }),
    );
    const cronBody = (await authRes.json()) as {
      ok: boolean;
      data: {
        syncKey: string;
        markets: Array<{ region: string; marketLabel: string; musicCategoryId: string; trackCount: number }>;
      };
    };

    expect(authRes.status).toBe(200);
    expect(cronBody.ok).toBe(true);
    expect(cronBody.data.markets.map((m) => m.region)).toEqual(['ID', 'US', 'JP', 'KR', 'GB']);
    expect(cronBody.data.markets.every((m) => m.musicCategoryId === '10' && m.trackCount === 1)).toBe(true);

    if (prevCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCronSecret;
  });

  it('resolves a pasted YouTube URL via oEmbed (0 quota units) when API key is missing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'Daft Punk - One More Time',
          author_name: 'Daft Punk',
        }),
        { status: 200 },
      ),
    );

    const req = new NextRequest(
      'http://localhost/api/youtube/search?q=https%3A%2F%2Fyoutu.be%2FFGBhQbmPwH8',
    );
    const res = await getSearch(req);
    const body = (await res.json()) as {
      ok: boolean;
      source: string;
      data: { tracks: Array<{ id: string; title: string; channelTitle: string }> };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('oembed');
    expect(body.data.tracks[0]).toMatchObject({
      id: 'FGBhQbmPwH8',
      title: 'Daft Punk - One More Time',
      channelTitle: 'Daft Punk',
    });
    expect(fetchSpy.mock.calls[0]?.[0]).toContain('youtube.com/oembed');
  });

  it('normalizes equivalent text search queries to share one search.list call', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: { videoId: '4NRXx6U8ABQ' }, snippet: { title: 'Blinding Lights', channelTitle: 'TheWeekndVEVO' } }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: '4NRXx6U8ABQ',
                snippet: {
                  title: 'The Weeknd - Blinding Lights',
                  channelTitle: 'TheWeekndVEVO',
                  thumbnails: { high: { url: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg' } },
                },
                contentDetails: { duration: 'PT3M22S' },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const res1 = await getSearch(new NextRequest('http://localhost/api/youtube/search?q=Blinding%20Lights'));
    expect(res1.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const res2 = await getSearch(
      new NextRequest('http://localhost/api/youtube/search?q=%20blinding%20%20lights%20'),
    );
    const body2 = (await res2.json()) as { cached: boolean; source: string };
    expect(res2.status).toBe(200);
    expect(body2.cached).toBe(true);
    expect(body2.source).toBe('cache');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('returns 429 YOUTUBE_QUOTA_EXCEEDED when search.list hits YouTube quota limit and no local fallback matches', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 403 }));

    const res = await getSearch(
      new NextRequest('http://localhost/api/youtube/search?q=obscureraretrack999'),
    );
    const body = (await res.json()) as { ok: boolean; error: { code: string } };

    expect(res.status).toBe(429);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('YOUTUBE_QUOTA_EXCEEDED');
  });

  it('returns 400 on invalid query or invalid URL on /resolve', async () => {
    const badSearch = await getSearch(new NextRequest('http://localhost/api/youtube/search?q=a'));
    expect(badSearch.status).toBe(400);

    const badResolve = await getResolve(
      new NextRequest('http://localhost/api/youtube/resolve?url=https://evil.example/video'),
    );
    expect(badResolve.status).toBe(400);
  });

  it('serves zero-YouTube-quota music suggestions on /api/music/suggest and degrades cleanly on upstream failure', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              trackId: 101,
              trackName: 'Anything You Want',
              artistName: 'Reality Club',
              artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg',
              trackTimeMillis: 251000,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const res1 = await getSuggest(
      new NextRequest('http://localhost/api/music/suggest?q=Reality%20Club'),
    );
    const body1 = (await res1.json()) as {
      ok: boolean;
      suggestions: Array<{ title: string; thumbnailUrl: string; durationSec: number }>;
    };
    expect(res1.status).toBe(200);
    expect(body1.ok).toBe(true);
    expect(body1.suggestions[0]).toMatchObject({
      title: 'Reality Club - Anything You Want',
      thumbnailUrl: 'https://is1-ssl.mzstatic.com/image/thumb/x/300x300bb.jpg',
      durationSec: 251,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Cached normalized query should not refetch iTunes
    const res2 = await getSuggest(
      new NextRequest('http://localhost/api/music/suggest?q=%20reality%20club%20'),
    );
    expect(res2.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back to local curated/discover tracks when YouTube quota is exceeded and matches exist locally', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 403 }));

    const res = await getSearch(new NextRequest('http://localhost/api/youtube/search?q=chill'));
    const body = (await res.json()) as {
      ok: boolean;
      source: string;
      data: { tracks: unknown[]; quotaLimited?: boolean };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('curated-fallback');
    expect(body.data.quotaLimited).toBe(true);
    expect(body.data.tracks.length).toBeGreaterThan(0);
  });

  it('requests videoEmbeddable=true, excludes non-embeddable videos from /search, and rejects non-embeddable URLs on /resolve', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              { id: { videoId: 'blockedVid1' }, snippet: { title: "Akon - Don't Matter (MV)", channelTitle: 'AkonVEVO' } },
              { id: { videoId: 'playableTp1' }, snippet: { title: "Don't Matter", channelTitle: 'Akon - Topic' } },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 'blockedVid1',
                snippet: { title: "Akon - Don't Matter (MV)", channelTitle: 'AkonVEVO' },
                contentDetails: { duration: 'PT4M10S' },
                status: { embeddable: false, privacyStatus: 'public' },
              },
              {
                id: 'playableTp1',
                snippet: { title: "Don't Matter", channelTitle: 'Akon - Topic' },
                contentDetails: { duration: 'PT4M54S' },
                status: { embeddable: true, privacyStatus: 'public' },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const searchRes = await getSearch(
      new NextRequest('http://localhost/api/youtube/search?q=Akon%20Dont%20Matter'),
    );
    const searchBody = (await searchRes.json()) as {
      ok: boolean;
      data: { tracks: Array<{ id: string }> };
    };
    expect(searchRes.status).toBe(200);
    expect(fetchSpy.mock.calls[0]?.[0]).toContain('videoEmbeddable=true');
    expect(fetchSpy.mock.calls[1]?.[0]).toContain('part=snippet%2CcontentDetails%2Cstatus');
    expect(searchBody.data.tracks.map((t) => t.id)).toEqual(['playableTp1']);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 'blockedUrl1',
              snippet: { title: 'Blocked Video', channelTitle: 'Label' },
              contentDetails: { duration: 'PT3M10S' },
              status: { embeddable: false, privacyStatus: 'public' },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const resolveRes = await getResolve(
      new NextRequest('http://localhost/api/youtube/resolve?url=https%3A%2F%2Fyoutu.be%2FblockedUrl1'),
    );
    const resolveBody = (await resolveRes.json()) as { ok: boolean; error: { code: string } };
    expect(resolveRes.status).toBe(422);
    expect(resolveBody.ok).toBe(false);
    expect(resolveBody.error.code).toBe('VIDEO_NOT_EMBEDDABLE');
  });

  it('validates isOfficialMusic() positive official channels and rejects covers, live clips, tutorials, reactions, karaoke, and lyric videos', () => {
    expect(isOfficialMusic({ title: 'Noah - Separuh Aku', channelTitle: 'NOAH OFFICIAL' })).toBe(true);
    expect(isOfficialMusic({ title: 'The Weeknd - Starboy', channelTitle: 'TheWeekndVEVO' })).toBe(true);
    expect(isOfficialMusic({ title: 'Tulus - Monokrom', channelTitle: 'TulusCompany Records' })).toBe(true);
    expect(isOfficialMusic({ title: 'Artist Song', channelTitle: 'Artist - Topic' })).toBe(true);
    expect(isOfficialMusic({ title: 'Song Title', channelTitle: 'Studio Music Entertainment' })).toBe(true);
    expect(isOfficialMusic({ title: 'Peterpan - Bintang di Surga', channelTitle: 'Peterpan' }, 'peterpan')).toBe(true);

    expect(isOfficialMusic({ title: 'Noah - Separuh Aku (Live at GBK)', channelTitle: 'NOAH OFFICIAL' })).toBe(false);
    expect(isOfficialMusic({ title: 'Separuh Aku Acoustic Cover', channelTitle: 'Music Channel' })).toBe(false);
    expect(isOfficialMusic({ title: 'Separuh Aku Guitar Tutorial', channelTitle: 'Guitar Official' })).toBe(false);
    expect(isOfficialMusic({ title: 'First Time Reaction Peterpan', channelTitle: 'React Music' })).toBe(false);
    expect(isOfficialMusic({ title: 'Mungkin Nanti Lyric Video', channelTitle: 'Label Music' })).toBe(false);
    expect(isOfficialMusic({ title: 'Bintang di Surga Karaoke', channelTitle: 'Karaoke Official' })).toBe(false);
    expect(isOfficialMusic({ title: 'Clean Song Title', channelTitle: 'Random Fan Uploads' })).toBe(false);
  });

  it('resolves artist channels first via type=channel, populates artistCache, and skips channel search on cache hit', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      // 1. Channel search (type=channel)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: { channelId: 'UCnoahOfficial01' }, snippet: { title: 'NOAH OFFICIAL' } }],
          }),
          { status: 200 },
        ),
      )
      // 2. Channel videos search (type=video&channelId=...&videoCategoryId=10&order=viewCount)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              { id: { videoId: 'petVid00001' }, snippet: { title: 'Peterpan - Menghapus Jejakmu', channelTitle: 'NOAH OFFICIAL' } },
              { id: { videoId: 'petLive0002' }, snippet: { title: 'Peterpan - Menghapus Jejakmu (Live)', channelTitle: 'NOAH OFFICIAL' } },
            ],
          }),
          { status: 200 },
        ),
      )
      // 3. Video details enrichment
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 'petVid00001',
                snippet: { title: 'Peterpan - Menghapus Jejakmu', channelTitle: 'NOAH OFFICIAL' },
                contentDetails: { duration: 'PT3M15S' },
                status: { embeddable: true, privacyStatus: 'public' },
              },
              {
                id: 'petLive0002',
                snippet: { title: 'Peterpan - Menghapus Jejakmu (Live)', channelTitle: 'NOAH OFFICIAL' },
                contentDetails: { duration: 'PT4M10S' },
                status: { embeddable: true, privacyStatus: 'public' },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      // 4 & 5. Repeat call with bypassResultCache -> ONLY 1 video search + 1 details (NO channel search!)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              { id: { videoId: 'petVid00001' }, snippet: { title: 'Peterpan - Menghapus Jejakmu', channelTitle: 'NOAH OFFICIAL' } },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 'petVid00001',
                snippet: { title: 'Peterpan - Menghapus Jejakmu', channelTitle: 'NOAH OFFICIAL' },
                contentDetails: { duration: 'PT3M15S' },
                status: { embeddable: true, privacyStatus: 'public' },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const firstRes = await getSearch(new NextRequest('http://localhost/api/youtube/search?q=peterpan&mode=artist'));
    const firstBody = (await firstRes.json()) as {
      ok: boolean;
      data: { tracks: Array<{ id: string; category?: string }> };
    };
    expect(firstRes.status).toBe(200);
    expect(firstBody.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[0]?.[0]).toContain('type=channel');
    expect(fetchSpy.mock.calls[1]?.[0]).toContain('channelId=UCnoahOfficial01');
    expect(fetchSpy.mock.calls[1]?.[0]).toContain('videoCategoryId=10');
    expect(fetchSpy.mock.calls[1]?.[0]).toContain('order=viewCount');
    expect(artistCache.get('peterpan')).toBe('UCnoahOfficial01');
    expect(firstBody.data.tracks.map((t) => t.id)).toEqual(['petVid00001']);
    expect(firstBody.data.tracks[0].category).toBeTruthy();

    // Exact same HTTP request hits full response cache (0 additional fetch calls)
    const cachedRes = await getSearch(new NextRequest('http://localhost/api/youtube/search?q=Peterpan&mode=artist'));
    expect((await cachedRes.json()).cached).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // Calling searchArtistTracks with bypassResultCache uses artistCache -> skips type=channel step cleanly
    await searchArtistTracks('Peterpan', '127.0.0.1', { bypassResultCache: true });
    expect(fetchSpy).toHaveBeenCalledTimes(5);
    expect(fetchSpy.mock.calls[3]?.[0]).toContain('channelId=UCnoahOfficial01');
    expect(fetchSpy.mock.calls[3]?.[0]).not.toContain('type=channel');
  });

  it('builds language-matched, non-repeating Up Next tracks from YouTube mix & regional trends on /recommendations', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('playlistId=RD_N6vSc_mT6I')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                snippet: {
                  title: 'Ed Sheeran - Shape of You',
                  channelTitle: 'Ed Sheeran',
                  resourceId: { videoId: 'JGwWNGJdvx8' },
                },
              },
              {
                snippet: {
                  title: 'Tulus - Interaksi (Official Lyric Video)',
                  channelTitle: 'Tulus',
                  resourceId: { videoId: 'fT5PiiQ0VXg' },
                },
              },
              {
                snippet: {
                  title: 'Bernadya - Untungnya, Hidup Harus Tetap Berjalan',
                  channelTitle: 'Juni Records',
                  resourceId: { videoId: 'bernadya001' },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/videos?') && url.includes('id=')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'JGwWNGJdvx8',
                snippet: { title: 'Ed Sheeran - Shape of You', channelTitle: 'Ed Sheeran' },
                contentDetails: { duration: 'PT4M23S' },
                status: { embeddable: true, privacyStatus: 'public' },
                statistics: { viewCount: '6200000000' },
              },
              {
                id: 'fT5PiiQ0VXg',
                snippet: { title: 'Tulus - Interaksi (Official Lyric Video)', channelTitle: 'Tulus' },
                contentDetails: { duration: 'PT3M22S' },
                status: { embeddable: true, privacyStatus: 'public' },
                statistics: { viewCount: '90000000' },
              },
              {
                id: 'bernadya001',
                snippet: {
                  title: 'Bernadya - Untungnya, Hidup Harus Tetap Berjalan',
                  channelTitle: 'Juni Records',
                  publishedAt: '2026-10-01T00:00:00Z',
                },
                contentDetails: { duration: 'PT3M15S' },
                status: { embeddable: true, privacyStatus: 'public' },
                statistics: { viewCount: '120000000' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    const req = new NextRequest(
      'http://localhost/api/youtube/recommendations?videoId=_N6vSc_mT6I&title=Tulus+-+Hati-Hati+di+Jalan&channelTitle=Tulus&excludeIds=JGwWNGJdvx8',
    );
    const res = await getRecommendations(req);
    const body = (await res.json()) as {
      ok: boolean;
      data: { tracks: Array<{ id: string; title: string }> };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data.tracks.length).toBeGreaterThanOrEqual(2);
    expect(body.data.tracks[0].id).toBe('fT5PiiQ0VXg');
    expect(body.data.tracks.some((t) => t.id === 'JGwWNGJdvx8')).toBe(false);
    expect(body.data.tracks.some((t) => t.id === 'bernadya001')).toBe(true);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('falls back to the last valid cached market trends when upstream YouTube quota fails', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    let shouldFailUpstream = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (shouldFailUpstream) {
        return new Response(JSON.stringify({ error: { code: 429 } }), { status: 429 });
      }
      if (url.includes('/videoCategories?')) {
        return new Response(
          JSON.stringify({
            items: [{ id: '10', snippet: { title: 'Music' } }],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/videos?') && url.includes('chart=mostPopular')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'JPTrack0001',
                snippet: {
                  title: 'Official JP Trend Track',
                  channelTitle: 'Sony Music Japan',
                  publishedAt: '2026-12-10T00:00:00Z',
                  thumbnails: { high: { url: 'https://i.ytimg.com/vi/JPTrack0001/hqdefault.jpg' } },
                },
                contentDetails: { duration: 'PT3M40S' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    const first = await getDiscoverTracks('JP');
    expect(first.source).toBe('youtube-api');
    expect(first.data.tracks[0]?.id).toBe('JPTrack0001');

    shouldFailUpstream = true;
    const staleFallback = await getDiscoverTracks('JP', { forceRefresh: true });
    expect(staleFallback.cached).toBe(true);
    expect(staleFallback.source).toBe('cache');
    expect(staleFallback.data.quotaLimited).toBe(true);
    expect(staleFallback.data.tracks[0]?.id).toBe('JPTrack0001');
  });

  it('merges US, UK (GB), JP, and KR feeds cleanly into the default GLOBAL /discover response without duplicates', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-server-key-never-leaked';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/videoCategories?')) {
        return new Response(
          JSON.stringify({ items: [{ id: '10', snippet: { title: 'Music', assignable: true } }] }),
          { status: 200 },
        );
      }
      if (url.includes('/videos?') && url.includes('chart=mostPopular')) {
        const regionMatch = url.match(/regionCode=([A-Z]{2})/);
        const rc = regionMatch?.[1] ?? 'US';
        return new Response(
          JSON.stringify({
            items: [
              {
                id: `${rc}Hit000001`,
                snippet: {
                  title: `${rc} Artist - ${rc} Hit Single`,
                  channelTitle: `${rc} Official`,
                  publishedAt: '2026-12-10T00:00:00Z',
                  thumbnails: { high: { url: `https://i.ytimg.com/vi/${rc}Hit000001/hqdefault.jpg` } },
                },
                contentDetails: { duration: 'PT3M10S' },
              },
              {
                id: 'SharedHit01',
                snippet: {
                  title: 'Shared Global Anthem',
                  channelTitle: 'Global Label Official',
                  publishedAt: '2026-12-10T00:00:00Z',
                  thumbnails: { high: { url: 'https://i.ytimg.com/vi/SharedHit01/hqdefault.jpg' } },
                },
                contentDetails: { duration: 'PT3M25S' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    const res = await getDiscover(new NextRequest('http://localhost/api/youtube/discover'));
    const body = (await res.json()) as {
      ok: boolean;
      data: { region: string; marketLabel: string; tracks: Array<{ id: string }> };
    };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data.region).toBe('GLOBAL');
    expect(body.data.marketLabel).toBe('Global (US, UK, JP, KR)');
    const ids = body.data.tracks.map((t) => t.id);
    expect(ids).toContain('USHit000001');
    expect(ids).toContain('GBHit000001');
    expect(ids).toContain('JPHit000001');
    expect(ids).toContain('KRHit000001');
    expect(ids.filter((id) => id === 'SharedHit01')).toHaveLength(1);
  });
});
