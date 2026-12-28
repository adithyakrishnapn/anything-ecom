'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Eye,
  FilePlus2,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { NodeRenderer } from '@/builder/renderer';
import type { BuilderNode } from '@/builder/ast';
import {
  DEFAULT_STOREFRONT_PAGE,
  STOREFRONT_TEMPLATES,
  type StorefrontTemplate,
} from '@/builder/templates';
import {
  applyTemplateStyleJson,
  extractTemplateStyleJson,
  type ParsedTemplateImport,
} from '@/builder/templateStyle';
import { ImportStyleModal } from '@/components/studio/ImportStyleModal';

const CATEGORIES = [
  'All',
  'Fashion',
  'Electronics',
  'Beauty',
  'Food & Beverage',
] as const;

function buildBlankRoot(storeName: string): BuilderNode {
  return {
    id: 'root_page',
    type: 'Page',
    label: 'Page Root',
    props: {
      title: storeName,
      backgroundColor: '#FFFFFF',
    },
    styles: {
      minHeight: '100vh',
      width: '100%',
      backgroundColor: '#FFFFFF',
      color: '#111827',
      display: 'flex',
      flexDirection: 'column',
    },
    children: [
      {
        id: 'blank_section',
        type: 'Section',
        label: 'Hero Section',
        props: {},
        styles: {
          width: '100%',
          paddingTop: '96px',
          paddingBottom: '96px',
          paddingLeft: '24px',
          paddingRight: '24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          backgroundColor: '#FFFFFF',
        },
        children: [
          {
            id: 'blank_heading',
            type: 'Heading',
            label: 'Heading',
            props: {
              text: storeName,
              level: 'h1',
            },
            styles: {
              fontSize: '42px',
              fontWeight: '700',
              textAlign: 'center',
              color: '#111827',
              margin: '0px',
            },
            children: [],
          },
          {
            id: 'blank_text',
            type: 'Text',
            label: 'Subtitle',
            props: {
              text: 'Start adding sections and blocks in the visual studio.',
            },
            styles: {
              fontSize: '16px',
              textAlign: 'center',
              color: '#6B7280',
              margin: '0px',
            },
            children: [],
          },
        ],
      },
    ],
  };
}

export function StoreSetupClient({
  storeSlug,
  storeName,
}: {
  storeSlug: string;
  storeName: string;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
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

  async function saveHomePage(title: string, root: BuilderNode) {
    const res = await fetch('/api/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeSlug,
        pageSlug: 'home',
        title,
        treeJson: JSON.stringify(root),
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    router.push(`/studio?store=${encodeURIComponent(storeSlug)}&page=home`);
  }

  async function handleStartFromScratch() {
    setApplyingId('scratch');
    setErrorMsg('');
    try {
      await saveHomePage(storeName, buildBlankRoot(storeName));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to create blank store page'
      );
      setApplyingId(null);
    }
  }

  async function handleUseTemplate(template: StorefrontTemplate) {
    setApplyingId(template.id);
    setErrorMsg('');
    try {
      const doc = template.buildDocument(storeSlug, 'home');
      const res = await fetch('/api/templates/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug,
          pageSlug: 'home',
          title: doc.title,
          treeJson: JSON.stringify(doc.root),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      router.push(`/studio?store=${encodeURIComponent(storeSlug)}&page=home`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to apply template'
      );
      setApplyingId(null);
    }
  }

  async function handleImportJson(parsed: ParsedTemplateImport) {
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
          ? parsed.title || storeName
          : parsed.style.name || storeName;
      await saveHomePage(nextTitle, nextRoot);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to import template JSON';
      setErrorMsg(msg);
      setApplyingId(null);
      throw new Error(msg);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-neutral-800/90 bg-[#0A0A0A]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-neutral-400 transition hover:border-neutral-700 hover:text-white"
              title="Back to Stores"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2.5">
              <span className="text-base tracking-tight text-white">
                <span className="font-bold">anything</span>
                <span className="font-light text-neutral-400">ecom</span>
              </span>
              <span className="text-neutral-700">/</span>
              <span className="text-xs font-medium text-neutral-300">
                {storeName}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-neutral-700 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5 text-neutral-400" />
            Import Style / JSON
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        {/* Heading */}
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/60 bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            <Check className="h-3 w-3" />
            Store created
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
            How do you want to start {storeName}?
          </h1>
          <p className="mt-2 text-sm text-neutral-400">
            Begin with a clean blank canvas or pick a storefront template and
            customize every section in the visual studio.
          </p>
        </div>

        {errorMsg && (
          <div className="mt-6 rounded-xl border border-red-900/60 bg-red-950/40 px-4 py-3 text-xs text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Start from Scratch CTA Card */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-[#0A0A0A] p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-[#141414] text-white">
              <FilePlus2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Create from scratch
              </h2>
              <p className="mt-0.5 text-xs text-neutral-400">
                Open a blank canvas in the studio and design your storefront
                section by section.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartFromScratch}
            disabled={applyingId !== null}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
          >
            {applyingId === 'scratch' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Opening studio...
              </>
            ) : (
              <>
                Start Blank
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {/* Templates Divider & Filters */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-neutral-400" />
            <span>Or choose a template</span>
          </div>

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
        </div>

        {/* Templates Grid */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {filtered.map((template) => {
            const previewDoc = template.buildDocument(storeSlug, 'home');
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
                      <h3 className="text-base font-bold text-white">
                        {template.name}
                      </h3>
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
                      disabled={applyingId !== null}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                    >
                      {isApplying ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Applying template...
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Use Template
                        </>
                      )}
                    </button>
                    <Link
                      href={`/studio?store=${encodeURIComponent(storeSlug)}&page=home&template=${encodeURIComponent(template.id)}`}
                      className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#141414] px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:border-neutral-700 hover:bg-[#1C1C1C]"
                    >
                      <Eye className="h-3.5 w-3.5 text-neutral-400" />
                      Preview
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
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
