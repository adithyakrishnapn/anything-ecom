import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { callArriRpc, requireArriRpc } from './arriRpc';
import {
  calculateReadingTime,
  defaultGlobalSeo,
  slugifyText,
  type AiCrawlerRules,
  type BlogFaqItem,
  type BlogPostRecord,
  type GlobalSeoSettings,
  type PageSeoOverride,
  type RedirectRecord,
  type SeoTargetType,
} from './seoTypes';

export {
  calculateReadingTime,
  defaultGlobalSeo,
  slugifyText,
  type AiCrawlerRules,
  type BlogFaqItem,
  type BlogPostRecord,
  type GlobalSeoSettings,
  type PageSeoOverride,
  type RedirectRecord,
  type SeoTargetType,
};

function mergeGlobalSeo(
  storeSlug: string,
  incoming?: Partial<GlobalSeoSettings> | null
): GlobalSeoSettings {
  const defaults = defaultGlobalSeo(storeSlug);
  if (!incoming) return defaults;
  return {
    ...defaults,
    ...incoming,
    storeSlug,
    sameAs: Array.isArray(incoming.sameAs) ? incoming.sameAs : defaults.sameAs,
    aiCrawlers: {
      ...defaults.aiCrawlers,
      ...(incoming.aiCrawlers ?? {}),
    },
  };
}

async function fetchSeoBundleUncached(storeSlug: string): Promise<{
  global: GlobalSeoSettings;
  pages: PageSeoOverride[];
}> {
  const remote = await callArriRpc<{
    global?: Partial<GlobalSeoSettings>;
    pages?: PageSeoOverride[];
  }>('seo/get', { storeSlug });

  return {
    global: mergeGlobalSeo(storeSlug, remote?.global),
    pages: Array.isArray(remote?.pages) ? remote.pages : [],
  };
}

export async function getStoreSeoBundle(storeSlug: string): Promise<{
  global: GlobalSeoSettings;
  pages: PageSeoOverride[];
}> {
  const cached = unstable_cache(
    () => fetchSeoBundleUncached(storeSlug),
    ['store-seo-bundle', storeSlug],
    { tags: [`seo:${storeSlug}`], revalidate: 300 }
  );
  return cached();
}

export async function saveGlobalSeo(
  input: Omit<GlobalSeoSettings, 'updatedAt'>
): Promise<GlobalSeoSettings> {
  const remote = await requireArriRpc<GlobalSeoSettings>('seo/saveGlobal', {
    ...input,
  });
  revalidateStoreSeo(input.storeSlug);
  return mergeGlobalSeo(input.storeSlug, remote);
}

export async function savePageSeo(
  input: Omit<PageSeoOverride, 'id' | 'updatedAt'> & { id?: string }
): Promise<PageSeoOverride> {
  const saved = await requireArriRpc<PageSeoOverride>('seo/savePage', {
    ...input,
  });
  revalidateStoreSeo(input.storeSlug);
  return saved;
}

async function listBlogPostsUncached(storeSlug: string): Promise<BlogPostRecord[]> {
  const remote = await callArriRpc<{ posts?: BlogPostRecord[] }>('blog/list', {
    storeSlug,
  });
  return Array.isArray(remote?.posts) ? remote.posts : [];
}

export async function listStoreBlogPosts(
  storeSlug: string,
  filters?: { status?: string; category?: string; tag?: string; author?: string }
): Promise<BlogPostRecord[]> {
  const cached = unstable_cache(
    () => listBlogPostsUncached(storeSlug),
    ['store-blog-posts', storeSlug],
    { tags: [`blog:${storeSlug}`], revalidate: 300 }
  );
  let posts = await cached();
  if (filters?.status) {
    posts = posts.filter((p) => p.status === filters.status);
  }
  if (filters?.category) {
    const cat = filters.category.toLowerCase();
    posts = posts.filter(
      (p) => p.category.toLowerCase() === cat || slugifyText(p.category) === cat
    );
  }
  if (filters?.tag) {
    const tag = filters.tag.toLowerCase();
    posts = posts.filter((p) =>
      p.tags.some((t) => t.toLowerCase() === tag || slugifyText(t) === tag)
    );
  }
  if (filters?.author) {
    const author = filters.author.toLowerCase();
    posts = posts.filter(
      (p) => p.author.toLowerCase() === author || slugifyText(p.author) === author
    );
  }
  return posts;
}

export async function getStoreBlogPost(
  storeSlug: string,
  slugOrId: string
): Promise<BlogPostRecord | null> {
  const posts = await listStoreBlogPosts(storeSlug);
  return posts.find((p) => p.slug === slugOrId || p.id === slugOrId) ?? null;
}

export function normalizeRedirectPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return '/';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash;
}

async function listRedirectsUncached(storeSlug: string): Promise<RedirectRecord[]> {
  const remote = await callArriRpc<{ redirects?: RedirectRecord[] }>(
    'redirects/list',
    { storeSlug }
  );
  return Array.isArray(remote?.redirects) ? remote.redirects : [];
}

export async function listStoreRedirects(
  storeSlug: string
): Promise<RedirectRecord[]> {
  const cached = unstable_cache(
    () => listRedirectsUncached(storeSlug),
    ['store-redirects', storeSlug],
    { tags: [`redirects:${storeSlug}`], revalidate: 300 }
  );
  return cached();
}

export async function saveStoreRedirect(input: {
  id?: string;
  storeSlug: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
}): Promise<{ ok: boolean; error?: string; redirect?: RedirectRecord }> {
  const remote = await requireArriRpc<{
    ok: boolean;
    error?: string;
    redirect?: RedirectRecord | null;
  }>('redirects/save', input);

  if (!remote.ok || !remote.redirect) {
    return { ok: false, error: remote.error || 'Failed to save redirect' };
  }
  revalidateStoreSeo(input.storeSlug);
  return { ok: true, redirect: remote.redirect };
}

export async function deleteStoreRedirect(
  storeSlug: string,
  id: string
): Promise<boolean> {
  const remote = await requireArriRpc<{ deleted?: boolean }>(
    'redirects/delete',
    { storeSlug, id }
  );
  revalidateStoreSeo(storeSlug);
  return Boolean(remote.deleted);
}

export async function saveStoreBlogPost(
  input: Omit<
    BlogPostRecord,
    'id' | 'createdAt' | 'updatedAt' | 'readingTimeMinutes'
  > & {
    id?: string;
  }
): Promise<{
  ok: boolean;
  error?: string;
  post?: BlogPostRecord;
  createdRedirect?: RedirectRecord;
}> {
  const remote = await requireArriRpc<{
    ok: boolean;
    error?: string;
    post?: BlogPostRecord | null;
    createdRedirect?: RedirectRecord | null;
  }>('blog/save', input);

  if (!remote.ok || !remote.post) {
    return { ok: false, error: remote.error || 'Failed to save blog post' };
  }

  revalidateStoreSeo(input.storeSlug, [
    `/store/${input.storeSlug}/blog/${remote.post.slug}`,
    `/blog/${remote.post.slug}`,
  ]);

  return {
    ok: true,
    post: remote.post,
    createdRedirect: remote.createdRedirect ?? undefined,
  };
}

export async function deleteStoreBlogPost(
  storeSlug: string,
  idOrSlug: string
): Promise<boolean> {
  const remote = await requireArriRpc<{ deleted?: boolean }>('blog/delete', {
    storeSlug,
    idOrSlug,
  });
  revalidateStoreSeo(storeSlug);
  return Boolean(remote.deleted);
}

export async function publishDueStoreBlogPosts(
  storeSlug?: string
): Promise<Array<{ storeSlug: string; slug: string; id: string }>> {
  const remote = await requireArriRpc<{
    published?: Array<{ storeSlug: string; slug: string; id: string }>;
  }>('blog/publishDue', storeSlug ? { storeSlug } : {});

  const publishedList = remote.published ?? [];
  for (const item of publishedList) {
    revalidateStoreSeo(item.storeSlug, [
      `/store/${item.storeSlug}/blog/${item.slug}`,
      `/blog/${item.slug}`,
    ]);
  }
  return publishedList;
}

export async function listKnownStoreSlugs(): Promise<string[]> {
  const remote = await callArriRpc<{ stores?: string[] }>('stores/list', {});
  const list = remote?.stores ?? [];
  return list.length > 0 ? list : ['demo-store'];
}

export async function resolveStoreByCustomDomain(
  hostname: string
): Promise<string | null> {
  const cleanHost = hostname.split(':')[0].toLowerCase().replace(/^www\./, '');
  if (!cleanHost || cleanHost === 'localhost' || cleanHost === '127.0.0.1') {
    return null;
  }

  const remote = await callArriRpc<{
    found?: boolean;
    storeSlug?: string;
  }>('stores/resolveDomain', { domain: cleanHost });

  return remote?.found && remote.storeSlug ? remote.storeSlug : null;
}

export function revalidateStoreSeo(
  storeSlug: string,
  extraPaths: string[] = []
): void {
  try {
    revalidateTag(`seo:${storeSlug}`);
    revalidateTag(`blog:${storeSlug}`);
    revalidateTag(`redirects:${storeSlug}`);
    revalidatePath(`/store/${storeSlug}`);
    revalidatePath(`/store/${storeSlug}/blog`);
    revalidatePath(`/store/${storeSlug}/blog/rss.xml`);
    revalidatePath('/blog');
    revalidatePath('/sitemap.xml');
    revalidatePath('/robots.txt');
    revalidatePath('/llms.txt');
    for (const p of extraPaths) {
      revalidatePath(p);
    }
  } catch {
    // No-op outside Next.js request context
  }
}
