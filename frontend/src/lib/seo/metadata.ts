import type { Metadata } from 'next';
import type { GlobalSeoSettings, PageSeoOverride } from '../seoPersistence';
import { buildCanonicalUrl } from './canonical';

export function trimDescription(text: string, maxLength = 155): string {
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function formatTitleWithTemplate(
  title: string,
  global: GlobalSeoSettings,
  isHome = false
): string {
  const cleanTitle = title.trim() || global.siteName;
  if (isHome) {
    return cleanTitle === global.siteName
      ? global.siteName
      : applyTemplate(cleanTitle, global.titleTemplate, global.siteName);
  }
  return applyTemplate(cleanTitle, global.titleTemplate, global.siteName);
}

function applyTemplate(title: string, template: string, siteName: string): string {
  if (template && template.includes('%s') && !title.includes(siteName)) {
    return template.replace('%s', title);
  }
  return title;
}

export function buildStoreMetadata(options: {
  storeSlug: string;
  relativePath: string;
  global: GlobalSeoSettings;
  override?: Partial<PageSeoOverride> | null;
  fallbackTitle: string;
  fallbackDescription?: string;
  fallbackImage?: string;
  isHome?: boolean;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  requestHost?: string | null;
}): Metadata {
  const {
    storeSlug,
    relativePath,
    global,
    override,
    fallbackTitle,
    fallbackDescription,
    fallbackImage,
    isHome = false,
    type = 'website',
    publishedTime,
    modifiedTime,
    authors,
    requestHost,
  } = options;

  const rawTitle = override?.metaTitle?.trim() || fallbackTitle || global.siteName;
  const title = formatTitleWithTemplate(rawTitle, global, isHome);

  const rawDesc =
    override?.metaDescription?.trim() ||
    fallbackDescription?.trim() ||
    global.defaultDescription;
  const description = trimDescription(rawDesc, 155);

  const canonical = buildCanonicalUrl({
    storeSlug,
    relativePath,
    global,
    canonicalOverride: override?.canonicalOverride,
    requestHost,
  });

  const ogImage =
    override?.ogImage?.trim() ||
    fallbackImage?.trim() ||
    global.defaultOgImage?.trim() ||
    '';

  const noindex = Boolean(override?.noindex);
  const nofollow = Boolean(override?.nofollow);

  const twitterHandle = global.twitterHandle.trim()
    ? global.twitterHandle.trim().startsWith('@')
      ? global.twitterHandle.trim()
      : `@${global.twitterHandle.trim()}`
    : undefined;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    robots: {
      index: !noindex,
      follow: !nofollow,
      googleBot: {
        index: !noindex,
        follow: !nofollow,
      },
    },
    openGraph: {
      type,
      title,
      description,
      url: canonical,
      siteName: global.siteName,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
      ...(type === 'article' && modifiedTime ? { modifiedTime } : {}),
      ...(type === 'article' && authors?.length ? { authors } : {}),
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(twitterHandle ? { site: twitterHandle, creator: twitterHandle } : {}),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    ...(global.googleSiteVerification.trim()
      ? {
          verification: {
            google: global.googleSiteVerification.trim(),
          },
        }
      : {}),
  };
}
