import { loadStoreCatalog } from '@/lib/catalogPersistence';
import { listPersistedPages } from '@/lib/pagePersistence';
import { buildStoreUrl } from '@/lib/seo/canonical';
import { STORE_ROUTE_CAPABILITIES } from '@/lib/seo/routeRegistry';
import {
  getStoreSeoBundle,
  listStoreBlogPosts,
  resolveStoreByCustomDomain,
} from '@/lib/seoPersistence';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const queryStore = url.searchParams.get('store')?.trim();
  const customStore = host ? await resolveStoreByCustomDomain(host) : null;
  const storeSlug = queryStore || customStore || 'demo-store';

  const [{ global }, pages, posts, catalog] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    listPersistedPages(storeSlug),
    listStoreBlogPosts(storeSlug, { status: 'published' }),
    loadStoreCatalog(storeSlug),
  ]);

  const intro = (global.llmsIntroText || global.defaultDescription).trim();
  const lines: string[] = [
    `# ${global.siteName}`,
    '',
    `> ${intro}`,
    '',
    '## Key Sections',
    `- [Storefront Home](${buildStoreUrl(storeSlug, '/', global, host)}): Main storefront and featured catalog.`,
    `- [Blog & Journal](${buildStoreUrl(storeSlug, '/blog', global, host)}): Editorial guides, product stories, and updates.`,
    `- [Blog RSS Feed](${buildStoreUrl(storeSlug, '/blog/rss.xml', global, host)}): Syndicated XML feed of published articles.`,
  ];

  if (STORE_ROUTE_CAPABILITIES.collections) {
    for (const cat of catalog.categories) {
      lines.push(
        `- [${cat.name} Collection](${buildStoreUrl(storeSlug, `/collections/${cat.slug}`, global, host)}): Browse ${cat.name} products.`
      );
    }
  }

  for (const page of pages) {
    if (page.pageSlug === 'home') continue;
    lines.push(
      `- [${page.title || page.pageSlug}](${buildStoreUrl(storeSlug, `/${page.pageSlug}`, global, host)}): Store page.`
    );
  }

  if (posts.length > 0) {
    lines.push('', '## Latest Blog Posts');
    for (const post of posts.slice(0, 10)) {
      const postUrl = buildStoreUrl(storeSlug, `/blog/${post.slug}`, global, host);
      const summary = post.excerpt || `${post.readingTimeMinutes} min read`;
      lines.push(`- [${post.title}](${postUrl}): ${summary}`);
    }
  }

  return new Response(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
