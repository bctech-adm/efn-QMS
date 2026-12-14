import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

export const MEDIA_URL_PREFIX = '/api/public/media/';
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

const EXT_BY_MIME: Record<string, { ext: string; kind: 'image' | 'video' }> = {
  'image/jpeg': { ext: 'jpg', kind: 'image' },
  'image/png': { ext: 'png', kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'image/gif': { ext: 'gif', kind: 'image' },
  'video/mp4': { ext: 'mp4', kind: 'video' },
  'video/webm': { ext: 'webm', kind: 'video' },
};

export function uploadDir(): string {
  return resolve(process.env.UPLOAD_DIR ?? 'uploads');
}

export function mediaKind(mime: string) {
  return EXT_BY_MIME[mime];
}

/** Saves an upload under a random name; returns its public URL. */
export async function saveMedia(
  buffer: Buffer,
  mime: string,
): Promise<{ url: string; kind: 'image' | 'video' }> {
  const info = EXT_BY_MIME[mime];
  if (!info) throw new Error(`Unsupported type ${mime}`);
  const name = `${randomBytes(12).toString('hex')}.${info.ext}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(resolve(uploadDir(), name), buffer);
  return { url: MEDIA_URL_PREFIX + name, kind: info.kind };
}

export async function deleteMedia(url: string): Promise<void> {
  if (!url.startsWith(MEDIA_URL_PREFIX)) return;
  await unlink(resolve(uploadDir(), basename(url))).catch(() => undefined);
}
