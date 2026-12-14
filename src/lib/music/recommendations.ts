import type { Track } from '@/types/music';
import { sanitizeFallbackVideoIds } from '@/lib/youtube/parsers';

export type MoodGenre =
  | 'Electronic'
  | 'Indie & Chill'
  | 'Global Pop'
  | 'Rock & Classics'
  | 'Focus & Chill'
  | 'R&B & Soul'
  | 'Indonesian Pop';

export interface SongIdentity {
  canonicalKey: string;
  coreTitle: string;
  primaryArtist: string;
}

const NOISE_BRACKETS_RE = /\([^)]*(?:official|lyrics?|audio|video|mv|hd|hq|4k|live|session|color coded|visualizer|performance|ver\.?|version|sub\s*indo|terjemahan|feat\.?|ft\.?)[^)]*\)/gi;
const SQUARE_BRACKETS_RE = /\[[^\]]*\]/g;
const FEAT_SUFFIX_RE = /\b(?:feat|ft|featuring|with)\.?\s+[^-|/•]+/gi;
const TRAILING_TAG_RE = /(?:\s*[-|•/]\s*(?:official(?:\s+music)?\s+video|official\s+audio|lyrics?|lirik|audio|mv|hd|hq|live\s+session|topic))+$/i;

function normalizeTextTokens(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[“”"']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanChannelArtist(channelTitle: string): string {
  const withoutTopic = channelTitle.replace(/\s*-\s*Topic$/i, '').replace(/vevo$/i, '').trim();
  return normalizeTextTokens(withoutTopic);
}

/** Extract canonical artist and core title so duplicate uploads/lyrics/live versions match identically. */
export function extractSongIdentity(title: string, channelTitle: string): SongIdentity {
  const stripped = title
    .replace(SQUARE_BRACKETS_RE, ' ')
    .replace(NOISE_BRACKETS_RE, ' ')
    .replace(TRAILING_TAG_RE, '')
    .trim();

  const dashParts = stripped.split(/\s+[–—-]\s+/);
  const cleanedChannel = cleanChannelArtist(channelTitle);

  let rawArtist = cleanedChannel;
  let rawTitle = stripped;

  if (dashParts.length >= 2) {
    rawArtist = normalizeTextTokens(dashParts[0] ?? cleanedChannel);
    rawTitle = dashParts.slice(1).join(' ');
  } else {
    const quotedMatch = stripped.match(/^([^"“]+?)\s+[“"]([^”"]+)[”"]/);
    if (quotedMatch) {
      rawArtist = normalizeTextTokens(quotedMatch[1] ?? cleanedChannel);
      rawTitle = quotedMatch[2] ?? stripped;
    }
  }

  const coreTitle = normalizeTextTokens(rawTitle.replace(FEAT_SUFFIX_RE, ' '));
  const primaryArtist = rawArtist || cleanedChannel || 'unknown';
  const fallbackCore = normalizeTextTokens(stripped.replace(FEAT_SUFFIX_RE, ' ')) || coreTitle;
  const resolvedTitle = coreTitle || fallbackCore;

  return {
    canonicalKey: `${primaryArtist}::${resolvedTitle}`,
    coreTitle: resolvedTitle,
    primaryArtist,
  };
}

/** Determine if two tracks represent the same underlying song (same ID, canonical artist+title, or identical core title). */
export function isSameUnderlyingSong(a: Track, b: Track): boolean {
  if (a.id === b.id) return true;
  const idA = extractSongIdentity(a.title, a.channelTitle);
  const idB = extractSongIdentity(b.title, b.channelTitle);
  if (idA.canonicalKey === idB.canonicalKey) return true;

  if (idA.coreTitle && idB.coreTitle && idA.coreTitle === idB.coreTitle) {
    // Same song title re-uploaded by lyrics channels like 7clouds/Genius/fans still refers to the same song.
    if (
      idA.primaryArtist === idB.primaryArtist ||
      a.title.toLowerCase().includes(idB.primaryArtist) ||
      b.title.toLowerCase().includes(idA.primaryArtist) ||
      idA.coreTitle.split(' ').length >= 2
    ) {
      return true;
    }
  }
  return false;
}

const SPAM_NON_MUSIC_RE = /\b(?:unboxing|tutorial|walkthrough|gameplay|reaction|review|podcast|interview|trailer|minecraft|roblox|asmr|mukbang|#shorts)\b/i;
const ALT_VERSION_PENALTY_RE = /\b(?:lyrics?|karoke|karaoke|slowed|reverb|sped\s*up|nightcore|8d\s+audio|cover\s+by|piano\s+cover|guitar\s+cover|instrumental\s+cover)\b/i;
const VIDEO_INTENT_RE = /\b(?:video|mv|music\s+video|clip|live)\b/i;
const TOPIC_OR_AUDIO_RE = /- Topic$/i;
const OFFICIAL_AUDIO_RE = /\b(?:official\s+audio|audio\s+only)\b/i;
const OFFICIAL_VIDEO_RE = /\bofficial\s*(?:music\s*)?video\b/i;
const OFFICIAL_CHANNEL_RE = /(?:vevo|official|music|records|entertainment|studios|nocopyrightsounds|-\s*topic\b)/i;
const EXCLUDED_OFFICIAL_TITLE_RE = /\b(?:live|cover|tutorial|reaction|lyric\s+video|karaoke)\b/i;

/** Verify that a search track comes from an official artist/label channel and excludes covers, live clips, tutorials, reactions, karaoke, or lyric videos. */
export function isOfficialMusic(
  result: Pick<Track, 'title' | 'channelTitle'>,
  artistHint?: string,
): boolean {
  const title = result.title ?? '';
  const channel = result.channelTitle ?? '';
  if (!title.trim() || !channel.trim()) return false;
  if (EXCLUDED_OFFICIAL_TITLE_RE.test(title) || SPAM_NON_MUSIC_RE.test(title)) {
    return false;
  }
  if (OFFICIAL_CHANNEL_RE.test(channel)) {
    return true;
  }
  if (artistHint) {
    const cleanChannel = cleanChannelArtist(channel);
    const cleanHint = cleanChannelArtist(artistHint);
    if (
      cleanHint.length >= 2 &&
      (cleanChannel === cleanHint ||
        cleanChannel.includes(cleanHint) ||
        cleanHint.includes(cleanChannel))
    ) {
      return true;
    }
  }
  return false;
}

/** Filter candidate tracks to official music uploads while preserving inferred mood/genre metadata. */
export function filterOfficialMusic(
  tracks: readonly Track[],
  artistHint?: string,
): Track[] {
  return tracks
    .filter((track) => isOfficialMusic(track, artistHint))
    .map((track) =>
      track.category
        ? { ...track }
        : { ...track, category: inferTrackProfile(track).mood },
    );
}

/** Score, filter non-music clutter, deduplicate same-song results, and retain alternate playable IDs as fallbacks. */
export function filterAndRankSearchTracks(
  rawQuery: string,
  candidates: readonly Track[],
  limit = 16,
  options: { filterOfficial?: boolean } = {},
): Track[] {
  const normalizedQuery = normalizeTextTokens(rawQuery);
  const queryTerms = normalizedQuery.split(' ').filter((term) => term.length > 0);
  if (queryTerms.length === 0) return [];

  const allowNonMusicTerm = SPAM_NON_MUSIC_RE.test(normalizedQuery);
  const allowAltVersion = ALT_VERSION_PENALTY_RE.test(normalizedQuery) || EXCLUDED_OFFICIAL_TITLE_RE.test(normalizedQuery);
  const prefersVideoUpload = VIDEO_INTENT_RE.test(normalizedQuery);
  const enforceOfficial = Boolean(options.filterOfficial) && !allowAltVersion && !allowNonMusicTerm;

  const scored: Array<{ track: Track; score: number }> = [];

  for (const track of candidates) {
    if (!allowNonMusicTerm && SPAM_NON_MUSIC_RE.test(track.title)) {
      continue;
    }
    if (enforceOfficial && !isOfficialMusic(track, rawQuery)) {
      continue;
    }

    const identity = extractSongIdentity(track.title, track.channelTitle);
    const titleNorm = normalizeTextTokens(track.title);
    const channelNorm = cleanChannelArtist(track.channelTitle);
    const haystack = `${titleNorm} ${channelNorm} ${normalizeTextTokens(track.category ?? '')}`;
    const matchedTerms = queryTerms.filter((term) => haystack.includes(term));

    if (matchedTerms.length === 0) continue;
    // Multi-word searches should match at least half the keywords so noise results drop out.
    if (queryTerms.length >= 3 && matchedTerms.length < Math.ceil(queryTerms.length * 0.5)) {
      continue;
    }

    let score = matchedTerms.length * 18;
    if (matchedTerms.length === queryTerms.length) {
      score += 32;
    }
    if (titleNorm.includes(normalizedQuery) || identity.coreTitle === normalizedQuery) {
      score += 45;
    }
    if (channelNorm === normalizedQuery || identity.primaryArtist === normalizedQuery) {
      score += 24;
    }
    if (titleNorm.startsWith(queryTerms[0] ?? '')) {
      score += 10;
    }
    if (TOPIC_OR_AUDIO_RE.test(track.channelTitle) || OFFICIAL_AUDIO_RE.test(track.title)) {
      score += prefersVideoUpload ? 10 : 18;
    } else if (OFFICIAL_VIDEO_RE.test(track.title)) {
      score += prefersVideoUpload ? 18 : 8;
    }
    if (!allowAltVersion && ALT_VERSION_PENALTY_RE.test(track.title)) {
      score -= 18;
    }

    scored.push({ track, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const picked: Track[] = [];
  for (const item of scored) {
    const duplicate = picked.find((existing) => isSameUnderlyingSong(existing, item.track));
    if (duplicate) {
      const merged = sanitizeFallbackVideoIds(
        [...(duplicate.fallbackIds ?? []), item.track.id, ...(item.track.fallbackIds ?? [])],
        duplicate.id,
      );
      if (merged) duplicate.fallbackIds = merged;
      continue;
    }
    const existingFallbacks = sanitizeFallbackVideoIds(item.track.fallbackIds, item.track.id);
    const enrichedCategory = item.track.category ?? inferTrackProfile(item.track).mood;
    picked.push(
      existingFallbacks
        ? { ...item.track, category: enrichedCategory, fallbackIds: existingFallbacks }
        : { ...item.track, category: enrichedCategory },
    );
    if (picked.length >= limit) break;
  }

  return picked;
}

const COMPLEMENTARY_MOODS: Record<MoodGenre, readonly MoodGenre[]> = {
  'Indie & Chill': ['Focus & Chill', 'Global Pop', 'R&B & Soul'],
  'Focus & Chill': ['Indie & Chill', 'Electronic', 'R&B & Soul'],
  Electronic: ['Focus & Chill', 'Global Pop', 'Indie & Chill'],
  'Global Pop': ['Indie & Chill', 'Electronic', 'R&B & Soul', 'Rock & Classics'],
  'Rock & Classics': ['Global Pop', 'Indie & Chill', 'Electronic'],
  'R&B & Soul': ['Indie & Chill', 'Global Pop', 'Focus & Chill'],
  'Indonesian Pop': ['Global Pop', 'Indie & Chill', 'R&B & Soul'],
};

const MOOD_KEYWORDS: Array<{ mood: MoodGenre; pattern: RegExp; searchSeed: string }> = [
  {
    mood: 'Indie & Chill',
    pattern:
      /\b(?:rex orange county|clairo|mac demarco|beabadoobee|men i trust|boy pablo|laufey|wallows|cigarettes after sex|joji|indie|bedroom pop|acoustic)\b/i,
    searchSeed: 'indie bedroom pop chill songs playlist',
  },
  {
    mood: 'R&B & Soul',
    pattern:
      /\b(?:daniel caesar|frank ocean|sza|the weeknd|khalid|giveon|brent faiyaz|keshi|Bruno Mars|r&b|soul)\b/i,
    searchSeed: 'chill r&b soul music hits',
  },
  {
    mood: 'Focus & Chill',
    pattern: /\b(?:lofi|lo-fi|synthwave|chill|relax|study|beats|ambient|sleep|Focus & Chill|nujabes)\b/i,
    searchSeed: 'chill synthwave lofi instrumental beats',
  },
  {
    mood: 'Electronic',
    pattern:
      /\b(?:ncs|nocopyrightsounds|edm|electronic|house|techno|dubstep|trap|daft punk|porter robinson|madeon|alan walker|martin garrix|marshmel|avicii|kygo|cartoon|janji|electro)\b/i,
    searchSeed: 'melodic electronic dance synth hits',
  },
  {
    mood: 'Rock & Classics',
    pattern:
      /\b(?:rock|metal|punk|grunge|linkin park|queen|nirvana|arctic monkeys|radiohead|coldplay|oasis|foo fighters|Rock & Classics)\b/i,
    searchSeed: 'alternative rock classics hits',
  },
  {
    mood: 'Indonesian Pop',
    pattern:
      /\b(?:indonesia|indo|tulus|peterpan|noah|sheila on 7|dewa 19|pamungkas|hindia|nadin amizah|tiara andini|lyodra|mahalini|rizky febian|yura yunita|feast|juicy luicy|raisa|afgan|isyana|rossa|judika|padi|nidji|ungu|wali|st12|d\s*masiv|dangdut|koplo|amnesia|ajeng)\b/i,
    searchSeed: 'lagu pop indie indonesia hits populer',
  },
];

/** Infer genre/mood profile and non-repetitive YouTube discovery keywords for a track. */
export function inferTrackProfile(track: Track): {
  mood: MoodGenre;
  searchQuery: string;
} {
  const combined = `${track.title} ${track.channelTitle} ${track.category ?? ''}`;

  for (const rule of MOOD_KEYWORDS) {
    if (rule.pattern.test(combined)) {
      return {
        mood: rule.mood,
        searchQuery: rule.searchSeed,
      };
    }
  }

  if (track.category === 'Electronic') {
    return { mood: 'Electronic', searchQuery: 'melodic electronic dance synth hits' };
  }
  if (track.category === 'Rock & Classics') {
    return { mood: 'Rock & Classics', searchQuery: 'alternative rock classics hits' };
  }
  if (track.category === 'Focus & Chill') {
    return { mood: 'Focus & Chill', searchQuery: 'chill synthwave lofi instrumental beats' };
  }

  return {
    mood: 'Global Pop',
    searchQuery: 'popular feel good indie pop hits music',
  };
}

/** Build a diverse Up Next queue matching the target track's mood/genre while excluding all duplicates of the same song. */
export function buildRecommendedQueueTracks(
  targetTrack: Track,
  candidatePools: readonly Track[],
  limit = 14,
): Track[] {
  const targetProfile = inferTrackProfile(targetTrack);
  const targetIdentity = extractSongIdentity(targetTrack.title, targetTrack.channelTitle);
  const complementary = COMPLEMENTARY_MOODS[targetProfile.mood];

  const scored: Array<{ track: Track; score: number }> = [];
  for (const candidate of candidatePools) {
    if (isSameUnderlyingSong(targetTrack, candidate)) {
      continue;
    }
    if (SPAM_NON_MUSIC_RE.test(candidate.title)) {
      continue;
    }

    const candProfile = inferTrackProfile(candidate);
    const candIdentity = extractSongIdentity(candidate.title, candidate.channelTitle);

    let score = 10;
    if (candProfile.mood === targetProfile.mood) {
      score += 50;
    } else if (complementary.includes(candProfile.mood)) {
      score += 24;
    }

    if (targetTrack.category && candidate.category === targetTrack.category) {
      score += 20;
    }

    if (candIdentity.primaryArtist !== targetIdentity.primaryArtist) {
      score += 8;
    }

    scored.push({ track: candidate, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const selected: Track[] = [];
  const artistCounts = new Map<string, number>();

  for (const entry of scored) {
    if (selected.some((existing) => isSameUnderlyingSong(existing, entry.track))) {
      continue;
    }
    const artistKey = extractSongIdentity(entry.track.title, entry.track.channelTitle).primaryArtist;
    const count = artistCounts.get(artistKey) ?? 0;
    // Cap at 2 tracks per artist so Up Next stays varied.
    if (count >= 2 && scored.length > limit) {
      continue;
    }
    artistCounts.set(artistKey, count + 1);
    const candMood = entry.track.category ?? inferTrackProfile(entry.track).mood;
    selected.push(entry.track.category ? entry.track : { ...entry.track, category: candMood });
    if (selected.length >= limit) break;
  }

  return selected;
}
