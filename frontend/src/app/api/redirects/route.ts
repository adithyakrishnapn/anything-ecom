import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import {
  deleteStoreRedirect,
  listStoreRedirects,
  saveStoreRedirect,
} from '@/lib/seoPersistence';

const SaveRedirectSchema = z.object({
  id: z.string().optional(),
  storeSlug: z.string().min(1).default('demo-store'),
  fromPath: z.string().min(1).max(500),
  toPath: z.string().min(1).max(1000),
  statusCode: z.union([z.literal(301), z.literal(302)]).default(301),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const redirects = await listStoreRedirects(storeSlug);
  return NextResponse.json({ redirects });
}

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  try {
    const raw = await request.json();
    const parsed = SaveRedirectSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }
    const result = await saveStoreRedirect(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ redirect: result.redirect });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save redirect' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const id = searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }
  const deleted = await deleteStoreRedirect(storeSlug, id);
  return NextResponse.json({ deleted });
}
