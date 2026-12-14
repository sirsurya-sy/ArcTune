export interface LyricLine {
  timeSec: number;
  text: string;
}

export interface LyricsPayload {
  trackTitle: string;
  artist: string;
  synced: boolean;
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

/** Parse an LRC timestamped lyrics string into sorted LyricLine entries. */
export function parseLrcLines(rawLrc: string): LyricLine[] {
  const entries: LyricLine[] = [];
  for (const rawLine of rawLrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    LRC_TIME_TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null = LRC_TIME_TAG_RE.exec(rawLine);
    while (match !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      if (Number.isFinite(minutes) && Number.isFinite(seconds)) {
        timestamps.push(minutes * 60 + seconds + frac);
      }
      match = LRC_TIME_TAG_RE.exec(rawLine);
    }

    const cleanedText = rawLine.replace(LRC_TIME_TAG_RE, '').trim();
    if (!cleanedText || timestamps.length === 0) continue;

    for (const timeSec of timestamps) {
      entries.push({ timeSec, text: cleanedText });
    }
  }

  return entries.sort((a, b) => a.timeSec - b.timeSec);
}

/** Find the index of the currently active lyric line at playback position currentTimeSec. */
export function findActiveLyricIndex(lines: readonly LyricLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  const cursor = currentTimeSec + 0.18;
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
