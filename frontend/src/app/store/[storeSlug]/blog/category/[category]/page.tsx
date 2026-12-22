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
  params: Promise<{ storeSlug: string; category: string }>;
}): Promise<Metadata> {
  const { storeSlug, category } = await params;
  const label = decodeURIComponent(category).replace(/-/g, ' ');
  return buildArchiveMetadata({
    storeSlug,
    relativePath: `/blog/category/${category}`,
    title: `${label} Articles`,
    description: `Browse articles in ${label}.`,
  });
}

export default async function BlogCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; category: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { storeSlug, category } = await params;
  const sp = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);
  const decoded = decodeURIComponent(category);

  const { global, allPublished, posts, theme, isCustomDomain, requestHost } =
    await loadBlogArchiveContext({ storeSlug, filter: { category: decoded } });
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;
  const displayName = posts[0]?.category || decoded.replace(/-/g, ' ');

  return (
    <>
      <JsonLd
        data={buildBlogBreadcrumb({
          storeSlug,
          global,
          requestHost,
          crumbs: [
            { name: 'Blog', path: '/blog' },
            { name: displayName, path: `/blog/category/${category}` },
          ],
        })}
      />
      <BlogListView
        storeSlug={storeSlug}
        global={global}
        theme={theme}
        posts={posts}
        allPublished={allPublished}
        heading={`Category: ${displayName}`}
        currentPage={currentPage}
        basePath={`${storePrefix}/blog/category/${category}`}
        isCustomDomain={isCustomDomain}
      />
    </>
  );
}
