import { NextResponse } from 'next/server';
import {
  loadStoreCatalog,
  saveStoreCatalog,
  type CatalogCategory,
  type CatalogMarketing,
  type CatalogOrder,
  type CatalogPayments,
  type CatalogProduct,
  type CatalogSettings,
} from '@/lib/catalogPersistence';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeSlug = searchParams.get('storeSlug')?.trim() || 'demo-store';
  const catalog = await loadStoreCatalog(storeSlug);
  return NextResponse.json({ catalog });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      storeSlug?: string;
      categories?: CatalogCategory[];
      products?: CatalogProduct[];
      orders?: CatalogOrder[];
      payments?: CatalogPayments;
      marketing?: CatalogMarketing;
      settings?: CatalogSettings;
    };

    if (!body.storeSlug || !Array.isArray(body.categories) || !Array.isArray(body.products)) {
      return NextResponse.json(
        { error: 'storeSlug, categories, and products are required.' },
        { status: 400 }
      );
    }

    const existing = await loadStoreCatalog(body.storeSlug);
    const catalog = await saveStoreCatalog({
      storeSlug: body.storeSlug,
      categories: body.categories,
      products: body.products,
      orders: body.orders ?? existing.orders,
      payments: body.payments ?? existing.payments,
      marketing: body.marketing ?? existing.marketing,
      settings: body.settings ?? existing.settings,
    });

    return NextResponse.json({ catalog });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save catalog' },
      { status: 500 }
    );
  }
}
