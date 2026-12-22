export interface AiCrawlerRules {
  gptBot: boolean;
  claudeBot: boolean;
  perplexityBot: boolean;
  googleExtended: boolean;
  ccBot: boolean;
}

export interface GlobalSeoSettings {
  storeSlug: string;
  siteName: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultOgImage: string;
  twitterHandle: string;
  organizationName: string;
  organizationLogo: string;
  organizationEmail: string;
  organizationPhone: string;
  sameAs: string[];
  googleSiteVerification: string;
  ga4MeasurementId: string;
  customDomain: string;
  llmsIntroText: string;
  aiCrawlers: AiCrawlerRules;
  updatedAt: string;
}

export type SeoTargetType = 'page' | 'product' | 'collection' | 'blog' | 'static';

export interface PageSeoOverride {
  id: string;
  storeSlug: string;
  targetType: SeoTargetType;
  targetKey: string;
  metaTitle: string;
  metaDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  updatedAt: string;
}

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export interface BlogPostRecord {
  id: string;
  storeSlug: string;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImage: string;
  coverAlt: string;
  status: 'draft' | 'scheduled' | 'published';
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
  author: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  faqs: BlogFaqItem[];
  relatedProductHandles: string[];
  readingTimeMinutes: number;
}

export interface RedirectRecord {
  id: string;
  storeSlug: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  createdAt: string;
  updatedAt: string;
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function calculateReadingTime(html: string): number {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return 1;
  return Math.max(1, Math.ceil(plain.split(' ').length / 200));
}

export function defaultGlobalSeo(storeSlug: string): GlobalSeoSettings {
  const label = storeSlug
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
  const brand = label || 'anythingecom Store';
  return {
    storeSlug,
    siteName: brand,
    titleTemplate: `%s | ${brand}`,
    defaultDescription: `Shop curated products, releases, and editorial stories from ${brand}.`,
    defaultOgImage: '',
    twitterHandle: '',
    organizationName: brand,
    organizationLogo: '',
    organizationEmail: '',
    organizationPhone: '',
    sameAs: [],
    googleSiteVerification: '',
    ga4MeasurementId: '',
    customDomain: '',
    llmsIntroText: '',
    aiCrawlers: {
      gptBot: true,
      claudeBot: true,
      perplexityBot: true,
      googleExtended: true,
      ccBot: false,
    },
    updatedAt: new Date().toISOString(),
  };
}
