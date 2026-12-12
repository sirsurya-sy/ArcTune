import { NextRequest, NextResponse } from 'next/server';
import { fetchItunesSuggestions } from '@/lib/music/itunesSuggest';

/** Provide zero-YouTube-quota music autocomplete suggestions via iTunes Search API. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q') ?? '';
  const trimmed = query.trim();

  if (trimmed.length < 2 || trimmed.length > 120) {
    return NextResponse.json({ ok: true, suggestions: [] }, { status: 200 });
  }

  const suggestions = await fetchItunesSuggestions(trimmed);
  return NextResponse.json(
    { ok: true, suggestions },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
      },
    },
  );
}
