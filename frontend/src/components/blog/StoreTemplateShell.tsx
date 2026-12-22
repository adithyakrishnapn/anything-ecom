import React from 'react';
import Link from 'next/link';
import { NodeRenderer } from '@/builder/renderer';
import type { StoreTemplateTheme } from '@/lib/seo/storeTheme';

export function StoreTemplateShell({
  storeSlug,
  theme,
  isCustomDomain,
  children,
}: {
  storeSlug: string;
  theme: StoreTemplateTheme;
  isCustomDomain: boolean;
  children: React.ReactNode;
}) {
  const storePrefix = isCustomDomain ? '' : `/store/${encodeURIComponent(storeSlug)}`;
  const homeHref = storePrefix || '/';

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: theme.pageBg, color: theme.bodyColor }}
    >
      {theme.announcementNode && <NodeRenderer node={theme.announcementNode} />}

      {/* Store Header matching the store's active template */}
      <header
        style={{
          backgroundColor: theme.headerBg,
          borderBottom: theme.headerBorder,
          padding: '16px 24px',
        }}
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4">
          <Link
            href={homeHref}
            style={{
              color: theme.headerText,
              fontSize: '18px',
              fontWeight: 800,
              letterSpacing: '0.08em',
            }}
          >
            {theme.brandName}
          </Link>

          <nav className="flex flex-wrap items-center gap-6">
            {theme.navLinks.slice(0, 3).map((label) => (
              <Link
                key={label}
                href={`${homeHref}#products`}
                style={{ color: theme.headerText, fontSize: '14px', opacity: 0.85 }}
                className="transition hover:opacity-100"
              >
                {label}
              </Link>
            ))}
            <Link
              href={`${storePrefix}/blog`}
              style={{
                color: theme.headerText,
                fontSize: '14px',
                fontWeight: 700,
              }}
            >
              Journal
            </Link>
            <Link
              href={`${storePrefix}/blog/rss.xml`}
              style={{ color: theme.headerText, fontSize: '12px', opacity: 0.7 }}
              className="transition hover:opacity-100"
            >
              RSS
            </Link>
          </nav>

          <Link
            href={`${homeHref}#products`}
            style={{
              backgroundColor: theme.accentBg,
              color: theme.accentText,
              borderRadius: '9999px',
              padding: '7px 14px',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            {theme.cartLabel}
          </Link>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      {theme.footerNode && <NodeRenderer node={theme.footerNode} />}
    </div>
  );
}
