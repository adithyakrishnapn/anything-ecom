import { buildStoreUrl } from '@/lib/seo/canonical';
import { getStoreSeoBundle, listStoreBlogPosts } from '@/lib/seoPersistence';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(
  request: Request,
  context: { params: Promise<{ storeSlug: string }> }
) {
  const { storeSlug } = await context.params;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const [{ global }, posts] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    listStoreBlogPosts(storeSlug, { status: 'published' }),
  ]);

  const blogUrl = buildStoreUrl(storeSlug, '/blog', global, host);
  const feedUrl = buildStoreUrl(storeSlug, '/blog/rss.xml', global, host);

  const itemsXml = posts
    .map((post) => {
      const link = buildStoreUrl(storeSlug, `/blog/${post.slug}`, global, host);
      const pubDate = new Date(post.publishedAt || post.updatedAt).toUTCString();
      return `<item>
  <title>${escapeXml(post.title)}</title>
  <link>${escapeXml(link)}</link>
  <guid isPermaLink="true">${escapeXml(link)}</guid>
  <pubDate>${pubDate}</pubDate>
  <description>${escapeXml(post.excerpt || '')}</description>
  <category>${escapeXml(post.category)}</category>
  <author>${escapeXml(post.author)}</author>
</item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${escapeXml(global.siteName)} Blog</title>
  <link>${escapeXml(blogUrl)}</link>
  <description>${escapeXml(global.defaultDescription)}</description>
  <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  ${itemsXml}
</channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
