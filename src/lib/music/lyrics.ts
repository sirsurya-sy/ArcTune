export interface LyricWord {
  timeSec: number;
  text: string;
}

export interface LyricLine {
  timeSec: number;
  text: string;
  words?: LyricWord[];
  isInstrumental?: boolean;
}

export type LyricsSyncMode = 'word' | 'line' | 'plain';

export interface LyricsPayload {
  trackTitle: string;
  artist: string;
  synced: boolean;
  syncMode?: LyricsSyncMode;
  lines: LyricLine[];
  plainLines: string[];
  source: 'lrclib' | 'none';
}

export interface TrackCreditEntry {
  name: string;
  roles: string;
  followable: boolean;
}

const LRC_TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const LRC_WORD_TAG_RE = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

function parseClockMatch(minutesRaw: string, secondsRaw: string, fracRaw = '0'): number | null {
  const minutes = Number(minutesRaw);
  const seconds = Number(secondsRaw);
  const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || !Number.isFinite(frac)) {
    return null;
  }
  return minutes * 60 + seconds + frac;
}

function parseEnhancedWords(body: string): LyricWord[] | undefined {
  LRC_WORD_TAG_RE.lastIndex = 0;
  const tagMatches = [...body.matchAll(LRC_WORD_TAG_RE)];
  if (tagMatches.length === 0) return undefined;

  const words: LyricWord[] = [];
  for (let i = 0; i < tagMatches.length; i += 1) {
    const match = tagMatches[i];
    const startIdx = (match.index ?? 0) + match[0].length;
    const endIdx = i + 1 < tagMatches.length ? tagMatches[i + 1].index ?? body.length : body.length;
    const chunk = body.slice(startIdx, endIdx).trim();
    const timeSec = parseClockMatch(match[1], match[2], match[3]);
    if (chunk && timeSec !== null) {
      words.push({ timeSec, text: chunk });
    }
  }
  return words.length > 0 ? words : undefined;
}

const INSTRUMENTAL_TEXT_RE = /^(?:[♪♫♬🎵🎶•.\-–—~_\s]+|(?:\[|\()?(?:instrumental|music|musik|interlude|intro|outro|solo)(?:\]|\))?)$/i;

/** Parse standard or Enhanced LRC (`<mm:ss.xx>`, `[offset:ms]`) lyrics into sorted lines, preserving genuine word timestamps and explicit instrumental breaks. */
export function parseLrcLines(rawLrc: string): LyricLine[] {
  let offsetSec = 0;
  const rawLines = rawLrc.split(/\r?\n/);
  for (const rawLine of rawLines) {
    const offsetMatch = rawLine.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
    if (offsetMatch) {
      const ms = Number(offsetMatch[1]);
      if (Number.isFinite(ms)) offsetSec = ms / 1000;
      break;
    }
  }

  const entries: LyricLine[] = [];
  for (const rawLine of rawLines) {
    const timestamps: number[] = [];
    LRC_TIME_TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null = LRC_TIME_TAG_RE.exec(rawLine);
    while (match !== null) {
      const parsedSec = parseClockMatch(match[1], match[2], match[3]);
      if (parsedSec !== null) {
        timestamps.push(Math.max(0, parsedSec + offsetSec));
      }
      match = LRC_TIME_TAG_RE.exec(rawLine);
    }

    if (timestamps.length === 0) continue;

    const bodyWithoutLineTags = rawLine.replace(LRC_TIME_TAG_RE, '').trim();
    const words = parseEnhancedWords(bodyWithoutLineTags)?.map((word) => ({
      ...word,
      timeSec: Math.max(0, word.timeSec + offsetSec),
    }));
    const cleanedText = bodyWithoutLineTags.replace(LRC_WORD_TAG_RE, '').replace(/\s+/g, ' ').trim();
    const isExplicitBlankOrCue = !cleanedText || INSTRUMENTAL_TEXT_RE.test(cleanedText);

    if (isExplicitBlankOrCue) {
      for (const timeSec of timestamps) {
        entries.push({ timeSec, text: '♪', isInstrumental: true });
      }
      continue;
    }

    for (const timeSec of timestamps) {
      entries.push(
        words && timestamps.length === 1
          ? { timeSec, text: cleanedText, words }
          : { timeSec, text: cleanedText },
      );
    }
  }

  return entries.sort((a, b) => a.timeSec - b.timeSec);
}

function estimateVocalEndSec(line: LyricLine, nextTimeSec: number): number {
  if (Array.isArray(line.words) && line.words.length > 0) {
    const lastWord = line.words[line.words.length - 1];
    const baseWordSec =
      typeof lastWord.timeSec === 'number' && Number.isFinite(lastWord.timeSec)
        ? lastWord.timeSec
        : line.timeSec;
    return Math.min(nextTimeSec, baseWordSec + 1.15);
  }
  const words = line.text.trim().split(/\s+/).filter(Boolean).length;
  const chars = line.text.trim().length;
  const estimatedSingSec = Math.min(6.2, Math.max(2.0, words * 0.42 + chars * 0.03 + 0.9));
  return Math.min(nextTimeSec, line.timeSec + estimatedSingSec);
}

/**
 * Inject accurate second-level `♪` instrumental cue entries for intros, instrumental breaks,
 * and outros while deduplicating consecutive instrumental markers.
 */
export function buildDisplayLyricLines(
  lines: readonly LyricLine[],
  durationSec = 0,
): LyricLine[] {
  if (lines.length === 0) return [];

  const result: LyricLine[] = [];
  const pushLine = (line: LyricLine) => {
    const prev = result[result.length - 1];
    if (prev?.isInstrumental && line.isInstrumental) {
      return;
    }
    result.push(line);
  };

  // Prepend intro instrumental marker when the first vocal enters >= 4s into the song.
  if (!lines[0].isInstrumental && lines[0].timeSec >= 4.0) {
    pushLine({ timeSec: 0, text: '♪', isInstrumental: true });
  }

  for (let i = 0; i < lines.length; i += 1) {
    const curr = lines[i];
    const next = lines[i + 1];

    // Drop trailing explicit blank marker at the very end of the file if there's < 4s remaining.
    if (curr.isInstrumental && !next && durationSec > 0 && durationSec - curr.timeSec < 4.0) {
      continue;
    }

    pushLine(curr);

    if (!curr.isInstrumental && next && !next.isInstrumental) {
      const vocalEnd = estimateVocalEndSec(curr, next.timeSec);
      const silenceGap = next.timeSec - vocalEnd;
      if (silenceGap >= 3.8) {
        pushLine({
          timeSec: Number(vocalEnd.toFixed(2)),
          text: '♪',
          isInstrumental: true,
        });
      }
    }
  }

  // Append outro instrumental marker if >= 5s of music remain after the final sung line.
  const last = result[result.length - 1];
  if (last && !last.isInstrumental && durationSec > 0) {
    const vocalEnd = estimateVocalEndSec(last, durationSec);
    if (durationSec - vocalEnd >= 5.0) {
      pushLine({
        timeSec: Number(vocalEnd.toFixed(2)),
        text: '♪',
        isInstrumental: true,
      });
    }
  }

  return result;
}

/** Find the index of the currently active lyric line at playback position currentTimeSec. */
export function findActiveLyricIndex(lines: readonly LyricLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  const cursor = currentTimeSec + 0.1;
  let active = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].timeSec <= cursor) {
      active = i;
    } else {
      break;
    }
  }
  return active >= 0 ? active : 0;
}

/** Find active word index strictly from genuine word-level timestamps when available. */
export function findActiveWordIndex(words: readonly LyricWord[], currentTimeSec: number): number {
  if (words.length === 0) return -1;
  const cursor = currentTimeSec + 0.08;
  let active = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (words[i].timeSec <= cursor) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

/** Smoothly center the active lyric element inside its scroll container using quartic ease-out RAF animation. */
export function animateScrollLyricToCenter(
  container: HTMLElement,
  activeEl: HTMLElement,
  instant: boolean,
  durationMs = 580,
): () => void {
  const containerRect = container.getBoundingClientRect();
  const activeRect = activeEl.getBoundingClientRect();
  const hasLayoutRects = containerRect.height > 0 && activeRect.height > 0;
  const relativeTop = hasLayoutRects
    ? activeRect.top - containerRect.top + container.scrollTop
    : activeEl.offsetTop;
  const activeHeight = hasLayoutRects ? activeRect.height : activeEl.clientHeight;
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const rawTarget = relativeTop - container.clientHeight / 2 + activeHeight / 2;
  const targetTop = maxScroll > 0 ? Math.max(0, Math.min(maxScroll, rawTarget)) : Math.max(0, rawTarget);

  if (instant || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: targetTop, behavior: 'auto' });
    } else {
      container.scrollTop = targetTop;
    }
    return () => {};
  }

  const startTop = container.scrollTop;
  const delta = targetTop - startTop;
  if (Math.abs(delta) < 1) return () => {};

  let rafId = 0;
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const step = (now: number) => {
    const elapsed = Math.max(0, now - startMs);
    const progress = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - progress, 4);
    container.scrollTop = startTop + delta * eased;
    if (progress < 1) {
      rafId = window.requestAnimationFrame(step);
    }
  };
  rafId = window.requestAnimationFrame(step);
  return () => window.cancelAnimationFrame(rafId);
}

/** Clean edition/remaster noise before querying lyrics providers so tracks like "Let Down (Remastered)" match accurately. */
export function cleanTitleForLyricsQuery(title: string): string {
  return title
    .replace(/\([^)]*(?:remaster(?:ed)?|official|audio|video|lyrics?|mv|hd|4k|deluxe|version|live|feat\.?|ft\.?)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract clean main artist, featured collaborators, and source channel credits for the Credits card. */
export function buildTrackCredits(title: string, channelTitle: string): {
  mainArtist: string;
  songName: string;
  entries: TrackCreditEntry[];
} {
  const cleanedChannel = channelTitle
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/vevo$/i, '')
    .replace(/\s+official$/i, '')
    .trim();

  const dashMatch = title.split(/\s+[–—-]\s+/);
  let mainArtist = cleanedChannel || 'Artist';
  let songName = title.trim();

  if (dashMatch.length >= 2 && dashMatch[0].trim().length >= 2) {
    mainArtist = dashMatch[0].trim();
    songName = dashMatch.slice(1).join(' - ').trim();
  }

  const entries: TrackCreditEntry[] = [
    {
      name: mainArtist,
      roles: 'Main Artist',
      followable: true,
    },
  ];

  const featMatch = title.match(/\b(?:feat\.?|ft\.?|featuring)\s+([^()[\]]+)/i);
  if (featMatch?.[1]) {
    const featured = featMatch[1]
      .replace(/\s*-\s*.*$/, '')
      .trim();
    if (featured && featured.toLowerCase() !== mainArtist.toLowerCase()) {
      entries.push({
        name: featured,
        roles: 'Featured Artist',
        followable: true,
      });
    }
  }

  if (
    cleanedChannel &&
    cleanedChannel.toLowerCase() !== mainArtist.toLowerCase() &&
    !cleanedChannel.toLowerCase().includes(mainArtist.toLowerCase())
  ) {
    entries.push({
      name: cleanedChannel,
      roles: 'Label / Publisher',
      followable: false,
    });
  }

  return { mainArtist, songName, entries };
}
