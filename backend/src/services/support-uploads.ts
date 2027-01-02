import mongoose from 'mongoose';
import { Readable } from 'node:stream';
import { SUPPORT_UPLOAD_LIMITS } from '@poultry/shared';
import { ApiError } from '../lib/errors.js';

export type DetectedMedia = {
  kind: 'photo' | 'clip';
  mimeType: string;
  ext: string;
};

/** Inspect real binary magic bytes so renamed/spoofed files are rejected server-side */
export function detectMediaByMagicBytes(buf: Buffer): DetectedMedia | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { kind: 'photo', mimeType: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { kind: 'photo', mimeType: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { kind: 'photo', mimeType: 'image/webp', ext: 'webp' };
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { kind: 'clip', mimeType: 'video/webm', ext: 'webm' };
  }
  // MP4: 'ftyp' box at offset 4
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { kind: 'clip', mimeType: 'video/mp4', ext: 'mp4' };
  }

  return null;
}

export function getSupportBucket() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new ApiError(503, 'DB_UNAVAILABLE', 'Database not connected', 'डेटाबेस कनेक्ट नहीं है');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: 'support_attachments' });
}

export function validateAttachmentBuffer(
  buf: Buffer,
  existingAttachments: Array<{ kind: string }>,
): DetectedMedia {
  if (buf.length === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'File is empty.', 'फ़ाइल खाली है।');
  }
  const detected = detectMediaByMagicBytes(buf);
  if (!detected) {
    throw new ApiError(
      400,
      'INVALID_FILE_TYPE',
      'Only real JPG, PNG, WebP photos and MP4, WebM video clips are allowed.',
      'केवल असली JPG, PNG, WebP फोटो और MP4, WebM वीडियो की अनुमति है।',
    );
  }

  const photoCount = existingAttachments.filter((a) => a.kind === 'photo').length;
  const clipCount = existingAttachments.filter((a) => a.kind === 'clip').length;

  if (detected.kind === 'photo') {
    if (photoCount >= SUPPORT_UPLOAD_LIMITS.maxPhotos) {
      throw new ApiError(
        400,
        'TOO_MANY_PHOTOS',
        `Maximum ${SUPPORT_UPLOAD_LIMITS.maxPhotos} photos allowed per ticket.`,
        `प्रति टिकट अधिकतम ${SUPPORT_UPLOAD_LIMITS.maxPhotos} फोटो की अनुमति है।`,
      );
    }
    if (buf.length > SUPPORT_UPLOAD_LIMITS.maxPhotoBytes) {
      throw new ApiError(
        413,
        'PHOTO_TOO_LARGE',
        'Each photo must be 1 MB or smaller.',
        'प्रत्येक फोटो 1 MB या उससे छोटी होनी चाहिए।',
      );
    }
  } else {
    if (clipCount >= SUPPORT_UPLOAD_LIMITS.maxClips) {
      throw new ApiError(
        400,
        'TOO_MANY_CLIPS',
        `Maximum ${SUPPORT_UPLOAD_LIMITS.maxClips} video clips allowed per ticket.`,
        `प्रति टिकट अधिकतम ${SUPPORT_UPLOAD_LIMITS.maxClips} वीडियो क्लिप की अनुमति है।`,
      );
    }
    if (buf.length > SUPPORT_UPLOAD_LIMITS.maxClipBytes) {
      throw new ApiError(
        413,
        'CLIP_TOO_LARGE',
        'Each video clip must be 2 MB or smaller.',
        'प्रत्येक वीडियो क्लिप 2 MB या उससे छोटी होनी चाहिए।',
      );
    }
  }

  return detected;
}

export async function saveBufferToGridFs(
  buf: Buffer,
  filename: string,
  mimeType: string,
  metadata: Record<string, unknown>,
): Promise<string> {
  const bucket = getSupportBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: { ...metadata, contentType: mimeType },
    });
    Readable.from(buf)
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => resolve(String(uploadStream.id)));
  });
}
