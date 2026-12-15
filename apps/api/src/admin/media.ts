import { del, issueSignedToken, presignUrl } from '@vercel/blob';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import type { IncomingMessage } from 'node:http';

/** Slides live in a private Vercel Blob store under this folder. */
const FOLDER = 'efn-qms/';
export const MEDIA_URL_PREFIX = '/api/public/media/';
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
/** Upload name, e.g. `slide-AbC123.jpg`; keeps paths flat and safe. */
export const MEDIA_NAME = /^[\w-]+\.(jpg|jpeg|png|webp|gif|mp4|webm)$/i;

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
];

export function mediaKind(name: string): 'image' | 'video' {
  return /\.(mp4|webm)$/i.test(name) ? 'video' : 'image';
}

/** Issues a client-upload token. The caller must already be an admin. */
export function uploadToken(request: IncomingMessage, body: HandleUploadBody) {
  return handleUpload({
    request,
    body,
    onBeforeGenerateToken: (pathname) => {
      if (
        !pathname.startsWith(FOLDER) ||
        !MEDIA_NAME.test(pathname.slice(FOLDER.length))
      )
        throw new Error('Nama file tidak valid');
      return Promise.resolve({
        allowedContentTypes: ALLOWED_TYPES,
        maximumSizeInBytes: MAX_UPLOAD_BYTES,
        addRandomSuffix: true,
      });
    },
  });
}

/** Short-lived URL the display can load directly (no bytes through the API). */
export async function mediaUrl(name: string, ttlMs: number): Promise<string> {
  const pathname = FOLDER + name;
  const validUntil = Date.now() + ttlMs;
  const token = await issueSignedToken({
    pathname,
    operations: ['get'],
    validUntil,
  });
  const { presignedUrl } = await presignUrl(token, {
    operation: 'get',
    pathname,
    access: 'private',
    validUntil,
  });
  return presignedUrl;
}

export async function deleteMedia(url: string): Promise<void> {
  if (!url.startsWith(MEDIA_URL_PREFIX)) return;
  await del(FOLDER + url.slice(MEDIA_URL_PREFIX.length)).catch(() => undefined);
}
