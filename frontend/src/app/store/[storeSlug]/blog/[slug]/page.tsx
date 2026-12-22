import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogPostView } from '@/components/blog/BlogPostView';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadStoreCatalog } from '@/lib/catalogPersistence';
import { loadPersistedPage } from '@/lib/pagePersistence';
import {
  selectRelatedPosts,
  selectRelatedProducts,
} from '@/lib/seo/blogHelpers';
import {
  buildBlogBreadcrumb,
  getRequestHost,
} from '@/lib/seo/blogRouteHelpers';
import { buildStoreUrl, getStoreBaseUrl } from '@/lib/seo/canonical';
import {
  buildBlogPostingJsonLd,
  buildFaqJsonLd,
} from '@/lib/seo/jsonld';
import { buildStoreMetadata } from '@/lib/seo/metadata';
import { extractStoreTheme } from '@/lib/seo/storeTheme';
import {
  getStoreBlogPost,
  getStoreSeoBundle,
  listStoreBlogPosts,
  slugifyText,
} from '@/lib/seoPersistence';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string; slug: string }>;
}): Promise<Metadata> {
  const { storeSlug, slug } = await params;
  const requestHost = await getRequestHost();
  const [{ global }, post] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    getStoreBlogPost(storeSlug, slug),
  ]);

  if (!post || post.status !== 'published') {
    return {};
  }

  return buildStoreMetadata({
    storeSlug,
    relativePath: `/blog/${post.slug}`,
    global,
    override: {
      metaTitle: post.seoTitle,
      metaDescription: post.seoDescription,
      canonicalOverride: post.canonicalOverride,
      noindex: post.noindex,
      nofollow: post.nofollow,
      ogImage: post.ogImage,
    },
    fallbackTitle: post.title,
    fallbackDescription: post.excerpt || post.contentHtml,
    fallbackImage: post.coverImage,
    type: 'article',
    publishedTime: post.publishedAt || undefined,
    modifiedTime: post.updatedAt || undefined,
    authors: post.author ? [post.author] : undefined,
    requestHost,
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ storeSlug: string; slug: string }>;
}) {
  const { storeSlug, slug } = await params;
  const requestHost = await getRequestHost();
  const [{ global }, post, allPublished, catalog, homeDoc] = await Promise.all([
    getStoreSeoBundle(storeSlug),
    getStoreBlogPost(storeSlug, slug),
    listStoreBlogPosts(storeSlug, { status: 'published' }),
    loadStoreCatalog(storeSlug),
    loadPersistedPage(storeSlug, 'home'),
  ]);

  if (!post || post.status !== 'published') {
    notFound();
  }

  const { isCustomDomain } = getStoreBaseUrl(storeSlug, global, requestHost);
  const theme = extractStoreTheme(homeDoc.root, global.siteName);
  const postUrl = buildStoreUrl(storeSlug, `/blog/${post.slug}`, global, requestHost);
  const relatedPosts = selectRelatedPosts(post, allPublished, 3);
  const relatedProducts = selectRelatedProducts(
    post.relatedProductHandles,
    catalog.products
  );

  return (
    <>
      <JsonLd
        data={[
          buildBlogPostingJsonLd({ post, global, url: postUrl }),
          buildFaqJsonLd(post.faqs),
          buildBlogBreadcrumb({
            storeSlug,
            global,
            requestHost,
            crumbs: [
              { name: 'Blog', path: '/blog' },
              {
                name: post.category,
                path: `/blog/category/${encodeURIComponent(slugifyText(post.category))}`,
              },
              { name: post.title, path: `/blog/${post.slug}` },
            ],
          }),
        ]}
      />
      <BlogPostView
        storeSlug={storeSlug}
        global={global}
        theme={theme}
        post={post}
        relatedPosts={relatedPosts}
        relatedProducts={relatedProducts}
        currency={catalog.payments.currency}
        isCustomDomain={isCustomDomain}
      />
    </>
  );
}
