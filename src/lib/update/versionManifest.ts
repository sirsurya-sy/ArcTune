import packageMeta from '../../../package.json';

export const CURRENT_APP_VERSION = packageMeta.version;
export const GITHUB_RELEASES_URL = 'https://github.com/sirsurya-sy/ArcTune/releases/latest';
export const CHANGELOG_PAGE_URL = 'https://github.com/sirsurya-sy/ArcTune/blob/main/CHANGELOG.md';

export interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  normalized: string;
}

export interface ChangelogEntry {
  version: string;
  releaseDate: string;
  category: string;
  summary: string;
  notes: string[];
}

export interface UpdateManifest {
  latestVersion: string;
  currentVersion: string;
  releaseDate: string;
  category: string;
  summary: string;
  releaseNotes: string[];
  updateAvailable: boolean;
  downloadUrl: string;
  changelogUrl: string;
  publishedAt: string;
}

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const MAX_TEXT_LEN = 320;
const MAX_NOTES = 12;

/** Parse and validate a SemVer string such as `0.2.0` or `v1.2.3-beta.1`. */
export function parseSemver(input: unknown): ParsedSemver | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = SEMVER_RE.exec(trimmed);
  if (!match) return null;

  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = Number.parseInt(match[3], 10);
  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return null;
  }
  const prerelease = match[4] ? match[4].trim() : null;
  const normalized = `${major}.${minor}.${patch}${prerelease ? `-${prerelease}` : ''}`;
  return { major, minor, patch, prerelease, normalized };
}

function comparePrerelease(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;

  const partsA = a.split('.');
  const partsB = b.split('.');
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i += 1) {
    const segA = partsA[i];
    const segB = partsB[i];
    if (segA === undefined) return -1;
    if (segB === undefined) return 1;

    const numA = /^\d+$/.test(segA) ? Number.parseInt(segA, 10) : null;
    const numB = /^\d+$/.test(segB) ? Number.parseInt(segB, 10) : null;

    if (numA !== null && numB !== null) {
      if (numA !== numB) return numA > numB ? 1 : -1;
    } else if (numA !== null) {
      return -1;
    } else if (numB !== null) {
      return 1;
    } else if (segA !== segB) {
      return segA > segB ? 1 : -1;
    }
  }
  return 0;
}

/** Compare two valid SemVer strings (`1` if a > b, `-1` if a < b, `0` if equal, `null` if invalid). */
export function compareSemver(a: string, b: string): number | null {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) return null;

  if (parsedA.major !== parsedB.major) return parsedA.major > parsedB.major ? 1 : -1;
  if (parsedA.minor !== parsedB.minor) return parsedA.minor > parsedB.minor ? 1 : -1;
  if (parsedA.patch !== parsedB.patch) return parsedA.patch > parsedB.patch ? 1 : -1;
  return comparePrerelease(parsedA.prerelease, parsedB.prerelease);
}

/** Return true only when `latest` is a valid SemVer strictly greater than `current`. */
export function isNewerVersion(latest: string, current: string): boolean {
  const diff = compareSemver(latest, current);
  return diff !== null && diff > 0;
}

function sanitizePlainText(input: unknown, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input
    .replace(/[<>`]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > MAX_TEXT_LEN ? `${cleaned.slice(0, MAX_TEXT_LEN - 1)}…` : cleaned;
}

/** Allow only trusted HTTPS ArcTune release/deployment URLs; never allow `javascript:` or unknown hosts. */
export function sanitizeTrustedReleaseUrl(input: unknown, fallback = GITHUB_RELEASES_URL): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return fallback;
    const host = url.hostname.toLowerCase();
    if (
      host === 'github.com' &&
      url.pathname.toLowerCase().startsWith('/sirsurya-sy/arctune/')
    ) {
      return url.toString();
    }
    if (host === 'arctune-music.vercel.app') {
      return url.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/** Parse structured SemVer sections from `CHANGELOG.md` without executing markup or scripts. */
export function parseChangelog(markdown: string): ChangelogEntry[] {
  if (typeof markdown !== 'string' || !markdown.trim()) return [];
  const lines = markdown.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];

  let current: ChangelogEntry | null = null;
  let section: 'none' | 'category' | 'summary' | 'notes' = 'none';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const versionMatch = /^##\s+\[([^\]]+)\](?:\s*-\s*([0-9-]+))?/i.exec(line);
    if (versionMatch) {
      if (current) entries.push(current);
      const parsedVersion = parseSemver(versionMatch[1]);
      current = {
        version: parsedVersion ? parsedVersion.normalized : sanitizePlainText(versionMatch[1]),
        releaseDate: sanitizePlainText(versionMatch[2] ?? '', ''),
        category: '',
        summary: '',
        notes: [],
      };
      section = 'none';
      continue;
    }

    if (!current) continue;

    if (line.startsWith('### ')) {
      const heading = line.slice(4).trim().toLowerCase();
      if (heading === 'category') {
        section = 'category';
      } else if (heading === 'summary') {
        section = 'summary';
      } else {
        section = 'notes';
      }
      continue;
    }

    if (!line) continue;

    if (section === 'category' && !current.category) {
      current.category = sanitizePlainText(line);
    } else if (section === 'summary' && !current.summary) {
      current.summary = sanitizePlainText(line);
    } else if (/^[-*]\s+/.test(line) && current.notes.length < MAX_NOTES) {
      const item = sanitizePlainText(line.replace(/^[-*]\s+/, ''));
      if (item) current.notes.push(item);
    }
  }

  if (current) entries.push(current);

  return entries
    .filter((entry) => parseSemver(entry.version) !== null)
    .map((entry) => ({
      ...entry,
      summary:
        entry.summary ||
        entry.category ||
        entry.notes[0] ||
        `ArcTune v${entry.version} release`,
    }));
}

/** Build the server/static update manifest anchored to `package.json` and `CHANGELOG.md`. */
export function buildUpdateManifest(options: {
  changelogMarkdown: string;
  latestVersion?: string;
  clientCurrentVersion?: string;
}): UpdateManifest {
  const canonicalVersion =
    parseSemver(options.latestVersion ?? CURRENT_APP_VERSION)?.normalized ?? CURRENT_APP_VERSION;
  const entries = parseChangelog(options.changelogMarkdown);
  const matching =
    entries.find((item) => item.version === canonicalVersion) ?? entries[0] ?? null;

  const currentVer =
    parseSemver(options.clientCurrentVersion ?? '')?.normalized ?? canonicalVersion;

  return {
    latestVersion: canonicalVersion,
    currentVersion: currentVer,
    releaseDate: matching?.releaseDate || new Date().toISOString().slice(0, 10),
    category: matching?.category || 'PATCH',
    summary: matching?.summary || `ArcTune v${canonicalVersion} is available.`,
    releaseNotes: matching?.notes.length
      ? matching.notes
      : [`Updated ArcTune to v${canonicalVersion}.`],
    updateAvailable: isNewerVersion(canonicalVersion, currentVer),
    downloadUrl: GITHUB_RELEASES_URL,
    changelogUrl: CHANGELOG_PAGE_URL,
    publishedAt: new Date().toISOString(),
  };
}

/** Validate and normalize a remote manifest payload returned by `/api/version` or `version.json`. */
export function validateUpdateManifest(
  raw: unknown,
  currentVersion: string = CURRENT_APP_VERSION,
): UpdateManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = (raw as { data?: unknown }).data ?? raw;
  if (!candidate || typeof candidate !== 'object') return null;

  const record = candidate as Record<string, unknown>;
  const latestParsed = parseSemver(record.latestVersion);
  const currentParsed = parseSemver(currentVersion);
  if (!latestParsed || !currentParsed) return null;

  const rawNotes = Array.isArray(record.releaseNotes) ? record.releaseNotes : [];
  const releaseNotes = rawNotes
    .map((item) => sanitizePlainText(item))
    .filter(Boolean)
    .slice(0, MAX_NOTES);

  const summary =
    sanitizePlainText(record.summary) ||
    releaseNotes[0] ||
    `ArcTune v${latestParsed.normalized} is ready.`;

  return {
    latestVersion: latestParsed.normalized,
    currentVersion: currentParsed.normalized,
    releaseDate: sanitizePlainText(record.releaseDate, ''),
    category: sanitizePlainText(record.category, 'UPDATE'),
    summary,
    releaseNotes: releaseNotes.length > 0 ? releaseNotes : [summary],
    updateAvailable: isNewerVersion(latestParsed.normalized, currentParsed.normalized),
    downloadUrl: sanitizeTrustedReleaseUrl(record.downloadUrl, GITHUB_RELEASES_URL),
    changelogUrl: sanitizeTrustedReleaseUrl(record.changelogUrl, CHANGELOG_PAGE_URL),
    publishedAt: sanitizePlainText(record.publishedAt, ''),
  };
}

/** Convert a GitHub Releases API response (`tag_name`, `body`, `published_at`, `html_url`) into a safe `UpdateManifest`. */
export function validateGitHubReleaseManifest(
  raw: unknown,
  currentVersion: string = CURRENT_APP_VERSION,
): UpdateManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const parsedTag = parseSemver(record.tag_name);
  const parsedCurrent = parseSemver(currentVersion);
  if (!parsedTag || !parsedCurrent) return null;

  const body = typeof record.body === 'string' ? record.body : '';
  const bodyLines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^[-*]\s+/.test(l))
    .map((l) => sanitizePlainText(l.replace(/^[-*]\s+/, '')))
    .filter(Boolean)
    .slice(0, MAX_NOTES);

  const releaseDate =
    typeof record.published_at === 'string' && record.published_at.length >= 10
      ? record.published_at.slice(0, 10)
      : '';

  const summary =
    sanitizePlainText(record.name) ||
    bodyLines[0] ||
    `ArcTune v${parsedTag.normalized} Desktop Release`;

  return {
    latestVersion: parsedTag.normalized,
    currentVersion: parsedCurrent.normalized,
    releaseDate,
    category: 'DESKTOP RELEASE',
    summary,
    releaseNotes: bodyLines.length > 0 ? bodyLines : [summary],
    updateAvailable: isNewerVersion(parsedTag.normalized, parsedCurrent.normalized),
    downloadUrl: sanitizeTrustedReleaseUrl(record.html_url, GITHUB_RELEASES_URL),
    changelogUrl: CHANGELOG_PAGE_URL,
    publishedAt: sanitizePlainText(record.published_at, ''),
  };
}
