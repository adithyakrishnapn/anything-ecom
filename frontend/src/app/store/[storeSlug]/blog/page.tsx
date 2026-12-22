import type { Metadata } from 'next';
import { BlogListView } from '@/components/blog/BlogListView';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildArchiveMetadata,
  buildBlogBreadcrumb,
  loadBlogArchiveContext,
} from '@/lib/seo/blogRouteHelpers';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug } = await params;
  return buildArchiveMetadata({
    storeSlug,
    relativePath: '/blog',
    title: 'Journal & Blog',
    description: 'Guides, product launches, and stories from our team.',
    overrideKey: 'index',
  });
}

export default async function StoreBlogPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { storeSlug } = await params;
  const sp = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);

  const { global, allPublished, posts, theme, isCustomDomain, requestHost } =
    await loadBlogArchiveContext({ storeSlug });

  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;

  return (
    <>
      <JsonLd
        data={buildBlogBreadcrumb({
          storeSlug,
          global,
          requestHost,
          crumbs: [{ name: 'Blog', path: '/blog' }],
        })}
      />
      <BlogListView
        storeSlug={storeSlug}
        global={global}
        theme={theme}
        posts={posts}
        allPublished={allPublished}
        heading={`${global.siteName} Journal`}
        subheading={global.defaultDescription}
        currentPage={currentPage}
        basePath={`${storePrefix}/blog`}
        isCustomDomain={isCustomDomain}
      />
    </>
  );
}
