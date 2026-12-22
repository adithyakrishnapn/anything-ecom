import type { MetadataRoute } from 'next';
import {
  collectAllSitemapEntries,
  MAX_URLS_PER_SITEMAP,
  safeGetRequestHost,
} from '@/lib/seo/sitemapBuilder';

export const dynamic = 'force-dynamic';

export async function generateSitemaps() {
  const entries = await collectAllSitemapEntries(null);
  const count = Math.max(1, Math.ceil(entries.length / MAX_URLS_PER_SITEMAP));
  return Array.from({ length: count }, (_, id) => ({ id }));
}

export default async function sitemap(props?: {
  id?: number;
}): Promise<MetadataRoute.Sitemap> {
  const id = props?.id ?? 0;
  const host = await safeGetRequestHost();
  const entries = await collectAllSitemapEntries(host);
  const start = id * MAX_URLS_PER_SITEMAP;
  return entries.slice(start, start + MAX_URLS_PER_SITEMAP);
}
