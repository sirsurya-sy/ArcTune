import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse, type NextRequest } from 'next/server';
import { buildUpdateManifest, CURRENT_APP_VERSION } from '@/lib/update/versionManifest';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * Live update manifest endpoint anchored to canonical `package.json` and `CHANGELOG.md`.
 * Always responds with `no-store` headers so CDN, browser, and desktop proxies never serve stale release metadata.
 */
export async function GET(request: NextRequest) {
  let changelogMarkdown = '';
  try {
    const changelogPath = path.join(process.cwd(), 'CHANGELOG.md');
    changelogMarkdown = await fs.readFile(changelogPath, 'utf8');
  } catch {
    changelogMarkdown = '';
  }

  const clientCurrent = request.nextUrl.searchParams.get('current') ?? undefined;
  const manifest = buildUpdateManifest({
    changelogMarkdown,
    latestVersion: CURRENT_APP_VERSION,
    clientCurrentVersion: clientCurrent,
  });

  return NextResponse.json(
    {
      ok: true,
      data: manifest,
    },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    },
  );
}
