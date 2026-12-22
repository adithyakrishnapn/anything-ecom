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
  params: Promise<{ storeSlug: string; tag: string }>;
}): Promise<Metadata> {
  const { storeSlug, tag } = await params;
  const label = decodeURIComponent(tag).replace(/-/g, ' ');
  return buildArchiveMetadata({
    storeSlug,
    relativePath: `/blog/tag/${tag}`,
    title: `Tag: ${label}`,
    description: `Articles tagged with ${label}.`,
  });
}

export default async function BlogTagPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; tag: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { storeSlug, tag } = await params;
  const sp = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);
  const decoded = decodeURIComponent(tag);

  const { global, allPublished, posts, theme, isCustomDomain, requestHost } =
    await loadBlogArchiveContext({ storeSlug, filter: { tag: decoded } });
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;

  return (
    <>
      <JsonLd
        data={buildBlogBreadcrumb({
          storeSlug,
          global,
          requestHost,
          crumbs: [
            { name: 'Blog', path: '/blog' },
            { name: `#${decoded}`, path: `/blog/tag/${tag}` },
          ],
        })}
      />
      <BlogListView
        storeSlug={storeSlug}
        global={global}
        theme={theme}
        posts={posts}
        allPublished={allPublished}
        heading={`Tag: #${decoded}`}
        currentPage={currentPage}
        basePath={`${storePrefix}/blog/tag/${tag}`}
        isCustomDomain={isCustomDomain}
      />
    </>
  );
}
