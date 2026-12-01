import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join } from 'path';

export const GEAR_UPLOAD_DIR = join(process.cwd(), 'uploads', 'gear');

const ALLOWED = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

export const gearImageOptions = {
  storage: diskStorage({
    destination: (
      _req: unknown,
      _file: unknown,
      cb: (error: Error | null, destination: string) => void,
    ) => {
      mkdirSync(GEAR_UPLOAD_DIR, { recursive: true });
      cb(null, GEAR_UPLOAD_DIR);
    },
    filename: (
      _req: unknown,
      file: { mimetype: string; originalname: string },
      cb: (error: Error | null, filename: string) => void,
    ) => {
      const ext =
        ALLOWED.get(file.mimetype) ?? extname(file.originalname).toLowerCase();
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
};

export function assertGearImage(file?: { mimetype: string; filename: string }) {
  if (!file) return;
  if (!ALLOWED.has(file.mimetype)) {
    removeStoredImage(`/uploads/gear/${file.filename}`);
    throw new BadRequestException('Format gambar harus JPG, PNG, atau WebP');
  }
}

export function publicImagePath(filename: string) {
  return `/uploads/gear/${filename}`;
}

export function removeStoredImage(imagePath: string | null | undefined) {
  if (!imagePath?.startsWith('/uploads/gear/')) return;
  const filename = imagePath.slice('/uploads/gear/'.length);
  if (!filename || filename.includes('..') || /[\\/]/.test(filename)) return;
  const full = join(GEAR_UPLOAD_DIR, filename);
  if (existsSync(full)) unlinkSync(full);
}
