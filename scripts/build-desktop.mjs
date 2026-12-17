import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const apiDir = path.join(rootDir, 'src', 'app', 'api');
const tmpDir = path.join(rootDir, '.desktop-build-tmp');
const parkedApiDir = path.join(tmpDir, 'api');
const nextTypesDir = path.join(rootDir, '.next');
const outDir = path.join(rootDir, 'out');

function removeIfExists(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

/**
 * Next.js 16 static export writes segment RSC files as nested folders
 * (e.g. `out/settings/__next.settings/__PAGE__.txt`), while the client router
 * requests dot-joined filenames (`/settings/__next.settings.__PAGE__.txt`).
 * Duplicate those files alongside the route directory so embedded Tauri assets match 1:1.
 */
function aliasNextRscPayloads(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (!entry.isDirectory()) continue;

    if (entry.name.startsWith('__next.')) {
      const stack = [fullPath];
      while (stack.length > 0) {
        const current = stack.pop();
        for (const child of fs.readdirSync(current, { withFileTypes: true })) {
          const childPath = path.join(current, child.name);
          if (child.isDirectory()) {
            stack.push(childPath);
          } else if (child.isFile() && child.name.endsWith('.txt')) {
            const relFromSegment = path.relative(fullPath, childPath).split(path.sep).join('.');
            const aliasPath = path.join(dir, `${entry.name}.${relFromSegment}`);
            if (!fs.existsSync(aliasPath)) {
              fs.copyFileSync(childPath, aliasPath);
            }
          }
        }
      }
    } else {
      aliasNextRscPayloads(fullPath);
    }
  }
}

let parkedApi = false;

try {
  // Recover from any interrupted previous desktop build before starting.
  if (!fs.existsSync(apiDir) && fs.existsSync(parkedApiDir)) {
    fs.mkdirSync(path.dirname(apiDir), { recursive: true });
    fs.renameSync(parkedApiDir, apiDir);
  }

  // Next.js static export rejects dynamic Request-dependent Route Handlers in src/app/api.
  if (fs.existsSync(apiDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
    removeIfExists(parkedApiDir);
    fs.renameSync(apiDir, parkedApiDir);
    parkedApi = true;
  }

  // Clear stale .next cache so generated route types match the desktop export tree.
  removeIfExists(nextTypesDir);

  execSync('node scripts/sync-version-manifest.mjs', {
    cwd: rootDir,
    stdio: 'inherit',
  });

  execSync('npx next build', {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      ARCTUNE_DESKTOP_BUILD: '1',
      NEXT_PUBLIC_DESKTOP_PROXY: '1',
    },
  });

  aliasNextRscPayloads(outDir);
} finally {
  if (parkedApi && fs.existsSync(parkedApiDir)) {
    fs.mkdirSync(path.dirname(apiDir), { recursive: true });
    fs.renameSync(parkedApiDir, apiDir);
  }
  removeIfExists(tmpDir);
}
