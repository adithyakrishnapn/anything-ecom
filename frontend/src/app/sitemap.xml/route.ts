import { getSiteBaseUrl } from '@/lib/seo/canonical';
import {
  collectAllSitemapEntries,
  MAX_URLS_PER_SITEMAP,
} from '@/lib/seo/sitemapBuilder';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(request: Request) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const entries = await collectAllSitemapEntries(host);
  const origin = host
    ? `${host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https'}://${host}`
    : getSiteBaseUrl();

  if (entries.length > MAX_URLS_PER_SITEMAP) {
    const chunks = Math.ceil(entries.length / MAX_URLS_PER_SITEMAP);
    const sitemaps = Array.from({ length: chunks }, (_, idx) => {
      return `<sitemap><loc>${escapeXml(`${origin}/sitemap/${idx}.xml`)}</loc><lastmod>${new Date().toISOString()}</lastmod></sitemap>`;
    }).join('\n');

    const indexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps}
</sitemapindex>`;

    return new Response(indexXml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  }

  const urlsXml = entries
    .map((entry) => {
      const lastMod = entry.lastModified
        ? `<lastmod>${new Date(entry.lastModified).toISOString()}</lastmod>`
        : '';
      const freq = entry.changeFrequency
        ? `<changefreq>${entry.changeFrequency}</changefreq>`
        : '';
      const prio =
        typeof entry.priority === 'number'
          ? `<priority>${entry.priority.toFixed(1)}</priority>`
          : '';
      return `<url><loc>${escapeXml(entry.url)}</loc>${lastMod}${freq}${prio}</url>`;
    })
    .join('\n');

  const urlsetXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`;

  return new Response(urlsetXml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
