'use client';

import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { RedirectRecord } from '@/lib/seoTypes';

export function RedirectsPanel({
  storeSlug,
  redirects,
  onUpdated,
}: {
  storeSlug: string;
  redirects: RedirectRecord[];
  onUpdated: (next: RedirectRecord[]) => void;
}) {
  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleAdd() {
    if (!fromPath.trim() || !toPath.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/redirects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug,
          fromPath: fromPath.trim(),
          toPath: toPath.trim(),
          statusCode,
        }),
      });
      const data = (await res.json()) as { redirect?: RedirectRecord; error?: string };
      if (!res.ok || !data.redirect) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      onUpdated([data.redirect, ...redirects.filter((r) => r.id !== data.redirect!.id)]);
      setFromPath('');
      setToPath('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save redirect');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(
      `/api/redirects?storeSlug=${encodeURIComponent(storeSlug)}&id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      onUpdated(redirects.filter((r) => r.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-white">URL Redirects Manager</h3>
        <p className="text-xs text-neutral-500">
          Create 301/302 redirects with automatic loop detection. Slug changes on published blog posts auto-create 301s here.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4 sm:grid-cols-12">
        <input
          type="text"
          value={fromPath}
          onChange={(e) => setFromPath(e.target.value)}
          placeholder="From path (e.g. /old-post)"
          className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none sm:col-span-4"
        />
        <input
          type="text"
          value={toPath}
          onChange={(e) => setToPath(e.target.value)}
          placeholder="To path or URL (e.g. /blog/new-post)"
          className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none sm:col-span-4"
        />
        <select
          value={statusCode}
          onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}
          className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none sm:col-span-2"
        >
          <option value={301}>301 Permanent</option>
          <option value={302}>302 Temporary</option>
        </select>
        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={saving || !fromPath.trim() || !toPath.trim()}
          className="flex items-center justify-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-40 sm:col-span-2"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <div className="space-y-2">
        {redirects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-800 bg-[#0F0F0F] p-6 text-center text-xs text-neutral-500">
            No redirects configured yet.
          </div>
        ) : (
          redirects.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-[#0F0F0F] px-4 py-3 text-xs"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="rounded bg-neutral-800 px-2 py-0.5 text-[10px] font-bold text-neutral-200">
                  {r.statusCode}
                </span>
                <span className="font-mono text-white">{r.fromPath}</span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
                <span className="font-mono text-emerald-300">{r.toPath}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(r.id)}
                className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                title="Delete redirect"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
