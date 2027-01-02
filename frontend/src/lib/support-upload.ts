import { SUPPORT_UPLOAD_LIMITS } from '@poultry/shared';
import { API_BASE, getAccessToken } from './api';

export interface PendingAttachment {
  id: string;
  file: File;
  kind: 'photo' | 'clip';
  status: 'ready' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
}

/** Compress large images in the browser using canvas so they fit under the 1 MB limit */
export async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= SUPPORT_UPLOAD_LIMITS.maxPhotoBytes) {
    return file;
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas not available'));
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('Image compression failed'));
          const compressed = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
            type: 'image/jpeg',
          });
          resolve(compressed);
        },
        'image/jpeg',
        0.78,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image file'));
    };
    img.src = objectUrl;
  });
}

export async function prepareAttachment(
  rawFile: File,
  existing: PendingAttachment[],
): Promise<{ ok: true; item: PendingAttachment } | { ok: false; error: string }> {
  const isPhoto = (SUPPORT_UPLOAD_LIMITS.allowedPhotoMimes as readonly string[]).includes(rawFile.type);
  const isClip = (SUPPORT_UPLOAD_LIMITS.allowedClipMimes as readonly string[]).includes(rawFile.type);

  if (!isPhoto && !isClip) {
    return {
      ok: false,
      error: 'Only JPG, PNG, WebP photos and MP4, WebM video clips are allowed.',
    };
  }

  const photoCount = existing.filter((a) => a.kind === 'photo').length;
  const clipCount = existing.filter((a) => a.kind === 'clip').length;

  if (isPhoto) {
    if (photoCount >= SUPPORT_UPLOAD_LIMITS.maxPhotos) {
      return { ok: false, error: `Maximum ${SUPPORT_UPLOAD_LIMITS.maxPhotos} photos allowed.` };
    }
    try {
      const processed = await compressImageIfNeeded(rawFile);
      if (processed.size > SUPPORT_UPLOAD_LIMITS.maxPhotoBytes) {
        return { ok: false, error: 'Photo is still larger than 1 MB after compression.' };
      }
      return {
        ok: true,
        item: {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file: processed,
          kind: 'photo',
          status: 'ready',
          progress: 0,
        },
      };
    } catch (e: any) {
      return { ok: false, error: e?.message ?? 'Failed to process photo.' };
    }
  }

  if (clipCount >= SUPPORT_UPLOAD_LIMITS.maxClips) {
    return { ok: false, error: `Maximum ${SUPPORT_UPLOAD_LIMITS.maxClips} video clips allowed.` };
  }
  if (rawFile.size > SUPPORT_UPLOAD_LIMITS.maxClipBytes) {
    return { ok: false, error: 'Video clip exceeds 2 MB limit. Please upload a shorter clip.' };
  }
  return {
    ok: true,
    item: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: rawFile,
      kind: 'clip',
      status: 'ready',
      progress: 0,
    },
  };
}

/** Upload ONE file per request to GridFS with progress updates */
export function uploadTicketAttachment(
  ticketId: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<{ fileId: string; filename: string; mimeType: string; kind: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/v1/support/tickets/${ticketId}/attachments`);
    xhr.withCredentials = true;
    const token = getAccessToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          resolve(json.attachment);
        } catch {
          reject(new Error('Invalid upload response'));
        }
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err?.error?.messageEn ?? `Upload failed (${xhr.status})`));
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(file);
  });
}
