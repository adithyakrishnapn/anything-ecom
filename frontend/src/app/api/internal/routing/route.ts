import { NextResponse } from 'next/server';
import {
  listStoreRedirects,
  normalizeRedirectPath,
  resolveStoreByCustomDomain,
} from '@/lib/seoPersistence';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const host = searchParams.get('host') || '';
  const pathname = searchParams.get('pathname') || '/';
  let storeSlug = searchParams.get('storeSlug') || '';

  let customDomainStore: string | null = null;
  if (host) {
    customDomainStore = await resolveStoreByCustomDomain(host);
    if (customDomainStore && !storeSlug) {
      storeSlug = customDomainStore;
    }
  }

  const targetStore = storeSlug || 'demo-store';
  const redirects = await listStoreRedirects(targetStore);
  const normalizedPath = normalizeRedirectPath(pathname);

  // Strip /store/<storeSlug> prefix when matching store-relative redirects
  const storePrefix = `/store/${targetStore}`;
  const storeRelativePath = normalizedPath.startsWith(storePrefix)
    ? normalizedPath.slice(storePrefix.length) || '/'
    : normalizedPath;

  const matched = redirects.find((r) => {
    const from = normalizeRedirectPath(r.fromPath);
    return from === normalizedPath || from === storeRelativePath;
  });

  return NextResponse.json({
    customDomainStore,
    redirect: matched
      ? {
          toPath: matched.toPath,
          statusCode: matched.statusCode,
        }
      : null,
  });
}
