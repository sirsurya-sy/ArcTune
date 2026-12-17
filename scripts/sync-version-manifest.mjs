import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const changelogPath = path.join(rootDir, 'CHANGELOG.md');
const changelogMarkdown = fs.existsSync(changelogPath)
  ? fs.readFileSync(changelogPath, 'utf8')
  : '';

function sanitizeText(value) {
  return String(value ?? '')
    .replace(/[<>`]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTopChangelogEntry(markdown, targetVersion) {
  const lines = markdown.split(/\r?\n/);
  let active = null;
  let section = 'none';
  const entries = [];

  for (const raw of lines) {
    const line = raw.trim();
    const header = /^##\s+\[([^\]]+)\](?:\s*-\s*([0-9-]+))?/i.exec(line);
    if (header) {
      if (active) entries.push(active);
      active = {
        version: header[1].replace(/^v/i, '').trim(),
        releaseDate: (header[2] ?? '').trim(),
        category: '',
        summary: '',
        notes: [],
      };
      section = 'none';
      continue;
    }
    if (!active) continue;
    if (line.startsWith('### ')) {
      const h = line.slice(4).trim().toLowerCase();
      section = h === 'category' ? 'category' : h === 'summary' ? 'summary' : 'notes';
      continue;
    }
    if (!line) continue;
    if (section === 'category' && !active.category) {
      active.category = sanitizeText(line);
    } else if (section === 'summary' && !active.summary) {
      active.summary = sanitizeText(line);
    } else if (/^[-*]\s+/.test(line) && active.notes.length < 12) {
      const clean = sanitizeText(line.replace(/^[-*]\s+/, ''));
      if (clean) active.notes.push(clean);
    }
  }
  if (active) entries.push(active);

  return entries.find((item) => item.version === targetVersion) ?? entries[0] ?? null;
}

const version = String(pkg.version).trim();
const match = parseTopChangelogEntry(changelogMarkdown, version);

const manifest = {
  latestVersion: version,
  currentVersion: version,
  releaseDate: match?.releaseDate || new Date().toISOString().slice(0, 10),
  category: match?.category || 'RELEASE',
  summary: match?.summary || match?.category || match?.notes?.[0] || `ArcTune v${version}`,
  releaseNotes: match?.notes?.length ? match.notes : [`Updated ArcTune to v${version}.`],
  updateAvailable: false,
  downloadUrl: 'https://github.com/sirsurya-sy/ArcTune/releases/latest',
  changelogUrl: 'https://github.com/sirsurya-sy/ArcTune/blob/main/CHANGELOG.md',
  publishedAt: new Date().toISOString(),
};

const outPath = path.join(rootDir, 'public', 'version.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Synced public/version.json -> v${version}`);
