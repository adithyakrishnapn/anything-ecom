import { a } from "@arrirpc/schema";

export const AiCrawlerRulesSchema = a.object({
  gptBot: a.boolean(),
  claudeBot: a.boolean(),
  perplexityBot: a.boolean(),
  googleExtended: a.boolean(),
  ccBot: a.boolean(),
});

export const GlobalSeoSettingsSchema = a.object({
  storeSlug: a.string(),
  siteName: a.string(),
  titleTemplate: a.string(),
  defaultDescription: a.string(),
  defaultOgImage: a.string(),
  twitterHandle: a.string(),
  organizationName: a.string(),
  organizationLogo: a.string(),
  organizationEmail: a.string(),
  organizationPhone: a.string(),
  sameAs: a.array(a.string()),
  googleSiteVerification: a.string(),
  ga4MeasurementId: a.string(),
  customDomain: a.string(),
  llmsIntroText: a.string(),
  aiCrawlers: AiCrawlerRulesSchema,
  updatedAt: a.string(),
});

export const PageSeoOverrideSchema = a.object({
  id: a.string(),
  storeSlug: a.string(),
  targetType: a.string(),
  targetKey: a.string(),
  metaTitle: a.string(),
  metaDescription: a.string(),
  canonicalOverride: a.string(),
  noindex: a.boolean(),
  nofollow: a.boolean(),
  ogImage: a.string(),
  updatedAt: a.string(),
});

export const BlogFaqItemSchema = a.object({
  question: a.string(),
  answer: a.string(),
});

export const BlogPostSchema = a.object({
  id: a.string(),
  storeSlug: a.string(),
  slug: a.string(),
  title: a.string(),
  excerpt: a.string(),
  contentHtml: a.string(),
  coverImage: a.string(),
  coverAlt: a.string(),
  status: a.string(),
  publishedAt: a.string(),
  updatedAt: a.string(),
  createdAt: a.string(),
  author: a.string(),
  category: a.string(),
  tags: a.array(a.string()),
  seoTitle: a.string(),
  seoDescription: a.string(),
  canonicalOverride: a.string(),
  noindex: a.boolean(),
  nofollow: a.boolean(),
  ogImage: a.string(),
  faqs: a.array(BlogFaqItemSchema),
  relatedProductHandles: a.array(a.string()),
  readingTimeMinutes: a.int32(),
});

export const RedirectRecordSchema = a.object({
  id: a.string(),
  storeSlug: a.string(),
  fromPath: a.string(),
  toPath: a.string(),
  statusCode: a.int32(),
  createdAt: a.string(),
  updatedAt: a.string(),
});
