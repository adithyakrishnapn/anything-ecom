'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  LogOut,
  Plus,
  Store,
  X,
} from 'lucide-react';
import type { AuthUser } from '@/lib/auth';

export interface DashboardStore {
  id: string;
  storeSlug: string;
  storeName: string;
  customDomain: string;
  status: string;
  createdAt: string;
}

export function DashboardClient({
  user,
  initialStores,
}: {
  user: AuthUser;
  initialStores: DashboardStore[];
}) {
  const router = useRouter();
  const [stores, setStores] = useState<DashboardStore[]>(initialStores);
  const [showCreate, setShowCreate] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeSlug, setStoreSlug] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  function deriveSlug(name: string) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  async function handleCreateStore(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName,
          storeSlug: storeSlug || deriveSlug(storeName),
          customDomain: customDomain.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        store?: DashboardStore;
        error?: string;
      };
      if (!res.ok || !data.store) {
        setError(data.error || 'Failed to create store.');
        return;
      }

      const nextStore = data.store;
      setStores((prev) => [
        nextStore,
        ...prev.filter((s) => s.storeSlug !== nextStore.storeSlug),
      ]);
      setStoreName('');
      setStoreSlug('');
      setCustomDomain('');
      setShowCreate(false);
      router.push(
        `/dashboard/stores/${encodeURIComponent(nextStore.storeSlug)}/setup?name=${encodeURIComponent(nextStore.storeName || nextStore.storeSlug)}`
      );
    } catch {
      setError('Network error while creating store.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* Top Bar */}
      <header className="border-b border-neutral-800/80 bg-[#0A0A0A]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-lg tracking-tight text-white">
              <span className="font-bold">anything</span>
              <span className="font-light text-neutral-300">ecom</span>
            </Link>
            <span className="text-neutral-700">|</span>
            <span className="text-xs font-medium text-neutral-400">
              Stores
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium text-white">{user.name}</div>
              <div className="text-[10px] text-neutral-500">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Your Stores
            </h1>
            <p className="mt-1 text-xs text-neutral-400">
              Create, design, and manage your online storefronts.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError('');
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
          >
            <Plus className="h-4 w-4" />
            New Store
          </button>
        </div>

        {/* Store Grid */}
        {stores.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-neutral-800 bg-[#0A0A0A] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-neutral-800 bg-[#141414] text-neutral-300">
              <Store className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-white">
              No stores yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-neutral-400">
              Create your first store and start customizing it in the visual studio.
            </p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
            >
              <Plus className="h-4 w-4" />
              Create First Store
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stores.map((store) => (
              <div
                key={store.storeSlug}
                className="flex flex-col justify-between rounded-2xl border border-neutral-800/90 bg-[#0A0A0A] p-5 transition hover:border-neutral-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-white">
                        {store.storeName || store.storeSlug}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                        /store/{store.storeSlug}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-900/60 bg-emerald-950/40 px-2 py-0.5 text-[10px] font-medium capitalize text-emerald-300">
                      {store.status}
                    </span>
                  </div>

                  {store.customDomain && (
                    <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-neutral-800/80 bg-[#111111] px-3 py-2 text-[11px] text-neutral-300">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                      <span className="truncate">{store.customDomain}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <Link
                    href={`/studio?store=${encodeURIComponent(store.storeSlug)}&page=home`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Open Studio
                  </Link>
                  <Link
                    href={`/store/${encodeURIComponent(store.storeSlug)}`}
                    target="_blank"
                    title="View live storefront"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-neutral-400 transition hover:border-neutral-700 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create Store Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-[#0A0A0A] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Create New Store
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-neutral-500 transition hover:bg-[#141414] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-neutral-400">
              Give your storefront a name and URL slug to get started.
            </p>

            <form onSubmit={handleCreateStore} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    if (!storeSlug) {
                      setStoreSlug(deriveSlug(e.target.value));
                    }
                  }}
                  placeholder="Acme Apparel"
                  className="w-full rounded-xl border border-neutral-800 bg-[#141414] px-3 py-2 text-sm text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Store Slug
                </label>
                <input
                  type="text"
                  required
                  value={storeSlug}
                  onChange={(e) => setStoreSlug(deriveSlug(e.target.value))}
                  placeholder="acme-apparel"
                  className="w-full rounded-xl border border-neutral-800 bg-[#141414] px-3 py-2 font-mono text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Custom Domain{' '}
                  <span className="font-normal text-neutral-500">
                    (optional)
                  </span>
                </label>
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="shop.acme.com"
                  className="w-full rounded-xl border border-neutral-800 bg-[#141414] px-3 py-2 text-sm text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-neutral-800 bg-[#141414] px-3.5 py-2 text-xs font-medium text-neutral-300 transition hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-60"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating store...
                    </>
                  ) : (
                    <>
                      <Store className="h-3.5 w-3.5" />
                      Create Store
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
