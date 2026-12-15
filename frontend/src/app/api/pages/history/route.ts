import { NextResponse } from 'next/server';
import {
  listPersistedSnapshots,
  recordPersistedSnapshot,
  restorePersistedSnapshot,
} from '@/lib/pagePersistence';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug') || 'demo-store';
  const pageSlug = searchParams.get('pageSlug') || 'home';
  const snapshots = await listPersistedSnapshots(storeSlug, pageSlug);
  return NextResponse.json({ snapshots });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: 'record' | 'restore';
      storeSlug?: string;
      pageSlug?: string;
      sessionId?: string;
      source?: 'save' | 'ai';
      summary?: string;
      treeJson?: string;
      snapshotId?: string;
    };

    const storeSlug = body.storeSlug || 'demo-store';
    const pageSlug = body.pageSlug || 'home';

    if (body.action === 'restore') {
      if (!body.snapshotId) {
        return NextResponse.json({ error: 'snapshotId is required' }, { status: 400 });
      }
      const result = await restorePersistedSnapshot(storeSlug, pageSlug, body.snapshotId);
      return NextResponse.json(result);
    }

    if (!body.treeJson) {
      return NextResponse.json({ error: 'treeJson is required' }, { status: 400 });
    }
    JSON.parse(body.treeJson);

    const snapshot = await recordPersistedSnapshot({
      storeSlug,
      pageSlug,
      sessionId: body.sessionId || 'default',
      source: body.source === 'ai' ? 'ai' : 'save',
      summary: body.summary || 'Snapshot',
      treeJson: body.treeJson,
    });
    return NextResponse.json({ snapshot });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'History operation failed' },
      { status: 500 }
    );
  }
}
