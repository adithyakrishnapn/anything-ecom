import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { NodeRenderer } from '@/builder/renderer';
import { StoreCatalogProvider } from '@/builder/storeContext';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadStoreCatalog } from '@/lib/catalogPersistence';
import { listPersistedPages, loadPersistedPage } from '@/lib/pagePersistence';
import { buildStoreUrl } from '@/lib/seo/canonical';
import { buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildStoreMetadata } from '@/lib/seo/metadata';
import { getStoreSeoBundle } from '@/lib/seoPersistence';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string; pageSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug, pageSlug } = await params;
  const headerList = await headers();
  const requestHost =
    headerList.get('x-forwarded-host') || headerList.get('host');

  const [{ global, pages }, existingPages] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    listPersistedPages(storeSlug),
  ]);

  const found = existingPages.find((p) => p.pageSlug === pageSlug);
  if (!found) {
    return {};
  }

  const override = pages.find(
    (p) =>
      (p.targetType === 'page' || p.targetType === 'static') &&
      p.targetKey === pageSlug
  );

  return buildStoreMetadata({
    storeSlug,
    relativePath: `/${pageSlug}`,
    global,
    override,
    fallbackTitle: found.title || pageSlug,
    fallbackDescription: global.defaultDescription,
    requestHost,
  });
}

export default async function StoreStaticPage({
  params,
}: {
  params: Promise<{ storeSlug: string; pageSlug: string }>;
}) {
  const { storeSlug, pageSlug } = await params;
  const existingPages = await listPersistedPages(storeSlug);
  if (!existingPages.some((p) => p.pageSlug === pageSlug)) {
    notFound();
  }

  const headerList = await headers();
  const requestHost =
    headerList.get('x-forwarded-host') || headerList.get('host');

  const [pageDoc, catalog, { global }] = await Promise.all([
    loadPersistedPage(storeSlug, pageSlug),
    loadStoreCatalog(storeSlug),
    getStoreSeoBundle(storeSlug),
  ]);

  const homeUrl = buildStoreUrl(storeSlug, '/', global, requestHost);
  const pageUrl = buildStoreUrl(storeSlug, `/${pageSlug}`, global, requestHost);

  return (
    <StoreCatalogProvider
      products={catalog.products}
      currency={catalog.payments.currency}
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: global.siteName, url: homeUrl },
          { name: pageDoc.title || pageSlug, url: pageUrl },
        ])}
      />
      <NodeRenderer node={pageDoc.root} />
    </StoreCatalogProvider>
  );
}
