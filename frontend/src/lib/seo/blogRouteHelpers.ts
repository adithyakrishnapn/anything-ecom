import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { BuilderNode } from '@/builder/ast';
import { loadPersistedPage } from '@/lib/pagePersistence';
import { buildStoreUrl, getStoreBaseUrl } from '@/lib/seo/canonical';
import { buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildStoreMetadata } from '@/lib/seo/metadata';
import { extractStoreTheme, type StoreTemplateTheme } from '@/lib/seo/storeTheme';
import {
  getStoreSeoBundle,
  listStoreBlogPosts,
} from '@/lib/seoPersistence';
import type { BlogPostRecord, GlobalSeoSettings } from '@/lib/seoTypes';

export async function getRequestHost(): Promise<string | null> {
  const headerList = await headers();
  return headerList.get('x-forwarded-host') || headerList.get('host');
}

export async function loadBlogArchiveContext(options: {
  storeSlug: string;
  filter?: { category?: string; tag?: string; author?: string };
}): Promise<{
  global: GlobalSeoSettings;
  allPublished: BlogPostRecord[];
  posts: BlogPostRecord[];
  theme: StoreTemplateTheme;
  isCustomDomain: boolean;
  requestHost: string | null;
}> {
  const requestHost = await getRequestHost();
  const [{ global }, allPublished, posts, homeDoc] = await Promise.all([
    getStoreSeoBundle(options.storeSlug),
    listStoreBlogPosts(options.storeSlug, { status: 'published' }),
    listStoreBlogPosts(options.storeSlug, {
      status: 'published',
      ...options.filter,
    }),
    loadPersistedPage(options.storeSlug, 'home'),
  ]);
  const { isCustomDomain } = getStoreBaseUrl(
    options.storeSlug,
    global,
    requestHost
  );
  const theme = extractStoreTheme(homeDoc.root as BuilderNode, global.siteName);
  return { global, allPublished, posts, theme, isCustomDomain, requestHost };
}

export async function buildArchiveMetadata(options: {
  storeSlug: string;
  relativePath: string;
  title: string;
  description: string;
  overrideKey?: string;
}): Promise<Metadata> {
  const requestHost = await getRequestHost();
  const { global, pages } = await getStoreSeoBundle(options.storeSlug);
  const override = options.overrideKey
    ? pages.find(
        (p) => p.targetType === 'blog' && p.targetKey === options.overrideKey
      )
    : undefined;

  return buildStoreMetadata({
    storeSlug: options.storeSlug,
    relativePath: options.relativePath,
    global,
    override,
    fallbackTitle: options.title,
    fallbackDescription: options.description,
    requestHost,
  });
}

export function buildBlogBreadcrumb(options: {
  storeSlug: string;
  global: GlobalSeoSettings;
  requestHost: string | null;
  crumbs: Array<{ name: string; path: string }>;
}) {
  return buildBreadcrumbJsonLd([
    {
      name: options.global.siteName,
      url: buildStoreUrl(options.storeSlug, '/', options.global, options.requestHost),
    },
    ...options.crumbs.map((c) => ({
      name: c.name,
      url: buildStoreUrl(options.storeSlug, c.path, options.global, options.requestHost),
    })),
  ]);
}
