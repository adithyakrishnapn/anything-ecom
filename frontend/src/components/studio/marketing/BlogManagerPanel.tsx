'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CatalogProduct } from '@/lib/catalogPersistence';
import type {
  BlogFaqItem,
  BlogPostRecord,
  GlobalSeoSettings,
  RedirectRecord,
} from '@/lib/seoTypes';
import { TiptapEditor } from './TiptapEditor';

function clientSlugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

interface BlogDraft {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  coverImage: string;
  coverAlt: string;
  status: 'draft' | 'scheduled' | 'published';
  publishedAt: string;
  author: string;
  category: string;
  tagsText: string;
  seoTitle: string;
  seoDescription: string;
  canonicalOverride: string;
  noindex: boolean;
  nofollow: boolean;
  ogImage: string;
  faqs: BlogFaqItem[];
  relatedProductHandles: string[];
}

function emptyDraft(): BlogDraft {
  return {
    title: '',
    slug: '',
    excerpt: '',
    contentHtml: '<p>Write your article here...</p>',
    coverImage: '',
    coverAlt: '',
    status: 'draft',
    publishedAt: '',
    author: 'Editorial Team',
    category: 'Guides',
    tagsText: '',
    seoTitle: '',
    seoDescription: '',
    canonicalOverride: '',
    noindex: false,
    nofollow: false,
    ogImage: '',
    faqs: [],
    relatedProductHandles: [],
  };
}

function toDraft(post: BlogPostRecord): BlogDraft {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentHtml: post.contentHtml,
    coverImage: post.coverImage,
    coverAlt: post.coverAlt,
    status: post.status,
    publishedAt: post.publishedAt ? post.publishedAt.slice(0, 16) : '',
    author: post.author,
    category: post.category,
    tagsText: post.tags.join(', '),
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    canonicalOverride: post.canonicalOverride,
    noindex: post.noindex,
    nofollow: post.nofollow,
    ogImage: post.ogImage,
    faqs: post.faqs,
    relatedProductHandles: post.relatedProductHandles,
  };
}

export function BlogManagerPanel({
  storeSlug,
  posts,
  products,
  globalSeo,
  onPostsChange,
  onRedirectCreated,
}: {
  storeSlug: string;
  posts: BlogPostRecord[];
  products: CatalogProduct[];
  globalSeo: GlobalSeoSettings;
  onPostsChange: (next: BlogPostRecord[]) => void;
  onRedirectCreated: (redir: RedirectRecord) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'scheduled' | 'draft'>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<BlogDraft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autosaveState, setAutosaveState] = useState<string>('');
  const [error, setError] = useState('');
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.slug.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [posts, statusFilter, search]);

  const slugDuplicate = useMemo(() => {
    if (!editing) return false;
    const candidate = clientSlugify(editing.slug || editing.title);
    if (!candidate) return false;
    return posts.some((p) => p.slug === candidate && p.id !== editing.id);
  }, [editing, posts]);

  const seoChecklist = useMemo(() => {
    if (!editing) return [];
    const effectiveTitle = (editing.seoTitle || editing.title).trim();
    const effectiveDesc = (editing.seoDescription || editing.excerpt).trim();
    const hasInternalLink =
      /href=["'](\/|https?:\/\/[^"']+)["']/i.test(editing.contentHtml);
    return [
      {
        label: 'Meta description set (<= 160 chars)',
        ok: effectiveDesc.length >= 40 && effectiveDesc.length <= 160,
      },
      {
        label: 'SEO / Article title under 60 chars',
        ok: effectiveTitle.length > 0 && effectiveTitle.length <= 60,
      },
      {
        label: 'Cover image has alt text',
        ok: !editing.coverImage || editing.coverAlt.trim().length > 0,
      },
      {
        label: 'Article excerpt provided',
        ok: editing.excerpt.trim().length > 0,
      },
      {
        label: 'Includes at least one internal/external link',
        ok: hasInternalLink,
      },
    ];
  }, [editing]);

  async function saveDraft(draft: BlogDraft, isAuto = false) {
    if (!draft.title.trim()) return;
    if (slugDuplicate) {
      setError('Slug is already used by another post.');
      return;
    }
    setSaving(true);
    if (!isAuto) setError('');
    try {
      const payload = {
        id: draft.id,
        storeSlug,
        slug: clientSlugify(draft.slug || draft.title),
        title: draft.title.trim(),
        excerpt: draft.excerpt,
        contentHtml: draft.contentHtml,
        coverImage: draft.coverImage,
        coverAlt: draft.coverAlt,
        status: draft.status,
        publishedAt: draft.publishedAt ? new Date(draft.publishedAt).toISOString() : '',
        author: draft.author,
        category: draft.category,
        tags: draft.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        seoTitle: draft.seoTitle,
        seoDescription: draft.seoDescription,
        canonicalOverride: draft.canonicalOverride,
        noindex: draft.noindex,
        nofollow: draft.nofollow,
        ogImage: draft.ogImage,
        faqs: draft.faqs,
        relatedProductHandles: draft.relatedProductHandles,
      };
      const res = await fetch('/api/blog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        post?: BlogPostRecord;
        createdRedirect?: RedirectRecord | null;
        error?: string;
      };
      if (!res.ok || !data.post) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const nextList = [data.post, ...posts.filter((p) => p.id !== data.post!.id)];
      onPostsChange(nextList);
      if (data.createdRedirect) {
        onRedirectCreated(data.createdRedirect);
      }
      dirtyRef.current = false;
      setEditing((curr) => (curr ? { ...curr, id: data.post!.id, slug: data.post!.slug } : null));
      setAutosaveState(isAuto ? 'Autosaved just now' : 'Saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save post');
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!editing || !editing.id || !dirtyRef.current || slugDuplicate) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      void saveDraft(editing, true);
    }, 2500);
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, slugDuplicate]);

  function updateDraft(patch: Partial<BlogDraft>) {
    dirtyRef.current = true;
    setAutosaveState('');
    setEditing((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  async function handleCoverUpload(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('storeSlug', storeSlug);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      updateDraft({ coverImage: data.url });
    } else {
      setError(data.error || 'Cover upload failed');
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(
      `/api/blog?storeSlug=${encodeURIComponent(storeSlug)}&id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      onPostsChange(posts.filter((p) => p.id !== id));
      if (editing?.id === id) setEditing(null);
    }
  }

  const inputCls =
    'w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none';

  if (editing) {
    const previewTitle =
      (editing.seoTitle || editing.title || 'Article Title') +
      (globalSeo.siteName ? ` | ${globalSeo.siteName}` : '');
    const previewDesc = (
      editing.seoDescription ||
      editing.excerpt ||
      globalSeo.defaultDescription
    ).slice(0, 155);
    const previewSlug = clientSlugify(editing.slug || editing.title) || 'post-slug';

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              dirtyRef.current = false;
              setEditing(null);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Blog Posts
          </button>
          <div className="flex items-center gap-2">
            {autosaveState && (
              <span className="text-[11px] text-neutral-500">{autosaveState}</span>
            )}
            {editing.status === 'published' && editing.slug && (
              <a
                href={`/store/${encodeURIComponent(storeSlug)}/blog/${encodeURIComponent(editing.slug)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-neutral-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Live
              </a>
            )}
            <button
              type="button"
              onClick={() => void saveDraft(editing, false)}
              disabled={saving || !editing.title.trim() || slugDuplicate}
              className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : editing.status === 'published' ? 'Save & Publish' : 'Save Post'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Main Content Column */}
          <div className="space-y-4 lg:col-span-2">
            <div className="space-y-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Post Title
                </label>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    updateDraft({
                      title: nextTitle,
                      ...(!slugTouched && !editing.id ? { slug: clientSlugify(nextTitle) } : {}),
                    });
                  }}
                  placeholder="How to Choose Everyday Merino Knitwear"
                  className={inputCls}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-medium text-neutral-400">URL Slug</label>
                  {slugDuplicate ? (
                    <span className="text-[10px] font-semibold text-red-400">
                      Slug already exists
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-400">Unique slug</span>
                  )}
                </div>
                <input
                  type="text"
                  value={editing.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    updateDraft({ slug: e.target.value });
                  }}
                  placeholder="how-to-choose-merino-knitwear"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Excerpt
                </label>
                <textarea
                  rows={2}
                  value={editing.excerpt}
                  onChange={(e) => updateDraft({ excerpt: e.target.value })}
                  placeholder="Short summary for blog cards and RSS feed..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                  Article Content (Rich Text)
                </label>
                <TiptapEditor
                  value={editing.contentHtml}
                  storeSlug={storeSlug}
                  onChange={(html) => updateDraft({ contentHtml: html })}
                />
              </div>
            </div>

            {/* FAQs for FAQPage JSON-LD */}
            <div className="space-y-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Article FAQs (FAQPage JSON-LD)</div>
                  <div className="text-[11px] text-neutral-500">
                    Emits FAQPage structured data automatically when populated.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      faqs: [...editing.faqs, { question: '', answer: '' }],
                    })
                  }
                  className="flex items-center gap-1 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:border-neutral-700"
                >
                  <Plus className="h-3 w-3" />
                  Add FAQ
                </button>
              </div>
              {editing.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-neutral-800 bg-[#141414] p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) =>
                        updateDraft({
                          faqs: editing.faqs.map((item, i) =>
                            i === idx ? { ...item, question: e.target.value } : item
                          ),
                        })
                      }
                      placeholder="Question..."
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          faqs: editing.faqs.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded-md p-1.5 text-neutral-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) =>
                      updateDraft({
                        faqs: editing.faqs.map((item, i) =>
                          i === idx ? { ...item, answer: e.target.value } : item
                        ),
                      })
                    }
                    placeholder="Answer..."
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Right Sidebar: Publishing, Metadata, Google Preview, Checklist */}
          <div className="space-y-4">
            {/* Publishing */}
            <div className="space-y-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div className="text-xs font-semibold text-white">Publishing &amp; Taxonomy</div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Status
                </label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    updateDraft({
                      status: e.target.value as BlogDraft['status'],
                    })
                  }
                  className={inputCls}
                >
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                </select>
              </div>
              {editing.status === 'scheduled' && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Publish Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={editing.publishedAt}
                    onChange={(e) => updateDraft({ publishedAt: e.target.value })}
                    className={inputCls}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Author
                  </label>
                  <input
                    type="text"
                    value={editing.author}
                    onChange={(e) => updateDraft({ author: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Category
                  </label>
                  <input
                    type="text"
                    value={editing.category}
                    onChange={(e) => updateDraft({ category: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={editing.tagsText}
                  onChange={(e) => updateDraft({ tagsText: e.target.value })}
                  placeholder="knitwear, style, care"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Cover Image
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editing.coverImage}
                    onChange={(e) => updateDraft({ coverImage: e.target.value })}
                    placeholder="https://..."
                    className={inputCls}
                  />
                  <label className="flex cursor-pointer items-center rounded-lg border border-neutral-800 bg-[#141414] px-2.5 text-neutral-300 hover:border-neutral-700 hover:text-white">
                    <Upload className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleCoverUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                  Cover Alt Text
                </label>
                <input
                  type="text"
                  value={editing.coverAlt}
                  onChange={(e) => updateDraft({ coverAlt: e.target.value })}
                  placeholder="Describe the cover image"
                  className={inputCls}
                />
              </div>
              {products.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                    Related Store Products
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {products.map((prod) => {
                      const active = editing.relatedProductHandles.includes(prod.id);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() =>
                            updateDraft({
                              relatedProductHandles: active
                                ? editing.relatedProductHandles.filter((id) => id !== prod.id)
                                : [...editing.relatedProductHandles, prod.id],
                            })
                          }
                          className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                            active
                              ? 'border-white bg-white text-black'
                              : 'border-neutral-800 bg-[#141414] text-neutral-400 hover:text-white'
                          }`}
                        >
                          {prod.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Google Snippet Preview */}
            <div className="space-y-2 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div className="text-xs font-semibold text-white">Google Snippet Preview</div>
              <div className="rounded-xl bg-white p-3 text-left">
                <div className="truncate text-[11px] text-emerald-700">
                  /store/{storeSlug}/blog/{previewSlug}
                </div>
                <div className="mt-0.5 truncate text-sm font-medium text-blue-700">
                  {previewTitle}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                  {previewDesc}
                </div>
              </div>
            </div>

            {/* SEO Checklist */}
            <div className="space-y-2 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div className="text-xs font-semibold text-white">SEO Checklist</div>
              <div className="space-y-1.5">
                {seoChecklist.map((item) => (
                  <div key={item.label} className="flex items-center gap-2 text-[11px]">
                    {item.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    <span className={item.ok ? 'text-neutral-300' : 'text-amber-200'}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Post SEO Overrides */}
            <div className="space-y-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4">
              <div className="text-xs font-semibold text-white">Post SEO Overrides</div>
              <input
                type="text"
                value={editing.seoTitle}
                onChange={(e) => updateDraft({ seoTitle: e.target.value })}
                placeholder="SEO Title override"
                className={inputCls}
              />
              <textarea
                rows={2}
                value={editing.seoDescription}
                onChange={(e) => updateDraft({ seoDescription: e.target.value })}
                placeholder="SEO Meta Description (~155 chars)"
                className={inputCls}
              />
              <input
                type="text"
                value={editing.canonicalOverride}
                onChange={(e) => updateDraft({ canonicalOverride: e.target.value })}
                placeholder="Canonical URL override"
                className={inputCls}
              />
              <label className="flex items-center gap-2 text-[11px] text-neutral-300">
                <input
                  type="checkbox"
                  checked={editing.noindex}
                  onChange={(e) => updateDraft({ noindex: e.target.checked })}
                  className="h-3.5 w-3.5 accent-white"
                />
                noindex (exclude from sitemap &amp; search)
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Store Blog</h3>
          <p className="text-xs text-neutral-500">
            Create, schedule, and publish SEO-ready articles with Tiptap, FAQs, and Shopify/catalog product cards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSlugTouched(false);
            setError('');
            setEditing(emptyDraft());
          }}
          className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
        >
          <Plus className="h-3.5 w-3.5" />
          New Post
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['all', 'published', 'scheduled', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-white text-black'
                  : 'border border-neutral-800 bg-[#141414] text-neutral-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search posts..."
          className="w-56 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-800 bg-[#0F0F0F] p-8 text-center text-xs text-neutral-500">
          No blog posts match this filter yet. Click &ldquo;New Post&rdquo; to write your first article.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((post) => (
            <div
              key={post.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] px-4 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-white">{post.title}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                      post.status === 'published'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : post.status === 'scheduled'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {post.status}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-neutral-500">
                  /blog/{post.slug} · {post.category} · {post.readingTimeMinutes} min read
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSlugTouched(true);
                    setError('');
                    setEditing(toDraft(post));
                  }}
                  className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-[11px] font-medium text-neutral-200 hover:border-neutral-700 hover:text-white"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(post.id)}
                  className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                  title="Delete post"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
