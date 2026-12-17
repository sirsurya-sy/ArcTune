import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getVersionRoute } from '@/app/api/version/route';
import {
  buildUpdateManifest,
  compareSemver,
  CURRENT_APP_VERSION,
  GITHUB_RELEASES_URL,
  isNewerVersion,
  parseChangelog,
  parseSemver,
  sanitizeTrustedReleaseUrl,
  validateUpdateManifest,
} from '@/lib/update/versionManifest';

describe('versionManifest & /api/version endpoint', () => {
  it('parses and compares SemVer strings accurately and rejects malformed inputs', () => {
    expect(parseSemver('v0.2.0')?.normalized).toBe('0.2.0');
    expect(parseSemver('1.4.2-beta.1')?.prerelease).toBe('beta.1');
    expect(parseSemver('invalid')).toBeNull();

    expect(compareSemver('0.2.0', '0.1.1')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0-rc.1')).toBe(1);
    expect(isNewerVersion('0.2.0', '0.1.1')).toBe(true);
    expect(isNewerVersion('0.1.1', '0.2.0')).toBe(false);
    expect(isNewerVersion('0.2.0', '0.2.0')).toBe(false);
    expect(isNewerVersion('not-a-ver', '0.2.0')).toBe(false);
  });

  it('parses CHANGELOG.md entries cleanly and strips unsafe markup', () => {
    const sample = `
# Changelog

## [0.3.0] - 2026-12-20

### Category
MINOR — Discovery Refresh

### Summary
Adds offline queue sync and faster artist loading.

### Features
- Added <script>alert(1)</script> safe plain-text sync
- Faster Light Mode contrast transitions
`;
    const entries = parseChangelog(sample);
    expect(entries).toHaveLength(1);
    expect(entries[0].version).toBe('0.3.0');
    expect(entries[0].releaseDate).toBe('2026-12-20');
    expect(entries[0].summary).toBe('Adds offline queue sync and faster artist loading.');
    expect(entries[0].notes[0]).toBe('Added scriptalert(1)/script safe plain-text sync');

    const manifest = buildUpdateManifest({
      changelogMarkdown: sample,
      latestVersion: '0.3.0',
      clientCurrentVersion: '0.2.0',
    });
    expect(manifest.updateAvailable).toBe(true);
    expect(manifest.releaseNotes).toHaveLength(2);
  });

  it('validates untrusted manifest payloads and blocks untrusted URLs', () => {
    expect(sanitizeTrustedReleaseUrl('javascript:alert(1)')).toBe(GITHUB_RELEASES_URL);
    expect(sanitizeTrustedReleaseUrl('https://evil.example.com/payload.exe')).toBe(
      GITHUB_RELEASES_URL,
    );
    expect(
      sanitizeTrustedReleaseUrl('https://github.com/sirsurya-sy/ArcTune/releases/tag/v0.2.0'),
    ).toBe('https://github.com/sirsurya-sy/ArcTune/releases/tag/v0.2.0');

    expect(validateUpdateManifest({ latestVersion: 'bad' }, '0.2.0')).toBeNull();
    const validated = validateUpdateManifest(
      {
        latestVersion: '0.3.0',
        summary: '<b>Security</b> & UI release',
        releaseNotes: ['Fixed cache stale read'],
        downloadUrl: 'http://insecure.example.com/file',
      },
      '0.2.0',
    );
    expect(validated?.updateAvailable).toBe(true);
    expect(validated?.summary).toBe('bSecurity/b & UI release');
    expect(validated?.downloadUrl).toBe(GITHUB_RELEASES_URL);
  });

  it('serves live /api/version with no-store anti-cache headers and changelog notes', async () => {
    const req = new NextRequest('http://localhost:3000/api/version?current=0.1.0');
    const res = await getVersionRoute(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(res.headers.get('cdn-cache-control')).toBe('no-store');

    const json = (await res.json()) as {
      ok: boolean;
      data: {
        latestVersion: string;
        currentVersion: string;
        updateAvailable: boolean;
        releaseNotes: string[];
      };
    };
    expect(json.ok).toBe(true);
    expect(json.data.latestVersion).toBe(CURRENT_APP_VERSION);
    expect(json.data.currentVersion).toBe('0.1.0');
    expect(json.data.updateAvailable).toBe(true);
    expect(json.data.releaseNotes.length).toBeGreaterThan(0);
  });
});
