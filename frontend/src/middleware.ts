import { NextResponse, type NextRequest } from 'next/server';

const BYPASS_PREFIXES = [
  '/_next',
  '/api',
  '/studio',
  '/templates',
  '/favicon.ico',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    BYPASS_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    /\.[a-z0-9]{2,5}$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  const storeMatch = pathname.match(/^\/store\/([^/]+)/);
  const explicitStore = storeMatch ? decodeURIComponent(storeMatch[1]) : '';

  try {
    const lookupUrl = new URL('/api/internal/routing', request.url);
    lookupUrl.searchParams.set('host', host);
    lookupUrl.searchParams.set('pathname', pathname);
    if (explicitStore) {
      lookupUrl.searchParams.set('storeSlug', explicitStore);
    }

    const res = await fetch(lookupUrl, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        customDomainStore?: string | null;
        redirect?: { toPath: string; statusCode: 301 | 302 } | null;
      };

      if (data.redirect) {
        const toPath = data.redirect.toPath;
        const target = /^https?:\/\//i.test(toPath)
          ? toPath
          : new URL(
              !data.customDomainStore && explicitStore && toPath.startsWith('/') && !toPath.startsWith('/store/')
                ? `/store/${encodeURIComponent(explicitStore)}${toPath}`
                : toPath,
              request.url
            );
        return NextResponse.redirect(target, data.redirect.statusCode);
      }

      if (data.customDomainStore && !pathname.startsWith('/store/')) {
        const rewritten = new URL(
          `/store/${encodeURIComponent(data.customDomainStore)}${pathname === '/' ? '' : pathname}${search}`,
          request.url
        );
        return NextResponse.rewrite(rewritten);
      }
    }
  } catch {
    // Allow request through if internal lookup fails
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
