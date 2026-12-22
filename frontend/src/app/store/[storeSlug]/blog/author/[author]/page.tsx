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
  params: Promise<{ storeSlug: string; author: string }>;
}): Promise<Metadata> {
  const { storeSlug, author } = await params;
  const label = decodeURIComponent(author).replace(/-/g, ' ');
  return buildArchiveMetadata({
    storeSlug,
    relativePath: `/blog/author/${author}`,
    title: `Author: ${label}`,
    description: `Articles written by ${label}.`,
  });
}

export default async function BlogAuthorPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; author: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { storeSlug, author } = await params;
  const sp = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);
  const decoded = decodeURIComponent(author);

  const { global, allPublished, posts, theme, isCustomDomain, requestHost } =
    await loadBlogArchiveContext({ storeSlug, filter: { author: decoded } });
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;
  const displayName = posts[0]?.author || decoded.replace(/-/g, ' ');

  return (
    <>
      <JsonLd
        data={buildBlogBreadcrumb({
          storeSlug,
          global,
          requestHost,
          crumbs: [
            { name: 'Blog', path: '/blog' },
            { name: displayName, path: `/blog/author/${author}` },
          ],
        })}
      />
      <BlogListView
        storeSlug={storeSlug}
        global={global}
        theme={theme}
        posts={posts}
        allPublished={allPublished}
        heading={`Author: ${displayName}`}
        currentPage={currentPage}
        basePath={`${storePrefix}/blog/author/${author}`}
        isCustomDomain={isCustomDomain}
      />
    </>
  );
}
