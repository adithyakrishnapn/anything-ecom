'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, Eye, Sparkles, Upload } from 'lucide-react';
import { NodeRenderer } from '@/builder/renderer';
import { DEFAULT_STOREFRONT_PAGE, STOREFRONT_TEMPLATES, type StorefrontTemplate } from '@/builder/templates';
import {
  applyTemplateStyleJson,
  extractTemplateStyleJson,
  type ParsedTemplateImport,
} from '@/builder/templateStyle';
import { ImportStyleModal } from '@/components/studio/ImportStyleModal';

const CATEGORIES = ['All', 'Fashion', 'Electronics', 'Beauty', 'Food & Beverage'] as const;

export default function TemplatesPage() {
  const router = useRouter();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [storeSlug, setStoreSlug] = useState('demo-store');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);

  const filtered = useMemo(
    () =>
      category === 'All'
        ? STOREFRONT_TEMPLATES
        : STOREFRONT_TEMPLATES.filter((t) => t.category === category),
    [category]
  );

  async function handleUseTemplate(template: StorefrontTemplate) {
    const targetStore = storeSlug.trim() || 'demo-store';
    setApplyingId(template.id);
    setErrorMsg('');
    try {
      const doc = template.buildDocument(targetStore, 'home');
      const res = await fetch('/api/templates/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: doc.storeSlug,
          pageSlug: doc.pageSlug,
          title: doc.title,
          treeJson: JSON.stringify(doc.root),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      router.push(`/studio?store=${encodeURIComponent(targetStore)}&page=home`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to apply template');
      setApplyingId(null);
    }
  }

  async function handleImportJson(parsed: ParsedTemplateImport) {
    const targetStore = storeSlug.trim() || 'demo-store';
    setApplyingId('custom-import');
    setErrorMsg('');
    try {
      const baseDoc = DEFAULT_STOREFRONT_PAGE;
      const nextRoot =
        parsed.kind === 'document'
          ? parsed.root
          : applyTemplateStyleJson(baseDoc.root, parsed.style);
      const nextTitle =
        parsed.kind === 'document'
          ? parsed.title || 'Custom Storefront'
          : parsed.style.name || 'Custom Styled Storefront';

      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: targetStore,
          pageSlug: 'home',
          title: nextTitle,
          treeJson: JSON.stringify(nextRoot),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      router.push(`/studio?store=${encodeURIComponent(targetStore)}&page=home`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to import template JSON';
      setErrorMsg(msg);
      setApplyingId(null);
      throw new Error(msg);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-neutral-800/90 bg-[#0A0A0A]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-neutral-400 transition hover:border-neutral-700 hover:text-white"
              title="Back to Home"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2.5">
              <span className="text-base tracking-tight text-white">
                <span className="font-bold">anything</span>
                <span className="font-light text-neutral-400">ecom</span>
              </span>
              <span className="text-neutral-700">/</span>
              <h1 className="text-xs font-medium text-neutral-300">Storefront Templates</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <label className="flex items-center gap-2 text-xs text-neutral-400">
              <span>Target Store</span>
              <input
                type="text"
                value={storeSlug}
                onChange={(e) => setStoreSlug(e.target.value)}
                placeholder="demo-store"
                className="w-36 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-neutral-700 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5 text-neutral-400" />
              Import Style / JSON
            </button>
            <Link
              href={`/studio?store=${encodeURIComponent(storeSlug.trim() || 'demo-store')}&page=home`}
              className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Category Filters */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-white text-black'
                    : 'border border-neutral-800 bg-[#0A0A0A] text-neutral-400 hover:border-neutral-700 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {errorMsg && (
            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              {errorMsg}
            </span>
          )}
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {filtered.map((template) => {
            const previewDoc = template.buildDocument(storeSlug || 'demo-store', 'home');
            const isApplying = applyingId === template.id;

            return (
              <div
                key={template.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-neutral-800/90 bg-[#0A0A0A] shadow-[0_12px_40px_rgba(0,0,0,0.6)] transition hover:border-neutral-700"
              >
                {/* Scaled Live Preview */}
                <div className="relative h-72 w-full overflow-hidden border-b border-neutral-800 bg-white">
                  <div
                    className="pointer-events-none origin-top-left bg-white"
                    style={{
                      width: '1280px',
                      transform: 'scale(0.45)',
                    }}
                  >
                    <NodeRenderer node={previewDoc.root} />
                  </div>
                  <span
                    className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow"
                    style={{ backgroundColor: template.accentColor }}
                  >
                    {template.category}
                  </span>
                </div>

                {/* Metadata & Actions */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-white">{template.name}</h2>
                      <div className="flex flex-wrap gap-1.5">
                        {template.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-neutral-800 bg-[#141414] px-2 py-0.5 text-[10px] font-medium text-neutral-400"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                      {template.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(template)}
                      disabled={isApplying}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                    >
                      {isApplying ? (
                        <>Applying &amp; Saving...</>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Use Template
                        </>
                      )}
                    </button>
                    <Link
                      href={`/studio?store=${encodeURIComponent(storeSlug.trim() || 'demo-store')}&page=home&template=${encodeURIComponent(template.id)}`}
                      className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#141414] px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:border-neutral-700 hover:bg-[#1C1C1C]"
                    >
                      <Eye className="h-3.5 w-3.5 text-neutral-400" />
                      Try in Studio
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex items-center justify-center gap-2 rounded-2xl border border-neutral-800/80 bg-[#0A0A0A] p-4 text-xs text-neutral-400">
          <Sparkles className="h-4 w-4 text-white" />
          <span>
            Every template includes an editable composable Header, Hero, Trust Grid, Product Grid Loop, Newsletter, and AI JSON editing support.
          </span>
        </div>
      </main>

      <ImportStyleModal
        open={showImportModal}
        initialStyle={extractTemplateStyleJson(DEFAULT_STOREFRONT_PAGE.root)}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportJson}
      />
    </div>
  );
}
