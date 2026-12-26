import Link from 'next/link';
import { ArrowRight, ExternalLink, Layers, LayoutTemplate, Sparkles } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* Top Navigation */}
      <header className="border-b border-neutral-800/80 bg-[#0A0A0A]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="text-lg tracking-tight text-white">
              <span className="font-bold">anything</span>
              <span className="font-light text-neutral-300">ecom</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/templates"
              className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white"
            >
              Templates
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="w-full max-w-3xl">
          <div className="rounded-2xl border border-neutral-800/90 bg-[#0A0A0A] p-10 text-center shadow-[0_20px_60px_rgba(0,0,0,0.8)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-[#141414] px-3 py-1 text-xs font-medium text-neutral-300">
              <Sparkles className="h-3.5 w-3.5 text-white" />
              Multi-Tenant Commerce + Visual Builder
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              <span className="font-bold">anything</span>
              <span className="font-light text-neutral-400">ecom</span>
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-neutral-400">
              Build and publish isolated merchant storefronts using a composable JSON AST visual
              editor, AI page editing, Arri RPC API, and your multi-tenant BaaS backend.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-neutral-200"
              >
                Open Visual Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/templates"
                className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-[#141414] px-5 py-2.5 text-sm font-semibold text-neutral-200 transition hover:border-neutral-700 hover:bg-[#1C1C1C]"
              >
                <LayoutTemplate className="h-4 w-4 text-neutral-400" />
                Browse Templates
              </Link>
              <Link
                href="/store/demo-store"
                className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-black px-5 py-2.5 text-sm font-semibold text-neutral-300 transition hover:border-neutral-700 hover:text-white"
              >
                <ExternalLink className="h-4 w-4 text-neutral-400" />
                View Demo Storefront
              </Link>
            </div>

            {/* Feature Strip */}
            <div className="mt-10 grid grid-cols-1 gap-3 border-t border-neutral-800/80 pt-8 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-neutral-800/80 bg-[#111111] p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#1A1A1A] text-white">
                  <Layers className="h-4 w-4" />
                </div>
                <div className="mt-3 text-xs font-semibold text-white">Visual AST Canvas</div>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                  Composable blocks, responsive viewports, and live spacing inspector.
                </p>
              </div>
              <div className="rounded-xl border border-neutral-800/80 bg-[#111111] p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#1A1A1A] text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="mt-3 text-xs font-semibold text-white">AI Page Editing</div>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                  Describe layout or style changes in plain English with instant snapshot rollback.
                </p>
              </div>
              <div className="rounded-xl border border-neutral-800/80 bg-[#111111] p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#1A1A1A] text-white">
                  <LayoutTemplate className="h-4 w-4" />
                </div>
                <div className="mt-3 text-xs font-semibold text-white">Storefront Templates</div>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                  Start from curated Fashion, Electronics, Beauty, and Food &amp; Beverage themes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
