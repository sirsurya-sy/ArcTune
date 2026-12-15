import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { syncAllYouTubeMarketTrends } from '@/lib/youtube/apiClient';

export const dynamic = 'force-dynamic';

async function runScheduledSync(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized scheduled sync request.' } },
      { status: 401 },
    );
  }

  const summary = await syncAllYouTubeMarketTrends({ forceRefresh: true });

  try {
    revalidateTag('youtube-trends', 'max');
    revalidatePath('/');
  } catch {
    // Non-Next request context (e.g. direct unit test invocation).
  }

  return NextResponse.json({
    ok: true,
    data: summary,
  });
}

/** Daily 12:00 WIB (Asia/Jakarta) YouTube Data API trend synchronization handler. */
export async function GET(request: NextRequest) {
  return runScheduledSync(request);
}

/** POST handler for Vercel Schedules daily 12:00 WIB trigger. */
export async function POST(request: NextRequest) {
  return runScheduledSync(request);
}
