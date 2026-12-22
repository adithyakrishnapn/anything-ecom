import type { CatalogProduct } from '../catalogPersistence';
import type { BlogFaqItem, BlogPostRecord, GlobalSeoSettings } from '../seoPersistence';
import { STORE_ROUTE_CAPABILITIES } from './routeRegistry';

export type JsonLdObject = Record<string, unknown>;

export interface ProductReviewSummary {
  ratingValue: number;
  reviewCount: number;
  reviews?: Array<{
    author: string;
    ratingValue: number;
    body?: string;
    datePublished?: string;
  }>;
}

export function buildOrganizationJsonLd(
  global: GlobalSeoSettings,
  storeUrl: string
): JsonLdObject | null {
  const name = global.organizationName.trim() || global.siteName.trim();
  if (!name) return null;

  const schema: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url: storeUrl,
  };

  if (global.organizationLogo.trim()) {
    schema.logo = global.organizationLogo.trim();
  }
  const cleanSameAs = global.sameAs.map((s) => s.trim()).filter(Boolean);
  if (cleanSameAs.length > 0) {
    schema.sameAs = cleanSameAs;
  }
  if (global.organizationEmail.trim() || global.organizationPhone.trim()) {
    const contactPoint: JsonLdObject = {
      '@type': 'ContactPoint',
      contactType: 'customer service',
    };
    if (global.organizationEmail.trim()) {
      contactPoint.email = global.organizationEmail.trim();
    }
    if (global.organizationPhone.trim()) {
      contactPoint.telephone = global.organizationPhone.trim();
    }
    schema.contactPoint = [contactPoint];
  }

  return schema;
}

export function buildWebSiteJsonLd(
  global: GlobalSeoSettings,
  storeUrl: string
): JsonLdObject | null {
  const name = global.siteName.trim();
  if (!name) return null;

  const schema: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    url: storeUrl,
  };

  if (STORE_ROUTE_CAPABILITIES.search) {
    const normalizedBase = storeUrl.replace(/\/+$/, '');
    schema.potentialAction = {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${normalizedBase}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    };
  }

  return schema;
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>
): JsonLdObject | null {
  const valid = items.filter((i) => i.name.trim() && i.url.trim());
  if (valid.length < 2) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: valid.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildProductJsonLd(options: {
  product: CatalogProduct;
  currency: string;
  url: string;
  brandName?: string;
  reviews?: ProductReviewSummary | null;
}): JsonLdObject | null {
  const { product, currency, url, brandName, reviews } = options;
  if (!product.title.trim()) return null;

  const availability =
    product.active && product.stock > 0
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';

  const schema: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    url,
    ...(product.image ? { image: [product.image] } : {}),
    ...(brandName ? { brand: { '@type': 'Brand', name: brandName } } : {}),
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: currency || 'USD',
      price: Number(product.price).toFixed(2),
      availability,
    },
  };

  if (reviews && reviews.reviewCount > 0 && reviews.ratingValue > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: reviews.ratingValue,
      reviewCount: reviews.reviewCount,
    };
    if (reviews.reviews?.length) {
      schema.review = reviews.reviews.map((rev) => ({
        '@type': 'Review',
        author: { '@type': 'Person', name: rev.author },
        reviewRating: {
          '@type': 'Rating',
          ratingValue: rev.ratingValue,
        },
        ...(rev.body ? { reviewBody: rev.body } : {}),
        ...(rev.datePublished ? { datePublished: rev.datePublished } : {}),
      }));
    }
  }

  return schema;
}

export function buildBlogPostingJsonLd(options: {
  post: BlogPostRecord;
  global: GlobalSeoSettings;
  url: string;
}): JsonLdObject {
  const { post, global, url } = options;
  const image = post.ogImage || post.coverImage || global.defaultOgImage;
  const publisherName = global.organizationName || global.siteName;

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
    url,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    ...(image ? { image: [image] } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
    author: {
      '@type': 'Person',
      name: post.author || 'Editorial Team',
    },
    publisher: {
      '@type': 'Organization',
      name: publisherName,
      ...(global.organizationLogo
        ? { logo: { '@type': 'ImageObject', url: global.organizationLogo } }
        : {}),
    },
    ...(post.tags.length ? { keywords: post.tags.join(', ') } : {}),
  };
}

export function buildFaqJsonLd(faqs: BlogFaqItem[]): JsonLdObject | null {
  const valid = faqs.filter((f) => f.question.trim() && f.answer.trim());
  if (valid.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: valid.map((f) => ({
      '@type': 'Question',
      name: f.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer.trim(),
      },
    })),
  };
}
