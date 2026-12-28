import { NextResponse } from 'next/server';
import { callArriRpc } from '@/lib/arriRpc';
import { getServerSession } from '@/lib/auth';

export interface StoreItem {
  id: string;
  storeSlug: string;
  storeName: string;
  customDomain: string;
  status: string;
  createdAt: string;
}

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const data = await callArriRpc<{
    ok: boolean;
    stores: StoreItem[];
    error?: string;
  }>('stores/listByCustomer', { token: session.token });

  if (!data) {
    return NextResponse.json(
      { error: 'Unable to reach store service.' },
      { status: 502 }
    );
  }

  if (!data.ok) {
    return NextResponse.json(
      { error: data.error || 'Failed to load stores.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ stores: data.stores });
}

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      storeName?: string;
      storeSlug?: string;
      customDomain?: string;
    };

    const storeName = body.storeName?.trim() ?? '';
    const rawSlug = (body.storeSlug?.trim() || storeName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!storeName || !rawSlug) {
      return NextResponse.json(
        { error: 'Store name and valid slug are required.' },
        { status: 400 }
      );
    }

    const data = await callArriRpc<{
      ok: boolean;
      storeSlug: string;
      customerId: string;
      projectId: string;
      storeRef: string;
      dbName: string;
      message: string;
    }>('stores/provision', {
      token: session.token,
      storeSlug: rawSlug,
      storeName,
      customDomain: body.customDomain?.trim() || undefined,
    });

    if (!data) {
      return NextResponse.json(
        { error: 'Unable to reach store service.' },
        { status: 502 }
      );
    }

    if (!data.ok) {
      return NextResponse.json(
        { error: data.message || 'Failed to create store.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        store: {
          id: data.projectId || data.storeSlug,
          storeSlug: data.storeSlug,
          storeName,
          customDomain: body.customDomain?.trim() || '',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
        message: 'Store created successfully.',
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Store creation failed.' },
      { status: 500 }
    );
  }
}
