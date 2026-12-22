'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  FileSearch,
  FileText,
  Globe,
  Megaphone,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CatalogMarketing, CatalogProduct, StoreCatalog } from '@/lib/catalogPersistence';
import {
  defaultGlobalSeo,
  type BlogPostRecord,
  type GlobalSeoSettings,
  type PageSeoOverride,
  type RedirectRecord,
} from '@/lib/seoTypes';
import { BlogManagerPanel } from './BlogManagerPanel';
import { PageSeoPanel } from './PageSeoPanel';
import { RedirectsPanel } from './RedirectsPanel';
import { SeoSettingsPanel } from './SeoSettingsPanel';

type MarketingSubTab = 'promotions' | 'seo-settings' | 'page-seo' | 'blog' | 'redirects';

export function MarketingWorkspace({
  storeSlug,
  catalog,
  availablePages,
  newDiscountCode,
  newDiscountPercent,
  onNewDiscountCodeChange,
  onNewDiscountPercentChange,
  onUpdateMarketing,
  onAddDiscount,
  onToggleDiscount,
  onDeleteDiscount,
}: {
  storeSlug: string;
  catalog: StoreCatalog;
  availablePages: Array<{ pageSlug: string; title: string }>;
  newDiscountCode: string;
  newDiscountPercent: string;
  onNewDiscountCodeChange: (v: string) => void;
  onNewDiscountPercentChange: (v: string) => void;
  onUpdateMarketing: (patch: Partial<CatalogMarketing>) => void;
  onAddDiscount: () => void;
  onToggleDiscount: (id: string) => void;
  onDeleteDiscount: (id: string) => void;
}) {
  const [subTab, setSubTab] = useState<MarketingSubTab>('promotions');
  const [globalSeo, setGlobalSeo] = useState<GlobalSeoSettings>(() =>
    defaultGlobalSeo(storeSlug)
  );
  const [pageOverrides, setPageOverrides] = useState<PageSeoOverride[]>([]);
  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [redirects, setRedirects] = useState<RedirectRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadSeoData = useCallback(async () => {
    setLoading(true);
    try {
      const [seoRes, blogRes, redirRes] = await Promise.all([
        fetch(`/api/seo?storeSlug=${encodeURIComponent(storeSlug)}`, { cache: 'no-store' }),
        fetch(`/api/blog?storeSlug=${encodeURIComponent(storeSlug)}`, { cache: 'no-store' }),
        fetch(`/api/redirects?storeSlug=${encodeURIComponent(storeSlug)}`, { cache: 'no-store' }),
      ]);
      if (seoRes.ok) {
        const data = (await seoRes.json()) as {
          global?: GlobalSeoSettings;
          pages?: PageSeoOverride[];
        };
        if (data.global) setGlobalSeo(data.global);
        if (Array.isArray(data.pages)) setPageOverrides(data.pages);
      }
      if (blogRes.ok) {
        const data = (await blogRes.json()) as { posts?: BlogPostRecord[] };
        if (Array.isArray(data.posts)) setPosts(data.posts);
      }
      if (redirRes.ok) {
        const data = (await redirRes.json()) as { redirects?: RedirectRecord[] };
        if (Array.isArray(data.redirects)) setRedirects(data.redirects);
      }
    } finally {
      setLoading(false);
    }
  }, [storeSlug]);

  useEffect(() => {
    void loadSeoData();
  }, [loadSeoData]);

  const products: CatalogProduct[] = catalog.products;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/80 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Marketing, SEO &amp; Blog</h2>
          <p className="text-xs text-neutral-500">
            Manage discounts, global SEO, per-page overrides, built-in blog, and 301/302 redirects for {storeSlug}.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['promotions', Megaphone, 'Promotions'],
              ['seo-settings', Globe, 'SEO Settings'],
              ['page-seo', FileSearch, 'Page SEO'],
              ['blog', FileText, `Blog (${posts.length})`],
              ['redirects', ArrowLeftRight, `Redirects (${redirects.length})`],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                subTab === id
                  ? 'bg-white text-black'
                  : 'border border-neutral-800 bg-[#121212] text-neutral-300 hover:border-neutral-700 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && subTab !== 'promotions' ? (
        <div className="rounded-2xl border border-dashed border-neutral-800 bg-[#0F0F0F] p-8 text-center text-xs text-neutral-500">
          Loading SEO &amp; Blog configuration...
        </div>
      ) : subTab === 'promotions' ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4 text-xs">
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Free Shipping Threshold ({catalog.payments.currency})
            </label>
            <input
              type="number"
              value={catalog.marketing.freeShippingThreshold}
              onChange={(e) =>
                onUpdateMarketing({
                  freeShippingThreshold: Number.parseFloat(e.target.value) || 0,
                })
              }
              className="w-48 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newDiscountCode}
              onChange={(e) => onNewDiscountCodeChange(e.target.value)}
              placeholder="Promo code (e.g. SAVE15)"
              className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2 text-xs uppercase text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
            />
            <input
              type="number"
              value={newDiscountPercent}
              onChange={(e) => onNewDiscountPercentChange(e.target.value)}
              placeholder="% off"
              className="w-24 rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
            />
            <button
              type="button"
              onClick={onAddDiscount}
              disabled={!newDiscountCode.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Code
            </button>
          </div>
          <div className="space-y-2">
            {catalog.marketing.discounts.map((disc) => (
              <div
                key={disc.id}
                className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-[#0F0F0F] px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{disc.code}</div>
                  <div className="text-[11px] text-neutral-500">
                    {disc.percentOff}% off entire order
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleDiscount(disc.id)}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-semibold ${
                      disc.active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {disc.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDiscount(disc.id)}
                    title="Delete code"
                    className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : subTab === 'seo-settings' ? (
        <SeoSettingsPanel
          storeSlug={storeSlug}
          settings={globalSeo}
          onSaved={setGlobalSeo}
        />
      ) : subTab === 'page-seo' ? (
        <PageSeoPanel
          storeSlug={storeSlug}
          overrides={pageOverrides}
          availablePages={availablePages}
          onSaved={(saved) =>
            setPageOverrides((prev) => [
              saved,
              ...prev.filter((item) => item.id !== saved.id),
            ])
          }
        />
      ) : subTab === 'blog' ? (
        <BlogManagerPanel
          storeSlug={storeSlug}
          posts={posts}
          products={products}
          globalSeo={globalSeo}
          onPostsChange={setPosts}
          onRedirectCreated={(redir) =>
            setRedirects((prev) => [redir, ...prev.filter((r) => r.id !== redir.id)])
          }
        />
      ) : (
        <RedirectsPanel
          storeSlug={storeSlug}
          redirects={redirects}
          onUpdated={setRedirects}
        />
      )}
    </div>
  );
}
