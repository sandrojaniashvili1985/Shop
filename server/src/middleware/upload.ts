import { mkdirSync } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { randomToken } from '../lib/crypto';
import { badRequest } from '../lib/errors';
import { UPLOADS_DIR } from '../lib/paths';

const ALLOWED: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const original = path.extname(file.originalname).toLowerCase();
    const ext = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(original) ? original : ALLOWED[file.mimetype];
    cb(null, `${Date.now()}-${randomToken(12)}${ext}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) cb(null, true);
    else cb(badRequest('Only JPEG, PNG, WebP or GIF images are allowed'));
  },
});
