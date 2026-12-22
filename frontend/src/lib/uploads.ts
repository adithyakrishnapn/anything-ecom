import { requireArriRpc } from './arriRpc';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB

export async function saveUploadedImage(options: {
  storeSlug: string;
  file: File;
}): Promise<{ ok: boolean; url?: string; error?: string }> {
  const { storeSlug, file } = options;
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error: `Unsupported image type "${file.type}". Allowed: JPG, PNG, WebP, GIF, SVG.`,
    };
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: 'Image size must be between 1 byte and 10 MB.',
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const res = await requireArriRpc<{ ok: boolean; url: string; error?: string }>(
    'stores/uploadAsset',
    {
      storeSlug,
      filename: file.name || 'image.png',
      contentType: file.type,
      base64Data: buffer.toString('base64'),
    }
  );

  if (!res.ok || !res.url) {
    return { ok: false, error: res.error || 'Asset upload failed' };
  }
  return { ok: true, url: res.url };
}
