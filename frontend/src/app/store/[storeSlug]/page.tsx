import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { NodeRenderer } from '@/builder/renderer';
import { StoreCatalogProvider } from '@/builder/storeContext';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadStoreCatalog } from '@/lib/catalogPersistence';
import { loadPersistedPage } from '@/lib/pagePersistence';
import { buildStoreUrl } from '@/lib/seo/canonical';
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
} from '@/lib/seo/jsonld';
import { buildStoreMetadata } from '@/lib/seo/metadata';
import { getStoreSeoBundle } from '@/lib/seoPersistence';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug } = await params;
  const headerList = await headers();
  const requestHost =
    headerList.get('x-forwarded-host') || headerList.get('host');

  const [{ global, pages }, pageDoc] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    loadPersistedPage(storeSlug, 'home'),
  ]);

  const override = pages.find(
    (p) => p.targetType === 'page' && p.targetKey === 'home'
  );

  return buildStoreMetadata({
    storeSlug,
    relativePath: '/',
    global,
    override,
    fallbackTitle: pageDoc.title || global.siteName,
    fallbackDescription: global.defaultDescription,
    isHome: true,
    requestHost,
  });
}

export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const headerList = await headers();
  const requestHost =
    headerList.get('x-forwarded-host') || headerList.get('host');

  const [pageDoc, catalog, { global }] = await Promise.all([
    loadPersistedPage(storeSlug, 'home'),
    loadStoreCatalog(storeSlug),
    getStoreSeoBundle(storeSlug),
  ]);

  const storeUrl = buildStoreUrl(storeSlug, '/', global, requestHost);

  return (
    <StoreCatalogProvider
      products={catalog.products}
      currency={catalog.payments.currency}
    >
      <JsonLd
        data={[
          buildOrganizationJsonLd(global, storeUrl),
          buildWebSiteJsonLd(global, storeUrl),
        ]}
      />
      <NodeRenderer node={pageDoc.root} />
    </StoreCatalogProvider>
  );
}
