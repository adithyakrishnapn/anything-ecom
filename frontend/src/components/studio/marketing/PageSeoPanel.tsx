'use client';

import React, { useState } from 'react';
import { Check, Save, Upload } from 'lucide-react';
import type { PageSeoOverride, SeoTargetType } from '@/lib/seoTypes';

export function PageSeoPanel({
  storeSlug,
  overrides,
  availablePages,
  onSaved,
}: {
  storeSlug: string;
  overrides: PageSeoOverride[];
  availablePages: Array<{ pageSlug: string; title: string }>;
  onSaved: (next: PageSeoOverride) => void;
}) {
  const [targetType, setTargetType] = useState<SeoTargetType>('page');
  const [targetKey, setTargetKey] = useState<string>('home');
  const [metaTitle, setMetaTitle] = useState<string>('');
  const [metaDescription, setMetaDescription] = useState<string>('');
  const [canonicalOverride, setCanonicalOverride] = useState<string>('');
  const [ogImage, setOgImage] = useState<string>('');
  const [noindex, setNoindex] = useState<boolean>(false);
  const [nofollow, setNofollow] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function loadExisting(type: SeoTargetType, key: string) {
    setTargetType(type);
    setTargetKey(key);
    const match = overrides.find(
      (o) => o.targetType === type && o.targetKey === key
    );
    setMetaTitle(match?.metaTitle || '');
    setMetaDescription(match?.metaDescription || '');
    setCanonicalOverride(match?.canonicalOverride || '');
    setOgImage(match?.ogImage || '');
    setNoindex(Boolean(match?.noindex));
    setNofollow(Boolean(match?.nofollow));
    setStatus(null);
  }

  async function handleSave() {
    if (!targetKey.trim()) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'page',
          storeSlug,
          targetType,
          targetKey: targetKey.trim(),
          metaTitle,
          metaDescription,
          canonicalOverride,
          noindex,
          nofollow,
          ogImage,
        }),
      });
      const data = (await res.json()) as { page?: PageSeoOverride; error?: string };
      if (!res.ok || !data.page) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      onSaved(data.page);
      setStatus({ type: 'ok', text: `Saved SEO override for ${targetType}:${targetKey}.` });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save override',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleOgUpload(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('storeSlug', storeSlug);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string };
    if (res.ok && data.url) setOgImage(data.url);
  }

  const inputCls =
    'w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Per-Page SEO Overrides</h3>
          <p className="text-xs text-neutral-500">
            Override title, meta description (~155 chars), canonical URL, OG image, or noindex per route.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !targetKey.trim()}
          className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Override'}
        </button>
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            status.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {status.type === 'ok' && <Check className="h-3.5 w-3.5" />}
          <span>{status.text}</span>
        </div>
      )}

      {/* Quick Target Pills */}
      <div className="flex flex-wrap gap-1.5">
        {availablePages.map((p) => (
          <button
            key={p.pageSlug}
            type="button"
            onClick={() => loadExisting('page', p.pageSlug)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              targetType === 'page' && targetKey === p.pageSlug
                ? 'border-white bg-white text-black'
                : 'border-neutral-800 bg-[#141414] text-neutral-300 hover:border-neutral-700'
            }`}
          >
            Page: /{p.pageSlug}
          </button>
        ))}
        <button
          type="button"
          onClick={() => loadExisting('blog', 'index')}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            targetType === 'blog' && targetKey === 'index'
              ? 'border-white bg-white text-black'
              : 'border-neutral-800 bg-[#141414] text-neutral-300 hover:border-neutral-700'
          }`}
        >
          Blog Index (/blog)
        </button>
      </div>

      <div className="space-y-4 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Route Type
            </label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as SeoTargetType)}
              className={inputCls}
            >
              <option value="page">Store Page</option>
              <option value="static">Static Page</option>
              <option value="product">Product</option>
              <option value="collection">Collection</option>
              <option value="blog">Blog</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Target Slug / Handle
            </label>
            <input
              type="text"
              value={targetKey}
              onChange={(e) => setTargetKey(e.target.value)}
              placeholder="home, about, or product-handle"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
            Meta Title ({metaTitle.length}/60 recommended)
          </label>
          <input
            type="text"
            value={metaTitle}
            onChange={(e) => setMetaTitle(e.target.value)}
            placeholder="Leave empty for automatic fallback"
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
            Meta Description ({metaDescription.length}/155 chars)
          </label>
          <textarea
            rows={2}
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
            placeholder="Leave empty for automatic fallback"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Canonical URL Override
            </label>
            <input
              type="text"
              value={canonicalOverride}
              onChange={(e) => setCanonicalOverride(e.target.value)}
              placeholder="Optional full URL or /path"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              OG Image Override
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={ogImage}
                onChange={(e) => setOgImage(e.target.value)}
                placeholder="https://..."
                className={inputCls}
              />
              <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-800 bg-[#141414] px-3 text-[11px] text-neutral-300 hover:border-neutral-700 hover:text-white">
                <Upload className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleOgUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-neutral-300">
            <input
              type="checkbox"
              checked={noindex}
              onChange={(e) => setNoindex(e.target.checked)}
              className="h-4 w-4 rounded accent-white"
            />
            noindex (exclude from Google &amp; sitemap.xml)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-neutral-300">
            <input
              type="checkbox"
              checked={nofollow}
              onChange={(e) => setNofollow(e.target.checked)}
              className="h-4 w-4 rounded accent-white"
            />
            nofollow
          </label>
        </div>
      </div>

      {overrides.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-neutral-400">Saved Overrides</div>
          {overrides.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => loadExisting(item.targetType, item.targetKey)}
              className="flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-[#0F0F0F] px-4 py-2.5 text-left text-xs hover:border-neutral-700"
            >
              <div>
                <span className="font-semibold text-white">
                  {item.targetType}:{item.targetKey}
                </span>
                <span className="ml-2 text-neutral-500">
                  {item.metaTitle || '(default title)'}
                </span>
              </div>
              {item.noindex && (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  noindex
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
