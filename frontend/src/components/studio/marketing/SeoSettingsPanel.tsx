'use client';

import React, { useState } from 'react';
import { Check, Save, Upload } from 'lucide-react';
import type { GlobalSeoSettings } from '@/lib/seoTypes';

export function SeoSettingsPanel({
  storeSlug,
  settings,
  onSaved,
}: {
  storeSlug: string;
  settings: GlobalSeoSettings;
  onSaved: (next: GlobalSeoSettings) => void;
}) {
  const [form, setForm] = useState<GlobalSeoSettings>(settings);
  const [sameAsText, setSameAsText] = useState<string>(settings.sameAs.join('\n'));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function uploadAsset(file: File, target: 'defaultOgImage' | 'organizationLogo') {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('storeSlug', storeSlug);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      setForm((prev) => ({ ...prev, [target]: data.url! }));
    } else {
      setStatus({ type: 'err', text: data.error || 'Image upload failed' });
    }
  }

  async function handleSave() {
    setSaving(true);
    setStatus(null);
    try {
      const sameAs = sameAsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'global',
          ...form,
          storeSlug,
          sameAs,
        }),
      });
      const data = (await res.json()) as { global?: GlobalSeoSettings; error?: string };
      if (!res.ok || !data.global) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      onSaved(data.global);
      setStatus({ type: 'ok', text: 'Global SEO settings saved & cache revalidated.' });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings',
      });
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    'w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Global SEO Settings</h3>
          <p className="text-xs text-neutral-500">
            Storewide metadata defaults, schema organization info, AI crawlers, and GA4 tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save SEO Settings'}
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

      {/* Search & Social Defaults */}
      <div className="space-y-4 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-5">
        <h4 className="text-xs font-semibold text-neutral-200">Search &amp; Social Defaults</h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Site Name
            </label>
            <input
              type="text"
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Title Template (use %s for page title)
            </label>
            <input
              type="text"
              value={form.titleTemplate}
              onChange={(e) => setForm({ ...form, titleTemplate: e.target.value })}
              placeholder="%s | Brand Name"
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
            Default Meta Description ({form.defaultDescription.length}/155 chars)
          </label>
          <textarea
            rows={2}
            value={form.defaultDescription}
            onChange={(e) => setForm({ ...form, defaultDescription: e.target.value })}
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Default OG Image URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.defaultOgImage}
                onChange={(e) => setForm({ ...form, defaultOgImage: e.target.value })}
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
                    if (f) void uploadAsset(f, 'defaultOgImage');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Twitter / X Handle
            </label>
            <input
              type="text"
              value={form.twitterHandle}
              onChange={(e) => setForm({ ...form, twitterHandle: e.target.value })}
              placeholder="@yourbrand"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Organization Schema & Custom Domain */}
      <div className="space-y-4 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-5">
        <h4 className="text-xs font-semibold text-neutral-200">
          Organization JSON-LD &amp; Store Domain
        </h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Organization Name
            </label>
            <input
              type="text"
              value={form.organizationName}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Organization Logo URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.organizationLogo}
                onChange={(e) => setForm({ ...form, organizationLogo: e.target.value })}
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
                    if (f) void uploadAsset(f, 'organizationLogo');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Support Email
            </label>
            <input
              type="email"
              value={form.organizationEmail}
              onChange={(e) => setForm({ ...form, organizationEmail: e.target.value })}
              placeholder="support@brand.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Support Phone
            </label>
            <input
              type="text"
              value={form.organizationPhone}
              onChange={(e) => setForm({ ...form, organizationPhone: e.target.value })}
              placeholder="+1-555-0100"
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Social Profile URLs (sameAs, one per line)
            </label>
            <textarea
              rows={3}
              value={sameAsText}
              onChange={(e) => setSameAsText(e.target.value)}
              placeholder="https://instagram.com/brand&#10;https://x.com/brand"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Custom Domain (optional host routing &amp; canonical)
            </label>
            <input
              type="text"
              value={form.customDomain}
              onChange={(e) => setForm({ ...form, customDomain: e.target.value })}
              placeholder="shop.yourbrand.com"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Verification, GA4, llms.txt & AI Crawlers */}
      <div className="space-y-4 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-5">
        <h4 className="text-xs font-semibold text-neutral-200">
          Verification, GA4, llms.txt &amp; AI Crawlers
        </h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              Google Search Console Verification Code
            </label>
            <input
              type="text"
              value={form.googleSiteVerification}
              onChange={(e) => setForm({ ...form, googleSiteVerification: e.target.value })}
              placeholder="google-site-verification token"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
              GA4 Measurement ID
            </label>
            <input
              type="text"
              value={form.ga4MeasurementId}
              onChange={(e) => setForm({ ...form, ga4MeasurementId: e.target.value })}
              placeholder="G-XXXXXXXXXX"
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
            llms.txt Intro Paragraph (auto-falls back to Default Description)
          </label>
          <textarea
            rows={2}
            value={form.llmsIntroText}
            onChange={(e) => setForm({ ...form, llmsIntroText: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <div className="mb-2 text-[11px] font-medium text-neutral-400">
            AI Crawler Access in /robots.txt
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ['gptBot', 'GPTBot'],
                ['claudeBot', 'ClaudeBot'],
                ['perplexityBot', 'PerplexityBot'],
                ['googleExtended', 'Google-Extended'],
                ['ccBot', 'CCBot'],
              ] as const
            ).map(([key, label]) => {
              const allowed = form.aiCrawlers[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      aiCrawlers: { ...form.aiCrawlers, [key]: !allowed },
                    })
                  }
                  className={`rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                    allowed
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-red-500/30 bg-red-500/10 text-red-300'
                  }`}
                >
                  <div>{label}</div>
                  <div className="text-[10px] font-normal opacity-80">
                    {allowed ? 'Allowed' : 'Disallowed'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
