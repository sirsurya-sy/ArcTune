import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildApiUrl,
  getApiBaseUrl,
  getShareBaseUrl,
  getYouTubePlayerOrigin,
} from '@/lib/api/config';

describe('Desktop & static-export URL helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses relative paths on web when NEXT_PUBLIC_API_BASE_URL is unset', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');
    expect(getApiBaseUrl()).toBe('');
    expect(buildApiUrl('/api/youtube/discover?region=GLOBAL')).toBe(
      '/api/youtube/discover?region=GLOBAL',
    );
    expect(buildApiUrl('api/music/lyrics')).toBe('/api/music/lyrics');
  });

  it('prefixes API paths cleanly when NEXT_PUBLIC_API_BASE_URL is configured for desktop', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://arctune.vercel.app///');
    expect(getApiBaseUrl()).toBe('https://arctune.vercel.app');
    expect(buildApiUrl('/api/youtube/search?q=lofi')).toBe(
      'https://arctune.vercel.app/api/youtube/search?q=lofi',
    );
  });

  it('forces same-origin relative API paths when NEXT_PUBLIC_DESKTOP_PROXY is enabled', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://arctune-music.vercel.app');
    vi.stubEnv('NEXT_PUBLIC_DESKTOP_PROXY', '1');
    expect(getApiBaseUrl()).toBe('');
    expect(buildApiUrl('/api/youtube/discover?region=GLOBAL')).toBe(
      '/api/youtube/discover?region=GLOBAL',
    );
  });

  it('prefers NEXT_PUBLIC_SHARE_BASE_URL over local desktop origin when sharing playlists', () => {
    vi.stubEnv('NEXT_PUBLIC_SHARE_BASE_URL', 'https://arctune.vercel.app/');
    vi.stubGlobal('window', {
      location: {
        protocol: 'http:',
        hostname: '127.0.0.1',
        origin: 'http://127.0.0.1:43210',
      },
    });
    expect(getShareBaseUrl()).toBe('https://arctune.vercel.app');
  });

  it('omits custom tauri.localhost origins from YouTube playerVars while keeping standard HTTP(S) origins', () => {
    vi.stubGlobal('window', {
      location: {
        protocol: 'http:',
        hostname: 'tauri.localhost',
        origin: 'http://tauri.localhost',
      },
    });
    expect(getYouTubePlayerOrigin()).toBeUndefined();

    vi.stubGlobal('window', {
      location: {
        protocol: 'http:',
        hostname: '127.0.0.1',
        origin: 'http://127.0.0.1:1420',
      },
    });
    expect(getYouTubePlayerOrigin()).toBe('http://127.0.0.1:1420');
  });
});
