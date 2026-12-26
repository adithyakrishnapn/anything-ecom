import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { requireArriRpc } from '@/lib/arriRpc';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import { savePersistedPage } from '@/lib/pagePersistence';
import { revalidateStoreSeo } from '@/lib/seoPersistence';

const IMAGE_KEY_NAMES = new Set([
  'src',
  'image',
  'heroImage',
  'coverImage',
  'bgImage',
  'backgroundImage',
  'logo',
  'avatar',
  'thumbnail',
  'poster',
]);

function inferContentType(filePathOrUrl: string, fallback = 'image/jpeg'): string {
  const clean = filePathOrUrl.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  return fallback;
}

function inferFilename(sourceUrl: string): string {
  const cleanPath = sourceUrl.split('?')[0];
  const base = path.basename(cleanPath).replace(/[^a-z0-9._-]/gi, '_');
  if (base && /\.[a-z0-9]{2,5}$/i.test(base)) {
    return base;
  }
  return `template_asset_${Date.now()}.jpg`;
}

function shouldUploadAsset(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Already hosted in backend-service storage bucket
  if (trimmed.includes('/storage/v1/object/public/')) return false;
  // Inline data URIs don't need fetching
  if (trimmed.startsWith('data:')) return false;
  return (
    trimmed.startsWith('/template-assets/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  );
}

function collectAssetUrls(node: unknown, urls: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectAssetUrls(item, urls);
    return;
  }
  const obj = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      if (IMAGE_KEY_NAMES.has(key) && shouldUploadAsset(value)) {
        urls.add(value.trim());
      } else if (key === 'backgroundImage' || value.includes('url(')) {
        const match = value.match(/url\((['"]?)([^'")]+)\1\)/);
        if (match && shouldUploadAsset(match[2])) {
          urls.add(match[2].trim());
        }
      }
    } else if (value && typeof value === 'object') {
      collectAssetUrls(value, urls);
    }
  }
}

function rewriteAssetUrls(node: unknown, urlMap: Map<string, string>): unknown {
  if (typeof node === 'string') {
    if (urlMap.has(node.trim())) {
      return urlMap.get(node.trim())!;
    }
    if (node.includes('url(')) {
      return node.replace(/url\((['"]?)([^'")]+)\1\)/g, (full, quote, rawUrl) => {
        const replacement = urlMap.get(String(rawUrl).trim());
        return replacement ? `url(${quote}${replacement}${quote})` : full;
      });
    }
    return node;
  }
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    return node.map((item) => rewriteAssetUrls(item, urlMap));
  }
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    result[key] = rewriteAssetUrls(value, urlMap);
  }
  return result;
}

async function loadAssetBytes(
  sourceUrl: string
): Promise<{ bytes: Buffer; contentType: string; filename: string }> {
  if (sourceUrl.startsWith('/template-assets/')) {
    const safeRelative = path
      .normalize(sourceUrl.replace(/^\/+/, ''))
      .replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', safeRelative);
    const bytes = await fs.readFile(fullPath);
    return {
      bytes,
      contentType: inferContentType(fullPath),
      filename: inferFilename(sourceUrl),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(sourceUrl, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Failed to fetch template image (${res.status}): ${sourceUrl}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const headerType = res.headers.get('content-type')?.split(';')[0]?.trim();
    return {
      bytes: Buffer.from(arrayBuffer),
      contentType: inferContentType(sourceUrl, headerType || 'image/jpeg'),
      filename: inferFilename(sourceUrl),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json(
      { error: access.reason || 'Forbidden' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      storeSlug?: string;
      pageSlug?: string;
      title?: string;
      treeJson?: string;
    };

    if (!body.storeSlug || !body.pageSlug || !body.treeJson) {
      return NextResponse.json(
        { error: 'storeSlug, pageSlug, and treeJson are required.' },
        { status: 400 }
      );
    }

    const parsedTree = JSON.parse(body.treeJson) as unknown;
    const assetUrls = new Set<string>();
    collectAssetUrls(parsedTree, assetUrls);

    const urlMap = new Map<string, string>();
    for (const sourceUrl of assetUrls) {
      const { bytes, contentType, filename } = await loadAssetBytes(sourceUrl);
      const uploaded = await requireArriRpc<{
        ok: boolean;
        url: string;
        error?: string;
      }>('stores/uploadAsset', {
        storeSlug: body.storeSlug,
        filename,
        contentType,
        base64Data: bytes.toString('base64'),
      });
      if (!uploaded.ok || !uploaded.url) {
        throw new Error(
          uploaded.error || `Failed to upload template asset ${filename}`
        );
      }
      urlMap.set(sourceUrl, uploaded.url);
    }

    const rewrittenTree = rewriteAssetUrls(parsedTree, urlMap);
    const rewrittenTreeJson = JSON.stringify(rewrittenTree);

    const result = await savePersistedPage({
      storeSlug: body.storeSlug,
      pageSlug: body.pageSlug,
      title: body.title || 'Storefront',
      treeJson: rewrittenTreeJson,
      summary: `Applied template (${urlMap.size} asset${urlMap.size === 1 ? '' : 's'} uploaded)`,
    });
    revalidateStoreSeo(body.storeSlug, [
      `/store/${body.storeSlug}/${body.pageSlug}`,
    ]);

    return NextResponse.json({
      ...result,
      uploadedCount: urlMap.size,
      urlMap: Object.fromEntries(urlMap),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to apply template' },
      { status: 500 }
    );
  }
}
