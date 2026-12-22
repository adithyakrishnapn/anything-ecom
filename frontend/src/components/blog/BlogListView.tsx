import Link from 'next/link';
import { Calendar, Clock, Tag, User } from 'lucide-react';
import type { StoreTemplateTheme } from '@/lib/seo/storeTheme';
import { slugifyText, type BlogPostRecord, type GlobalSeoSettings } from '@/lib/seoTypes';
import { StoreTemplateShell } from './StoreTemplateShell';

export function BlogListView({
  storeSlug,
  global,
  theme,
  posts,
  allPublished,
  heading,
  subheading,
  currentPage,
  pageSize = 9,
  basePath,
  isCustomDomain = false,
}: {
  storeSlug: string;
  global: GlobalSeoSettings;
  theme: StoreTemplateTheme;
  posts: BlogPostRecord[];
  allPublished: BlogPostRecord[];
  heading: string;
  subheading?: string;
  currentPage: number;
  pageSize?: number;
  basePath: string;
  isCustomDomain?: boolean;
}) {
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;
  const totalPages = Math.max(1, Math.ceil(posts.length / pageSize));
  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const visible = posts.slice((safePage - 1) * pageSize, safePage * pageSize);

  const categories = Array.from(
    new Set(allPublished.map((p) => p.category).filter(Boolean))
  );

  return (
    <StoreTemplateShell
      storeSlug={storeSlug}
      theme={theme}
      isCustomDomain={isCustomDomain}
    >
      {/* Template-matched Hero Header */}
      <section
        style={{
          backgroundColor: theme.heroBg,
          padding: '48px 24px',
        }}
      >
        <div className="mx-auto max-w-[1200px]">
          <span
            className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: theme.badgeBg,
              color: theme.badgeText,
            }}
          >
            {global.siteName} Journal
          </span>
          <h1
            className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl"
            style={{ color: theme.heroHeadingColor }}
          >
            {heading}
          </h1>
          {subheading && (
            <p
              className="mt-3 max-w-2xl text-base leading-relaxed"
              style={{ color: theme.heroSubheadingColor }}
            >
              {subheading}
            </p>
          )}

          {categories.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href={`${storePrefix}/blog`}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition"
                style={{
                  backgroundColor: theme.accentBg,
                  color: theme.accentText,
                }}
              >
                All Posts
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat}
                  href={`${storePrefix}/blog/category/${encodeURIComponent(slugifyText(cat))}`}
                  className="rounded-full px-3.5 py-1.5 text-xs font-medium transition hover:opacity-90"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  {cat}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <main className="mx-auto max-w-[1200px] px-6 py-12">
        {visible.length === 0 ? (
          <div
            className="p-12 text-center text-sm"
            style={{
              backgroundColor: theme.cardBg,
              border: theme.cardBorder,
              borderRadius: theme.cardRadius,
              color: theme.mutedColor,
            }}
          >
            No published posts yet. Create and publish posts from Studio &rarr; Backend &rarr; Marketing &rarr; Blog.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((post) => (
              <article
                key={post.id}
                className="flex flex-col overflow-hidden transition hover:shadow-md"
                style={{
                  backgroundColor: theme.cardBg,
                  border: theme.cardBorder,
                  borderRadius: theme.cardRadius,
                }}
              >
                {post.coverImage && (
                  <Link href={`${storePrefix}/blog/${encodeURIComponent(post.slug)}`}>
                    <img
                      src={post.coverImage}
                      alt={post.coverAlt || post.title}
                      className="h-52 w-full object-cover"
                    />
                  </Link>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div>
                    <Link
                      href={`${storePrefix}/blog/category/${encodeURIComponent(slugifyText(post.category))}`}
                      className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                      }}
                    >
                      {post.category}
                    </Link>
                  </div>
                  <h2
                    className="mt-3 text-lg font-bold leading-snug"
                    style={{ color: theme.headingColor }}
                  >
                    <Link
                      href={`${storePrefix}/blog/${encodeURIComponent(post.slug)}`}
                      className="hover:underline"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  <p
                    className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed"
                    style={{ color: theme.mutedColor }}
                  >
                    {post.excerpt}
                  </p>
                  <div
                    className="mt-4 flex flex-wrap items-center gap-3 pt-3 text-xs"
                    style={{
                      borderTop: theme.cardBorder,
                      color: theme.mutedColor,
                    }}
                  >
                    <Link
                      href={`${storePrefix}/blog/author/${encodeURIComponent(slugifyText(post.author))}`}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <User className="h-3.5 w-3.5" />
                      {post.author}
                    </Link>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(post.publishedAt || post.updatedAt).toLocaleDateString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {post.readingTimeMinutes} min read
                    </span>
                  </div>
                  {post.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {post.tags.slice(0, 3).map((tag) => (
                        <Link
                          key={tag}
                          href={`${storePrefix}/blog/tag/${encodeURIComponent(slugifyText(tag))}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: theme.badgeBg,
                            color: theme.badgeText,
                          }}
                        >
                          <Tag className="h-2.5 w-2.5" />
                          {tag}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <Link
                key={pageNum}
                href={`${basePath}?page=${pageNum}`}
                className="px-3.5 py-1.5 text-xs font-semibold transition"
                style={{
                  borderRadius: `${theme.btnRadius}px`,
                  ...(pageNum === safePage
                    ? { backgroundColor: theme.accentBg, color: theme.accentText }
                    : {
                        backgroundColor: theme.cardBg,
                        border: theme.cardBorder,
                        color: theme.headingColor,
                      }),
                }}
              >
                {pageNum}
              </Link>
            ))}
          </div>
        )}
      </main>
    </StoreTemplateShell>
  );
}
