import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { buildStoreUrl, getSiteBaseUrl } from '@/lib/seo/canonical';
import {
  getStoreSeoBundle,
  resolveStoreByCustomDomain,
} from '@/lib/seoPersistence';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  let host = '';
  try {
    const headerList = await headers();
    host = headerList.get('x-forwarded-host') || headerList.get('host') || '';
  } catch {
    host = '';
  }
  const customStore = host ? await resolveStoreByCustomDomain(host) : null;
  const activeStore = customStore || 'demo-store';

  const { global } = await getStoreSeoBundle(activeStore);
  const sitemapUrl = customStore
    ? buildStoreUrl(activeStore, '/sitemap.xml', global, host)
    : `${getSiteBaseUrl()}/sitemap.xml`;

  const commonDisallow = [
    '/studio',
    '/studio/',
    '/api/',
    '/cart',
    '/checkout',
    '/account',
    '/*?*sort=*',
    '/*?*filter=*',
    '/*?*utm_*',
  ];

  const aiCrawlers = [
    { agent: 'GPTBot', allowed: global.aiCrawlers.gptBot },
    { agent: 'ClaudeBot', allowed: global.aiCrawlers.claudeBot },
    { agent: 'PerplexityBot', allowed: global.aiCrawlers.perplexityBot },
    { agent: 'Google-Extended', allowed: global.aiCrawlers.googleExtended },
    { agent: 'CCBot', allowed: global.aiCrawlers.ccBot },
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: commonDisallow,
      },
      ...aiCrawlers.map((bot) =>
        bot.allowed
          ? {
              userAgent: bot.agent,
              allow: '/',
              disallow: commonDisallow,
            }
          : {
              userAgent: bot.agent,
              disallow: '/',
            }
      ),
    ],
    sitemap: sitemapUrl,
  };
}
