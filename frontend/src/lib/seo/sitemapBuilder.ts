import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { loadStoreCatalog } from '@/lib/catalogPersistence';
import { listPersistedPages } from '@/lib/pagePersistence';
import { buildStoreUrl } from '@/lib/seo/canonical';
import { STORE_ROUTE_CAPABILITIES } from '@/lib/seo/routeRegistry';
import {
  getStoreSeoBundle,
  listKnownStoreSlugs,
  listStoreBlogPosts,
  resolveStoreByCustomDomain,
  slugifyText,
} from '@/lib/seoPersistence';

export const MAX_URLS_PER_SITEMAP = 50_000;

export async function safeGetRequestHost(): Promise<string | null> {
  try {
    const headerList = await headers();
    return headerList.get('x-forwarded-host') || headerList.get('host');
  } catch {
    return null;
  }
}

async function collectStoreEntries(
  storeSlug: string,
  requestHost: string | null
): Promise<MetadataRoute.Sitemap> {
  const [{ global, pages: seoOverrides }, persistedPages, blogPosts, catalog] =
    await Promise.all([
      getStoreSeoBundle(storeSlug),
      listPersistedPages(storeSlug),
      listStoreBlogPosts(storeSlug, { status: 'published' }),
      loadStoreCatalog(storeSlug),
    ]);

  const overrideMap = new Map(
    seoOverrides.map((o) => [`${o.targetType}:${o.targetKey}`, o])
  );
  const isNoindex = (type: string, key: string) =>
    Boolean(overrideMap.get(`${type}:${key}`)?.noindex);

  const entries: MetadataRoute.Sitemap = [];

  if (STORE_ROUTE_CAPABILITIES.home && !isNoindex('page', 'home')) {
    entries.push({
      url: buildStoreUrl(storeSlug, '/', global, requestHost),
      lastModified: global.updatedAt ? new Date(global.updatedAt) : new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    });
  }

  if (STORE_ROUTE_CAPABILITIES.staticPages) {
    for (const page of persistedPages) {
      if (page.pageSlug === 'home') continue;
      if (isNoindex('page', page.pageSlug) || isNoindex('static', page.pageSlug)) {
        continue;
      }
      entries.push({
        url: buildStoreUrl(storeSlug, `/${page.pageSlug}`, global, requestHost),
        lastModified: page.updatedAt ? new Date(page.updatedAt) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  }

  if (STORE_ROUTE_CAPABILITIES.products) {
    for (const product of catalog.products) {
      if (!product.active) continue;
      const handle = slugifyText(product.title) || product.id;
      if (isNoindex('product', handle) || isNoindex('product', product.id)) continue;
      entries.push({
        url: buildStoreUrl(storeSlug, `/products/${handle}`, global, requestHost),
        lastModified: catalog.updatedAt ? new Date(catalog.updatedAt) : new Date(),
        changeFrequency: 'daily',
        priority: 0.85,
      });
    }
  }

  if (STORE_ROUTE_CAPABILITIES.collections) {
    for (const cat of catalog.categories) {
      if (isNoindex('collection', cat.slug)) continue;
      entries.push({
        url: buildStoreUrl(storeSlug, `/collections/${cat.slug}`, global, requestHost),
        lastModified: catalog.updatedAt ? new Date(catalog.updatedAt) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  if (STORE_ROUTE_CAPABILITIES.blog) {
    if (!isNoindex('blog', 'index')) {
      entries.push({
        url: buildStoreUrl(storeSlug, '/blog', global, requestHost),
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.8,
      });
    }

    const categories = new Set<string>();
    const authors = new Set<string>();

    for (const post of blogPosts) {
      if (post.category) categories.add(slugifyText(post.category));
      if (post.author) authors.add(slugifyText(post.author));
      if (post.noindex) continue;
      entries.push({
        url: buildStoreUrl(storeSlug, `/blog/${post.slug}`, global, requestHost),
        lastModified: new Date(post.updatedAt || post.publishedAt),
        changeFrequency: 'weekly',
        priority: 0.75,
      });
    }

    for (const catSlug of categories) {
      entries.push({
        url: buildStoreUrl(storeSlug, `/blog/category/${catSlug}`, global, requestHost),
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.6,
      });
    }

    for (const authorSlug of authors) {
      entries.push({
        url: buildStoreUrl(storeSlug, `/blog/author/${authorSlug}`, global, requestHost),
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.5,
      });
    }
  }

  return entries;
}

export async function collectAllSitemapEntries(
  host: string | null
): Promise<MetadataRoute.Sitemap> {
  const customStore = host ? await resolveStoreByCustomDomain(host) : null;

  if (customStore) {
    return collectStoreEntries(customStore, host);
  }

  const slugs = await listKnownStoreSlugs();
  const perStore = await Promise.all(
    slugs.map((slug) => collectStoreEntries(slug, host))
  );
  return perStore.flat();
}
