import Link from 'next/link';
import { Calendar, ChevronRight, Clock, Tag, User } from 'lucide-react';
import type { CatalogProduct } from '@/lib/catalogPersistence';
import { prepareArticleContent } from '@/lib/seo/blogHelpers';
import type { StoreTemplateTheme } from '@/lib/seo/storeTheme';
import { slugifyText, type BlogPostRecord, type GlobalSeoSettings } from '@/lib/seoTypes';
import { StoreTemplateShell } from './StoreTemplateShell';

export function BlogPostView({
  storeSlug,
  global,
  theme,
  post,
  relatedPosts,
  relatedProducts,
  currency,
  isCustomDomain = false,
}: {
  storeSlug: string;
  global: GlobalSeoSettings;
  theme: StoreTemplateTheme;
  post: BlogPostRecord;
  relatedPosts: BlogPostRecord[];
  relatedProducts: CatalogProduct[];
  currency: string;
  isCustomDomain?: boolean;
}) {
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;
  const { html, headings } = prepareArticleContent(post.contentHtml);
  const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'INR' ? '₹' : '$';

  return (
    <StoreTemplateShell
      storeSlug={storeSlug}
      theme={theme}
      isCustomDomain={isCustomDomain}
    >
      {/* Template-matched Article Hero Banner */}
      <section
        style={{
          backgroundColor: theme.heroBg,
          padding: '44px 24px',
        }}
      >
        <div className="mx-auto max-w-[1040px]">
          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="mb-5 flex flex-wrap items-center gap-1.5 text-xs"
            style={{ color: theme.heroSubheadingColor }}
          >
            <Link href={storePrefix || '/'} className="hover:underline">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={`${storePrefix}/blog`} className="hover:underline">
              Blog
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`${storePrefix}/blog/category/${encodeURIComponent(slugifyText(post.category))}`}
              className="hover:underline"
            >
              {post.category}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="truncate font-semibold" style={{ color: theme.heroHeadingColor }}>
              {post.title}
            </span>
          </nav>

          <Link
            href={`${storePrefix}/blog/category/${encodeURIComponent(slugifyText(post.category))}`}
            className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: theme.badgeBg,
              color: theme.badgeText,
            }}
          >
            {post.category}
          </Link>
          <h1
            className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl"
            style={{ color: theme.heroHeadingColor }}
          >
            {post.title}
          </h1>
          {post.excerpt && (
            <p
              className="mt-3 max-w-3xl text-base leading-relaxed"
              style={{ color: theme.heroSubheadingColor }}
            >
              {post.excerpt}
            </p>
          )}
          <div
            className="mt-5 flex flex-wrap items-center gap-4 text-xs"
            style={{ color: theme.heroSubheadingColor }}
          >
            <Link
              href={`${storePrefix}/blog/author/${encodeURIComponent(slugifyText(post.author))}`}
              className="inline-flex items-center gap-1.5 font-semibold hover:underline"
              style={{ color: theme.heroHeadingColor }}
            >
              <User className="h-3.5 w-3.5" />
              {post.author}
            </Link>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(post.publishedAt || post.updatedAt).toLocaleDateString()}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {post.readingTimeMinutes} min read
            </span>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1040px] px-6 py-10">
        <article>
          {post.coverImage && (
            <div
              className="mb-10 overflow-hidden"
              style={{
                border: theme.cardBorder,
                borderRadius: theme.cardRadius,
              }}
            >
              <img
                src={post.coverImage}
                alt={post.coverAlt || post.title}
                className="max-h-[460px] w-full object-cover"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-4">
            {headings.length > 0 && (
              <aside className="lg:col-span-1">
                <div
                  className="sticky top-8 p-4"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: theme.cardBorder,
                    borderRadius: theme.cardRadius,
                  }}
                >
                  <div
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: theme.headingColor }}
                  >
                    Table of Contents
                  </div>
                  <ul className="mt-3 space-y-2 text-xs">
                    {headings.map((h) => (
                      <li key={h.id} className={h.level === 3 ? 'pl-3' : ''}>
                        <a
                          href={`#${h.id}`}
                          className="hover:underline"
                          style={{ color: theme.mutedColor }}
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            )}

            <div className={headings.length > 0 ? 'lg:col-span-3' : 'lg:col-span-4'}>
              <div
                className="space-y-4 text-base leading-7 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_img]:my-6 [&_img]:rounded-xl [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
                style={{ color: theme.bodyColor }}
                dangerouslySetInnerHTML={{ __html: html }}
              />

              {post.tags.length > 0 && (
                <div
                  className="mt-8 flex flex-wrap gap-2 pt-6"
                  style={{ borderTop: theme.cardBorder }}
                >
                  {post.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`${storePrefix}/blog/tag/${encodeURIComponent(slugifyText(tag))}`}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                      }}
                    >
                      <Tag className="h-3 w-3" />
                      {tag}
                    </Link>
                  ))}
                </div>
              )}

              {post.faqs.length > 0 && (
                <section
                  className="mt-10 p-6"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: theme.cardBorder,
                    borderRadius: theme.cardRadius,
                  }}
                >
                  <h2 className="text-xl font-bold" style={{ color: theme.headingColor }}>
                    Frequently Asked Questions
                  </h2>
                  <div className="mt-4 space-y-4">
                    {post.faqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="pb-4 last:border-b-0 last:pb-0"
                        style={{ borderBottom: idx < post.faqs.length - 1 ? theme.cardBorder : 'none' }}
                      >
                        <h3 className="text-sm font-semibold" style={{ color: theme.headingColor }}>
                          {faq.question}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed" style={{ color: theme.mutedColor }}>
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </article>

        {relatedProducts.length > 0 && (
          <section className="mt-14 pt-10" style={{ borderTop: theme.cardBorder }}>
            <h2 className="text-xl font-bold" style={{ color: theme.headingColor }}>
              Featured Products
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((product) => (
                <div
                  key={product.id}
                  className="overflow-hidden"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: theme.cardBorder,
                    borderRadius: theme.cardRadius,
                  }}
                >
                  <img
                    src={product.image}
                    alt={product.title}
                    className="h-44 w-full object-cover"
                  />
                  <div className="p-4">
                    <div
                      className="text-xs font-semibold uppercase"
                      style={{ color: theme.mutedColor }}
                    >
                      {product.category}
                    </div>
                    <div className="mt-1 font-semibold" style={{ color: theme.headingColor }}>
                      {product.title}
                    </div>
                    <div className="mt-2 font-bold" style={{ color: theme.headingColor }}>
                      {symbol}
                      {product.price.toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {relatedPosts.length > 0 && (
          <section className="mt-14 pt-10" style={{ borderTop: theme.cardBorder }}>
            <h2 className="text-xl font-bold" style={{ color: theme.headingColor }}>
              Related Stories
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  href={`${storePrefix}/blog/${encodeURIComponent(rel.slug)}`}
                  className="p-4 transition hover:shadow-sm"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: theme.cardBorder,
                    borderRadius: theme.cardRadius,
                  }}
                >
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    {rel.category}
                  </span>
                  <div className="mt-2 font-semibold" style={{ color: theme.headingColor }}>
                    {rel.title}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs" style={{ color: theme.mutedColor }}>
                    {rel.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </StoreTemplateShell>
  );
}
