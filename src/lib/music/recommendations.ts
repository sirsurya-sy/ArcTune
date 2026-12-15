import type { Track } from '@/types/music';
import { sanitizeFallbackVideoIds } from '@/lib/youtube/parsers';

export type TrackLanguage = 'id' | 'en' | 'ko' | 'ja' | 'es' | 'other';

export type MoodGenre =
  | 'Electronic'
  | 'Indie & Chill'
  | 'Global Pop'
  | 'Rock & Classics'
  | 'Focus & Chill'
  | 'R&B & Soul'
  | 'Hip-Hop & Rap'
  | 'Indonesian Pop'
  | 'Indonesian Indie'
  | 'Indonesian Dangdut & Koplo';

export interface SongIdentity {
  canonicalKey: string;
  coreTitle: string;
  primaryArtist: string;
}

const NOISE_BRACKETS_RE =
  /\([^)]*(?:official|lyrics?|lirik|audio|video|mv|hd|hq|4k|live|session|color coded|visualizer|performance|ver\.?|version|sub\s*indo|terjemahan|feat\.?|ft\.?)[^)]*\)/gi;
const SQUARE_BRACKETS_RE = /\[[^\]]*\]/g;
const FEAT_SUFFIX_RE = /\b(?:feat|ft|featuring|with|x)\.?\s+[^-|/•]+/gi;
const TRAILING_TAG_RE =
  /(?:\s*[-|•/]\s*(?:official(?:\s+(?:music|live|lyric))?\s*(?:video|audio)?|official\s+audio|lyrics?|lirik(?:\s+video)?|audio|mv|hd|hq|live\s+session|topic))+$/i;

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
  const withoutTopic = channelTitle
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/vevo$/i, '')
    .replace(/\s+official$/i, '')
    .trim();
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
    const leftNorm = normalizeTextTokens(dashParts[0] ?? '');
    const rightNorm = normalizeTextTokens(dashParts.slice(1).join(' '));
    // Handle reversed "Title - Artist" uploads when the channel matches the right side.
    if (cleanedChannel && rightNorm && (rightNorm === cleanedChannel || cleanedChannel.includes(rightNorm))) {
      rawArtist = rightNorm;
      rawTitle = leftNorm;
    } else {
      rawArtist = leftNorm || cleanedChannel;
      rawTitle = dashParts.slice(1).join(' ');
    }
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

const SPAM_NON_MUSIC_RE =
  /\b(?:unboxing|tutorial|walkthrough|gameplay|reaction|review|podcast|interview|trailer|minecraft|roblox|asmr|mukbang|#shorts)\b/i;
const ALT_VERSION_PENALTY_RE =
  /\b(?:lyrics?|karoke|karaoke|slowed|reverb|sped\s*up|nightcore|8d\s+audio|cover\s+by|piano\s+cover|guitar\s+cover|instrumental\s+cover|remix\s+tiktok)\b/i;
const VIDEO_INTENT_RE = /\b(?:video|mv|music\s+video|clip|live)\b/i;
const TOPIC_OR_AUDIO_RE = /- Topic$/i;
const OFFICIAL_AUDIO_RE = /\b(?:official\s+audio|audio\s+only)\b/i;
const OFFICIAL_VIDEO_RE = /\bofficial\s*(?:music\s*)?video\b/i;
const OFFICIAL_CHANNEL_RE =
  /(?:vevo|official|music|musik|records|entertainment|studios|nocopyrightsounds|-\s*topic\b)/i;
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
  const allowAltVersion =
    ALT_VERSION_PENALTY_RE.test(normalizedQuery) || EXCLUDED_OFFICIAL_TITLE_RE.test(normalizedQuery);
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

const INDONESIAN_ARTIST_LABEL_RE =
  /\b(?:tulus|peterpan|noah|sheila on 7|dewa\s*19|pamungkas|hindia|nadin amizah|tiara andini|lyodra|mahalini|rizky febian|yura yunita|feast|juicy luicy|raisa|afgan|isyana|rossa|judika|padi|nidji|ungu|wali|st12|d\s*masiv|bernadya|sal priadi|for revenge|feby putri|nadhif basalamah|idgitaf|raim laode|denny caknan|happy asmara|guyon waton|ndx|maulana ardiansyah|gloria jessica|ade govinda|andmesh|virgoun|last child|payung teduh|fourtwnty|reality club|fiersa besari|ghea indrawari|ziva magnolya|keisya levronka|fabio asher|budi doremi|armada|geisha|vierra|vierratale|samsons|kerispatih|ada band|kotak|slank|iwan fals|chrisye|kahitna|maliq|hivi|kunto aji|salma salsabil|nyoman paul|rony parulian|batas senja|arash buana|al ghazali|enau|ari lesmana|yeni inka|ajeng febria|jeyma monica|dini kurnia|silvy kumalasari|krisdayanti|ari lasso|once mekel|anggi marito|musica studio|trinity optima|aquarius musikindo|hits records|mymusic records|nagaswara|dc\.\s*production|ta pro|aneka safari|pelangi records|sun eater|juni records|pro-m|indonesia)\b/i;

const INDONESIAN_VOCAB_RE =
  /\b(?:aku|kamu|kau|kita|kami|mereka|hatiku|hatimu|hati-hati|hati|cinta|cintaku|rindu|rinduku|kasih|sayang|kekasih|kenangan|luka|air mata|hujan|senja|langit|bintang|bulan|malam|pagi|waktu|hidup|mati-matian|pergi|pulang|tinggal|tinggalkan|hilang|kembali|menunggu|menanti|bertahan|berharap|berjalan|terluka|terbaik|terindah|terdalam|tak|tidak|bukan|jangan|belum|sudah|masih|pernah|selalu|selamanya|semua|sendiri|bersama|tentang|untuk|untukmu|darimu|padamu|denganmu|tanpamu|seperti|bagai|bagaikan|jika|bila|saat|ketika|sampai|hingga|karna|karena|mengapa|kenapa|siapa|lagi|hanya|cuma|yang|dan|atau|tapi|tetapi|namun|akan|telah|sedang|bisa|mampu|ingin|harus|rasa|rasanya|jiwa|dunia|surga|sebuah|kisah|cerita|lagu|irama|nada|suara|janji|sumpah|setia|khianat|patah|hancur|rapuh|lelah|sepi|sunyi|gelap|terang|cahaya|bayangan|mimpi|doa|restu|takdir|pilu|sendu|resah|bahagia|kecewa|menyesal|maaf|maafkan|ikhlas|sabar|sial|untungnya|evaluasi|monokrom|komang|serana|lantas|penjaga|pesona|asmara|tresno|cidro|ambyar|koplo|dangdut|galau|lirik|terjemahan|rembulan|mungkin|nanti|separuh|menghapus|jejakmu|bertaut|sorai|interaksi|kelana|teh hijau|purnama|sahabat|mantan|pacar|berdua|terbelah|sekawan|lembayung|seberang|iqro|negoro|pulung|pundhutna)\b/i;

const SPANISH_OR_LATIN_RE =
  /\b(?:video oficial|cancion|corazon|contigo|siempre|te amo|quiero|malas ideas|la noche|reggaeton|corridos|cumbia|bellakeo|amanece|alma rota)\b/i;

const NON_LATIN_OTHER_RE = /[\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0B80-\u0BFF\u0E00-\u0E7F]/;

/** Infer primary song language so Indonesian, English, Korean, Japanese, and regional queues stay cohesive. */
export function inferTrackLanguage(
  track: Pick<Track, 'title' | 'channelTitle' | 'category' | 'language'>,
): TrackLanguage {
  if (track.language) return track.language;
  const combined = `${track.title} ${track.channelTitle} ${track.category ?? ''}`;

  if (
    track.category === 'Indonesian Pop' ||
    track.category === 'Indonesian Indie' ||
    track.category === 'Indonesian Dangdut & Koplo' ||
    INDONESIAN_ARTIST_LABEL_RE.test(combined) ||
    INDONESIAN_VOCAB_RE.test(combined)
  ) {
    return 'id';
  }
  if (/[\uac00-\ud7af]/.test(combined)) return 'ko';
  if (/[\u3040-\u30ff]/.test(combined)) return 'ja';
  if (NON_LATIN_OTHER_RE.test(combined)) return 'other';
  if (SPANISH_OR_LATIN_RE.test(combined)) return 'es';
  return 'en';
}

const COMPLEMENTARY_MOODS: Record<MoodGenre, readonly MoodGenre[]> = {
  'Indie & Chill': ['Focus & Chill', 'R&B & Soul', 'Global Pop', 'Rock & Classics'],
  'Focus & Chill': ['Indie & Chill', 'Electronic', 'R&B & Soul'],
  Electronic: ['Global Pop', 'Focus & Chill', 'Indie & Chill'],
  'Global Pop': ['Indie & Chill', 'R&B & Soul', 'Electronic', 'Rock & Classics'],
  'Rock & Classics': ['Indie & Chill', 'Global Pop', 'Electronic'],
  'R&B & Soul': ['Indie & Chill', 'Global Pop', 'Hip-Hop & Rap', 'Focus & Chill'],
  'Hip-Hop & Rap': ['R&B & Soul', 'Global Pop', 'Electronic'],
  'Indonesian Pop': ['Indonesian Indie', 'Indonesian Dangdut & Koplo'],
  'Indonesian Indie': ['Indonesian Pop', 'Indie & Chill'],
  'Indonesian Dangdut & Koplo': ['Indonesian Pop'],
};

const MOOD_KEYWORDS: Array<{ mood: MoodGenre; pattern: RegExp; searchSeed: string }> = [
  {
    mood: 'Indonesian Dangdut & Koplo',
    pattern:
      /\b(?:dangdut|koplo|campursari|denny caknan|happy asmara|guyon waton|ndx|maulana ardiansyah|yeni inka|ajeng febria|jeyma monica|dini kurnia|silvy kumalasari|dc\.?\s*musik|ambyar|cidro|tresno|om nirwana)\b/i,
    searchSeed: 'lagu dangdut koplo jawa terbaru trending',
  },
  {
    mood: 'Indonesian Indie',
    pattern:
      /\b(?:hindia|feast|nadin amizah|pamungkas|feby putri|sal priadi|payung teduh|fourtwnty|reality club|efek rumah kaca|barasuara|kunto aji|for revenge|batas senja|enau|ari lesmana|raim laode|perunggu|indie indonesia)\b/i,
    searchSeed: 'lagu indie folk pop indonesia populer terbaru',
  },
  {
    mood: 'Indonesian Pop',
    pattern: INDONESIAN_ARTIST_LABEL_RE,
    searchSeed: 'lagu pop indonesia terbaru hits populer',
  },
  {
    mood: 'Indie & Chill',
    pattern:
      /\b(?:rex orange county|clairo|mac demarco|beabadoobee|men i trust|boy pablo|laufey|wallows|cigarettes after sex|joji|phoebe bridgers|conan gray|mitski|the 1975|lukas graham|gotye|billie eilish|gracie abrams|olivia dean|indie|bedroom pop|acoustic)\b/i,
    searchSeed: 'indie bedroom pop chill songs hits',
  },
  {
    mood: 'R&B & Soul',
    pattern:
      /\b(?:daniel caesar|frank ocean|sza|the weeknd|khalid|giveon|brent faiyaz|keshi|bruno mars|teddy swims|sienna spiro|sam smith|lewis capaldi|r&b|soul)\b/i,
    searchSeed: 'chill r&b soul music hits',
  },
  {
    mood: 'Hip-Hop & Rap',
    pattern:
      /\b(?:drake|kendrick lamar|travis scott|eminem|wiz khalifa|post malone|kanye|j\.?\s*cole|don toliver|youngboy|lil baby|21 savage|hip[\s-]?hop|rap)\b/i,
    searchSeed: 'popular hip hop rap music hits',
  },
  {
    mood: 'Focus & Chill',
    pattern: /\b(?:lofi|lo-fi|synthwave|chill|relax|study|beats|ambient|sleep|Focus & Chill|nujabes)\b/i,
    searchSeed: 'chill synthwave lofi instrumental beats',
  },
  {
    mood: 'Electronic',
    pattern:
      /\b(?:ncs|nocopyrightsounds|edm|electronic|house|techno|dubstep|trap|daft punk|porter robinson|madeon|alan walker|martin garrix|marshmello|avicii|kygo|cartoon|janji|clean bandit|electro|calvin harris|david guetta)\b/i,
    searchSeed: 'melodic electronic dance synth hits',
  },
  {
    mood: 'Rock & Classics',
    pattern:
      /\b(?:rock|metal|punk|grunge|alternative|linkin park|queen|nirvana|arctic monkeys|radiohead|coldplay|oasis|foo fighters|imagine dragons|tame impala|tears for fears|audioslave|the police|green day|muse|Rock & Classics)\b/i,
    searchSeed: 'alternative rock classics hits',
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

  if (inferTrackLanguage(track) === 'id') {
    return { mood: 'Indonesian Pop', searchQuery: 'lagu pop indonesia terbaru hits populer' };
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
  if (track.category === 'Indie & Chill') {
    return { mood: 'Indie & Chill', searchQuery: 'indie bedroom pop chill songs hits' };
  }
  if (track.category === 'R&B & Soul') {
    return { mood: 'R&B & Soul', searchQuery: 'chill r&b soul music hits' };
  }
  if (track.category === 'Hip-Hop & Rap') {
    return { mood: 'Hip-Hop & Rap', searchQuery: 'popular hip hop rap music hits' };
  }

  return {
    mood: 'Global Pop',
    searchQuery: 'popular modern pop hits music',
  };
}

function isSameArtistMatch(a: SongIdentity, b: SongIdentity, trackA: Track, trackB: Track): boolean {
  if (!a.primaryArtist || !b.primaryArtist) return false;
  if (a.primaryArtist === 'unknown' || b.primaryArtist === 'unknown') return false;
  if (a.primaryArtist === b.primaryArtist) return true;
  if (a.primaryArtist.length >= 4 && b.primaryArtist.includes(a.primaryArtist)) return true;
  if (b.primaryArtist.length >= 4 && a.primaryArtist.includes(b.primaryArtist)) return true;

  const chanA = cleanChannelArtist(trackA.channelTitle);
  const chanB = cleanChannelArtist(trackB.channelTitle);
  return Boolean(chanA && chanB && chanA.length >= 4 && chanA === chanB);
}

export interface BuildQueueOptions {
  excludeIds?: readonly string[];
  preferredIds?: readonly string[];
  legacySeedIds?: readonly string[];
  strictLanguage?: boolean;
}

const QUEUE_NOISE_RE =
  /\b(?:karaoke|karoke|slowed|reverb|sped\s*up|nightcore|8d\s+audio|cover\s+by|piano\s+cover|guitar\s+cover|instrumental\s+cover|remix\s+tiktok|tutorial|reaction)\b/i;
const INFORMAL_FAN_CLIP_RE = /\b(?:live\s+cover|lyric\s+video|lirik|lyrics)\b/i;

/**
 * Build a fresh, non-repetitive Up Next queue tailored to the anchor track's artist,
 * exact mood/genre, language/region, and recent YouTube popularity while filtering duplicates.
 */
export function buildRecommendedQueueTracks(
  targetTrack: Track,
  candidatePools: readonly Track[],
  limit = 14,
  options: BuildQueueOptions = {},
): Track[] {
  const targetProfile = inferTrackProfile(targetTrack);
  const targetLang = inferTrackLanguage(targetTrack);
  const targetIdentity = extractSongIdentity(targetTrack.title, targetTrack.channelTitle);
  const complementary = COMPLEMENTARY_MOODS[targetProfile.mood] ?? [];
  const excludedSet = new Set(options.excludeIds ?? []);
  const preferredSet = new Set(options.preferredIds ?? []);
  const legacySet = new Set(options.legacySeedIds ?? []);
  const strictLanguage = options.strictLanguage !== false;

  const scored: Array<{ track: Track; score: number; sameLang: boolean; sameArtist: boolean }> = [];

  for (const candidate of candidatePools) {
    if (excludedSet.has(candidate.id)) continue;
    if (isSameUnderlyingSong(targetTrack, candidate)) continue;
    if (SPAM_NON_MUSIC_RE.test(candidate.title)) continue;
    if (QUEUE_NOISE_RE.test(candidate.title)) {
      continue;
    }

    const candProfile = inferTrackProfile(candidate);
    const candLang = inferTrackLanguage(candidate);
    const candIdentity = extractSongIdentity(candidate.title, candidate.channelTitle);
    const sameArtist = isSameArtistMatch(targetIdentity, candIdentity, targetTrack, candidate);
    const sameLang = candLang === targetLang;

    let score = 10;

    if (sameArtist) {
      score += 58;
    } else if (
      INFORMAL_FAN_CLIP_RE.test(candidate.title) &&
      !/\bofficial\b/i.test(candidate.title)
    ) {
      score -= 10;
    }

    if (sameLang) {
      score += 75;
    } else if (targetLang === 'id') {
      score -= 80;
    } else if (targetLang === 'en' && (candLang === 'id' || candLang === 'other' || candLang === 'es')) {
      score -= 65;
    } else {
      score -= 25;
    }

    if (candProfile.mood === targetProfile.mood) {
      score += 52;
    } else if (complementary.includes(candProfile.mood)) {
      score += 22;
    } else {
      score -= 18;
    }

    if (targetTrack.category && candidate.category === targetTrack.category) {
      score += 14;
    }

    if (preferredSet.has(candidate.id)) {
      score += 16;
    }

    if (typeof candidate.viewCount === 'number' && candidate.viewCount > 0) {
      score += Math.min(16, Math.log10(Math.max(1000, candidate.viewCount)) * 2);
    }

    // Demote static fallback seeds when live chart or mix candidates exist.
    if (legacySet.has(candidate.id) && !sameArtist) {
      score -= 22;
    }

    scored.push({ track: candidate, score, sameLang, sameArtist });
  }

  scored.sort((a, b) => b.score - a.score);

  const sameLangPool = scored.filter((entry) => entry.sameLang || entry.sameArtist);
  const effectivePool =
    strictLanguage && sameLangPool.length > 0
      ? sameLangPool
      : scored;

  const selected: Track[] = [];
  const artistCounts = new Map<string, number>();

  for (const entry of effectivePool) {
    if (selected.some((existing) => isSameUnderlyingSong(existing, entry.track))) {
      continue;
    }
    const artistKey = extractSongIdentity(entry.track.title, entry.track.channelTitle).primaryArtist;
    const count = artistCounts.get(artistKey) ?? 0;
    // Allow up to 3 different songs by the same artist, and cap other artists at 2 for variety.
    const cap = entry.sameArtist ? 3 : 2;
    if (count >= cap && effectivePool.length > limit) {
      continue;
    }
    artistCounts.set(artistKey, count + 1);
    const candMood = entry.track.category ?? inferTrackProfile(entry.track).mood;
    const candLang = entry.track.language ?? inferTrackLanguage(entry.track);
    selected.push({
      ...entry.track,
      category: candMood,
      language: candLang,
    });
    if (selected.length >= limit) break;
  }

  return selected;
}
