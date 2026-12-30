import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env';

/** Locate the server package root (works from src/ via tsx/vitest and from the bundled dist/). */
function findServerRoot() {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const pkgPath = path.join(dir, 'package.json');
    if (existsSync(pkgPath)) {
      try {
        if (JSON.parse(readFileSync(pkgPath, 'utf8')).name === '@shop/server') return dir;
      } catch {
        // ignore malformed package.json and keep walking up
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
}

export const SERVER_ROOT = findServerRoot();
export const UPLOADS_DIR = env.UPLOADS_DIR ? path.resolve(env.UPLOADS_DIR) : path.join(SERVER_ROOT, 'uploads');
export const CLIENT_DIST_DIR = path.resolve(SERVER_ROOT, '../client/dist');
