import type { GlobalSeoSettings } from '../seoPersistence';

const STRIPPED_EXACT_PARAMS = new Set([
  'sort',
  'filter',
  'page',
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'ref',
  '_ga',
]);

export function getSiteBaseUrl(): string {
  const raw =
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'http://localhost:3002';
  return raw.trim().replace(/\/+$/, '');
}

export function normalizeCustomOrigin(customDomain?: string): string | null {
  const clean = (customDomain || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!clean) return null;
  const isLocal = clean.startsWith('localhost') || clean.startsWith('127.0.0.1');
  return `${isLocal ? 'http' : 'https'}://${clean}`;
}

export function getStoreBaseUrl(
  storeSlug: string,
  global?: Pick<GlobalSeoSettings, 'customDomain'> | null,
  requestHost?: string | null
): { origin: string; prefix: string; isCustomDomain: boolean } {
  const customOrigin = normalizeCustomOrigin(global?.customDomain);
  if (customOrigin) {
    return { origin: customOrigin, prefix: '', isCustomDomain: true };
  }

  const siteOrigin = getSiteBaseUrl();
  const siteHost = (() => {
    try {
      return new URL(siteOrigin).host.toLowerCase();
    } catch {
      return 'localhost:3000';
    }
  })();

  if (requestHost) {
    const cleanReqHost = requestHost.toLowerCase();
    if (cleanReqHost !== siteHost && !cleanReqHost.startsWith('localhost') && !cleanReqHost.startsWith('127.0.0.1')) {
      return { origin: `https://${cleanReqHost}`, prefix: '', isCustomDomain: true };
    }
  }

  return {
    origin: siteOrigin,
    prefix: `/store/${encodeURIComponent(storeSlug)}`,
    isCustomDomain: false,
  };
}

export function stripTrackingAndFilterParams(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    for (const key of Array.from(url.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (STRIPPED_EXACT_PARAMS.has(lower) || lower.startsWith('utm_')) {
        url.searchParams.delete(key);
      }
    }
    const cleanSearch = url.searchParams.toString();
    const cleanPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    return `${url.origin}${cleanPath}${cleanSearch ? `?${cleanSearch}` : ''}`;
  } catch {
    return rawUrl;
  }
}

export function buildStoreUrl(
  storeSlug: string,
  relativePath: string,
  global?: Pick<GlobalSeoSettings, 'customDomain'> | null,
  requestHost?: string | null
): string {
  const { origin, prefix } = getStoreBaseUrl(storeSlug, global, requestHost);
  const cleanRel =
    relativePath === '/' || !relativePath
      ? ''
      : relativePath.startsWith('/')
        ? relativePath
        : `/${relativePath}`;
  const fullPath = `${prefix}${cleanRel}` || '/';
  return `${origin}${fullPath}`;
}

export function buildCanonicalUrl(options: {
  storeSlug: string;
  relativePath: string;
  global?: Pick<GlobalSeoSettings, 'customDomain'> | null;
  canonicalOverride?: string;
  requestHost?: string | null;
}): string {
  const override = options.canonicalOverride?.trim();
  if (override) {
    if (/^https?:\/\//i.test(override)) {
      return stripTrackingAndFilterParams(override);
    }
    const abs = buildStoreUrl(options.storeSlug, override, options.global, options.requestHost);
    return stripTrackingAndFilterParams(abs);
  }
  const abs = buildStoreUrl(
    options.storeSlug,
    options.relativePath,
    options.global,
    options.requestHost
  );
  return stripTrackingAndFilterParams(abs);
}
