import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import { saveUploadedImage } from '@/lib/uploads';

const AI_SERVER_URL = (
  process.env.AI_IMAGE_SERVER_URL || 'http://127.0.0.1:8090'
).replace(/\/+$/, '');

function inferMime(source: string): string {
  const clean = source.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

async function loadSourceImageBytes(
  imageUrl: string
): Promise<{ bytes: Buffer; contentType: string; filename: string }> {
  if (imageUrl.startsWith('/template-assets/')) {
    const safeRelative = path
      .normalize(imageUrl.replace(/^\/+/, ''))
      .replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', safeRelative);
    const bytes = await fs.readFile(fullPath);
    return {
      bytes,
      contentType: inferMime(fullPath),
      filename: path.basename(fullPath),
    };
  }

  const res = await fetch(imageUrl, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Could not load source image (HTTP ${res.status})`);
  }
  const arr = await res.arrayBuffer();
  const headerType = res.headers.get('content-type')?.split(';')[0]?.trim();
  const filename =
    path.basename(imageUrl.split('?')[0]).replace(/[^a-z0-9._-]/gi, '_') ||
    'source.jpg';
  return {
    bytes: Buffer.from(arr),
    contentType: headerType || inferMime(imageUrl),
    filename,
  };
}

export async function GET() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${AI_SERVER_URL}/health`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        return NextResponse.json(
          { online: false, error: `AI server returned HTTP ${res.status}` },
          { status: 200 }
        );
      }
      const data = await res.json();
      return NextResponse.json({ online: true, serverUrl: AI_SERVER_URL, ...data });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json({
      online: false,
      serverUrl: AI_SERVER_URL,
      error: 'AI server is offline. Start it with: pnpm run ai',
    });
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
      imageUrl?: string;
      previewOnly?: boolean;
      options?: {
        removeBg?: boolean;
        model?: string;
        bgColor?: string;
        paddingPct?: number;
        addShadow?: boolean;
        shadowOpacity?: number;
        aspectRatio?: string;
        brightness?: number;
        contrast?: number;
        sharpness?: number;
        saturation?: number;
        autoEnhance?: boolean;
        outputFormat?: 'webp' | 'png' | 'jpeg';
        quality?: number;
      };
    };

    const storeSlug = body.storeSlug?.trim() || 'demo-store';
    const imageUrl = body.imageUrl?.trim() || '';
    if (!imageUrl) {
      return NextResponse.json(
        { error: 'imageUrl is required' },
        { status: 400 }
      );
    }

    const { bytes, contentType, filename } = await loadSourceImageBytes(imageUrl);
    const opts = body.options ?? {};
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(bytes)], { type: contentType }),
      filename
    );
    form.append('remove_bg', String(Boolean(opts.removeBg)));
    form.append('model', opts.model || 'u2netp');
    form.append('bg_color', opts.bgColor || 'transparent');
    form.append('padding_pct', String(opts.paddingPct ?? 0));
    form.append('add_shadow', String(Boolean(opts.addShadow)));
    form.append('shadow_opacity', String(opts.shadowOpacity ?? 28));
    form.append('aspect_ratio', opts.aspectRatio || 'original');
    form.append('brightness', String(opts.brightness ?? 1));
    form.append('contrast', String(opts.contrast ?? 1));
    form.append('sharpness', String(opts.sharpness ?? 1));
    form.append('saturation', String(opts.saturation ?? 1));
    form.append('auto_enhance', String(Boolean(opts.autoEnhance)));
    form.append('output_format', opts.outputFormat || 'webp');
    form.append('quality', String(opts.quality ?? 90));

    let aiRes: Response;
    try {
      aiRes = await fetch(`${AI_SERVER_URL}/process`, {
        method: 'POST',
        body: form,
        cache: 'no-store',
      });
    } catch {
      return NextResponse.json(
        {
          error:
            'Could not reach PixForge AI server. Start it with: pnpm run ai',
        },
        { status: 503 }
      );
    }

    if (!aiRes.ok) {
      const detail = await aiRes.json().catch(() => null);
      return NextResponse.json(
        {
          error:
            (detail && typeof detail.detail === 'string' && detail.detail) ||
            `AI processing failed (HTTP ${aiRes.status})`,
        },
        { status: aiRes.status }
      );
    }

    const outBytes = Buffer.from(await aiRes.arrayBuffer());
    const outMime = aiRes.headers.get('content-type') || 'image/webp';
    const processingMs = Number(aiRes.headers.get('x-processing-ms') || '0');
    const usedModel = aiRes.headers.get('x-ai-model') || 'none';

    if (body.previewOnly) {
      const dataUrl = `data:${outMime};base64,${outBytes.toString('base64')}`;
      return NextResponse.json({
        ok: true,
        previewUrl: dataUrl,
        processingMs,
        model: usedModel,
        sizeBytes: outBytes.length,
      });
    }

    const ext =
      outMime.includes('png') ? 'png' : outMime.includes('jpeg') ? 'jpg' : 'webp';
    const baseName = path.basename(filename, path.extname(filename)) || 'image';
    const outFile = new File([new Uint8Array(outBytes)], `${baseName}_ai.${ext}`, {
      type: outMime,
    });
    const uploaded = await saveUploadedImage({ storeSlug, file: outFile });
    if (!uploaded.ok || !uploaded.url) {
      return NextResponse.json(
        { error: uploaded.error || 'Failed to save edited image to bucket' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      processingMs,
      model: usedModel,
      sizeBytes: outBytes.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI image edit failed' },
      { status: 500 }
    );
  }
}
