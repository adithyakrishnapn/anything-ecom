import { NextResponse } from 'next/server';
import { assertStudioAccess } from '@/lib/auth/studioAuth';
import {
  deletePersistedPage,
  listPersistedPages,
  loadPersistedPage,
  savePersistedPage,
} from '@/lib/pagePersistence';
import { revalidateStoreSeo } from '@/lib/seoPersistence';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug') || 'demo-store';
  const pageSlug = searchParams.get('pageSlug');

  if (pageSlug) {
    const doc = await loadPersistedPage(storeSlug, pageSlug);
    return NextResponse.json({ page: doc });
  }

  const pages = await listPersistedPages(storeSlug);
  return NextResponse.json({ pages });
}

export async function POST(request: Request) {
  const access = await assertStudioAccess(request);
  if (!access.authorized) {
    return NextResponse.json({ error: access.reason || 'Forbidden' }, { status: 403 });
  }
  try {
    const body = (await request.json()) as {
      storeSlug?: string;
      pageSlug?: string;
      title?: string;
      treeJson?: string;
      sessionId?: string;
      summary?: string;
    };

    if (!body.storeSlug || !body.pageSlug || !body.treeJson) {
      return NextResponse.json(
        { error: 'storeSlug, pageSlug, and treeJson are required.' },
        { status: 400 }
      );
    }

    // Validate JSON before persisting
    JSON.parse(body.treeJson);

    const result = await savePersistedPage({
      storeSlug: body.storeSlug,
      pageSlug: body.pageSlug,
      title: body.title || 'Storefront',
      treeJson: body.treeJson,
      sessionId: body.sessionId,
      summary: body.summary,
    });
    revalidateStoreSeo(body.storeSlug, [`/store/${body.storeSlug}/${body.pageSlug}`]);

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save page' },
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
  const storeSlug = searchParams.get('storeSlug') || 'demo-store';
  const pageSlug = searchParams.get('pageSlug') || 'home';
  const deleted = await deletePersistedPage(storeSlug, pageSlug);
  revalidateStoreSeo(storeSlug, [`/store/${storeSlug}/${pageSlug}`]);
  return NextResponse.json({ deleted });
}
