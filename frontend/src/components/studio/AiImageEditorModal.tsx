'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Database,
  Link2,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';

interface AiModelStatus {
  id: string;
  name: string;
  description: string;
  downloaded: boolean;
  sizeBytes: number;
}

interface AiHealth {
  online: boolean;
  rembgAvailable?: boolean;
  modelsDir?: string;
  models?: AiModelStatus[];
  error?: string;
}

interface AiEditOptions {
  removeBg: boolean;
  model: string;
  bgColor: string;
  paddingPct: number;
  addShadow: boolean;
  shadowOpacity: number;
  aspectRatio: 'original' | '1:1' | '4:5' | '16:9';
  brightness: number;
  contrast: number;
  sharpness: number;
  saturation: number;
  autoEnhance: boolean;
  outputFormat: 'webp' | 'png' | 'jpeg';
}

const DEFAULT_OPTIONS: AiEditOptions = {
  removeBg: false,
  model: 'u2netp',
  bgColor: 'transparent',
  paddingPct: 0,
  addShadow: false,
  shadowOpacity: 28,
  aspectRatio: 'original',
  brightness: 1,
  contrast: 1,
  sharpness: 1,
  saturation: 1,
  autoEnhance: false,
  outputFormat: 'webp',
};

const BG_SWATCHES = [
  { label: 'Transparent', value: 'transparent' },
  { label: 'White', value: '#FFFFFF' },
  { label: 'Studio Gray', value: '#F3F4F6' },
  { label: 'Warm Cream', value: '#FAF7F2' },
  { label: 'Charcoal', value: '#111827' },
];

const PRESETS: Array<{ label: string; patch: Partial<AiEditOptions> }> = [
  {
    label: 'Studio White',
    patch: {
      removeBg: true,
      bgColor: '#FFFFFF',
      paddingPct: 10,
      addShadow: true,
      shadowOpacity: 28,
      aspectRatio: '1:1',
      autoEnhance: true,
      outputFormat: 'webp',
    },
  },
  {
    label: 'Transparent PNG',
    patch: {
      removeBg: true,
      bgColor: 'transparent',
      paddingPct: 6,
      addShadow: false,
      aspectRatio: 'original',
      outputFormat: 'png',
    },
  },
  {
    label: 'Crisp Enhance',
    patch: {
      removeBg: false,
      autoEnhance: true,
      contrast: 1.08,
      sharpness: 1.2,
      saturation: 1.06,
      outputFormat: 'webp',
    },
  },
];

export function AiImageEditorModal({
  open,
  storeSlug,
  value,
  alt,
  height,
  objectFit,
  objectPosition,
  borderRadius,
  isBound,
  activeBindingLabel,
  uploading,
  onClose,
  onReplaceFile,
  onUpdateProp,
}: {
  open: boolean;
  storeSlug: string;
  value: string;
  alt: string;
  height: number;
  objectFit: 'cover' | 'contain';
  objectPosition: 'center' | 'top' | 'bottom' | 'left' | 'right';
  borderRadius: number;
  isBound: boolean;
  activeBindingLabel?: string;
  uploading: boolean;
  onClose: () => void;
  onReplaceFile: () => void;
  onUpdateProp: (propKey: string, nextValue: unknown) => void;
}) {
  const [tab, setTab] = useState<'ai' | 'layout'>(isBound ? 'layout' : 'ai');
  const [health, setHealth] = useState<AiHealth | null>(null);
  const [options, setOptions] = useState<AiEditOptions>(DEFAULT_OPTIONS);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<{ ms: number; model: string } | null>(null);
  const [error, setError] = useState('');
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [customUrlDraft, setCustomUrlDraft] = useState(value);

  useEffect(() => {
    if (!open) return;
    setPreviewUrl(null);
    setShowOriginal(false);
    setError('');
    setStats(null);
    setCustomUrlDraft(value);
    setTab(isBound ? 'layout' : 'ai');

    let cancelled = false;
    fetch('/api/ai/image', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: AiHealth) => {
        if (!cancelled) setHealth(data);
      })
      .catch(() => {
        if (!cancelled) {
          setHealth({
            online: false,
            error: 'AI server offline. Run: pnpm run ai',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, isBound, value]);

  if (!open) return null;

  async function runAi(previewOnly: boolean) {
    if (isBound || !value) return;
    setError('');
    if (previewOnly) setProcessing(true);
    else setSaving(true);

    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug,
          imageUrl: value,
          previewOnly,
          options,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        previewUrl?: string;
        processingMs?: number;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'AI editing failed');
      }
      setStats({
        ms: data.processingMs ?? 0,
        model: data.model ?? 'none',
      });
      if (previewOnly && data.previewUrl) {
        setPreviewUrl(data.previewUrl);
        setShowOriginal(false);
      } else if (!previewOnly && data.url) {
        onUpdateProp('src', data.url);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI editing failed');
    } finally {
      setProcessing(false);
      setSaving(false);
    }
  }

  const displaySrc = showOriginal ? value : previewUrl || value;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-neutral-800 bg-[#0A0A0A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800/90 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Image Editor</h3>
              <p className="text-[11px] text-neutral-500">
                AI background removal, framing, shadow &amp; adjustments
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                health?.online
                  ? 'border-emerald-900/70 bg-emerald-950/40 text-emerald-300'
                  : 'border-amber-900/70 bg-amber-950/40 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health?.online ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {health?.online ? 'AI Ready' : 'AI Offline'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-neutral-500 transition hover:bg-[#141414] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-neutral-800/80 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === 'ai'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:bg-[#141414] hover:text-white'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            AI Studio
          </button>
          <button
            type="button"
            onClick={() => setTab('layout')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === 'layout'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:bg-[#141414] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Layout &amp; Alt
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Left Preview Stage */}
          <div className="flex flex-col justify-between border-b border-neutral-800/80 bg-[#070707] p-5 md:col-span-6 md:border-b-0 md:border-r">
            <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-neutral-800 bg-[repeating-conic-gradient(#171717_0%_25%,#0f0f0f_0%_50%)] bg-[length:20px_20px] p-4 min-h-[260px]">
              {isBound ? (
                <div className="flex flex-col items-center gap-2 text-center text-neutral-400">
                  <Database className="h-6 w-6 text-sky-400" />
                  <span className="text-xs font-medium text-neutral-200">
                    {activeBindingLabel || 'Dynamic product image'}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    Switch source to an uploaded image to run AI edits.
                  </span>
                </div>
              ) : displaySrc ? (
                <img
                  src={displaySrc}
                  alt={alt || 'Preview'}
                  className="max-h-[340px] w-auto max-w-full rounded-lg"
                  style={{
                    objectFit,
                    objectPosition,
                  }}
                />
              ) : (
                <span className="text-xs text-neutral-500">No image selected</span>
              )}

              {(processing || saving) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-xs text-white backdrop-blur-xs">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>
                    {saving ? 'Processing & saving to store...' : 'Running AI edit...'}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
              <div className="flex items-center gap-2">
                {previewUrl && (
                  <div className="inline-flex rounded-lg border border-neutral-800 bg-[#141414] p-0.5">
                    <button
                      type="button"
                      onClick={() => setShowOriginal(true)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                        showOriginal ? 'bg-white text-black' : 'text-neutral-400'
                      }`}
                    >
                      Before
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOriginal(false)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                        !showOriginal ? 'bg-white text-black' : 'text-neutral-400'
                      }`}
                    >
                      After
                    </button>
                  </div>
                )}
                {stats && (
                  <span>
                    {stats.ms}ms{stats.model !== 'none' ? ` · ${stats.model}` : ''}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onReplaceFile}
                disabled={uploading}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-[11px] font-medium text-neutral-300 transition hover:text-white disabled:opacity-50"
              >
                <Upload className="h-3 w-3" />
                Replace File
              </button>
            </div>
          </div>

          {/* Right Controls */}
          <div className="space-y-4 overflow-y-auto p-5 md:col-span-6">
            {tab === 'ai' ? (
              <>
                {!health?.online && (
                  <div className="rounded-xl border border-amber-900/60 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200">
                    Start the local AI server to enable edits:{' '}
                    <code className="rounded bg-black/50 px-1.5 py-0.5 font-mono">
                      pnpm run ai
                    </code>
                  </div>
                )}

                {/* One-click Presets */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-neutral-400">
                      Quick Presets
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOptions(DEFAULT_OPTIONS);
                        setPreviewUrl(null);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] text-neutral-500 hover:text-white"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Reset
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setOptions((prev) => ({ ...prev, ...preset.patch }))
                        }
                        className="rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-[11px] font-medium text-neutral-200 transition hover:border-neutral-600 hover:text-white"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Background Removal */}
                <div className="space-y-2.5 rounded-xl border border-neutral-800/80 bg-[#111111] p-3">
                  <label className="flex cursor-pointer items-center justify-between">
                    <span className="text-xs font-medium text-white">
                      Remove Background (AI)
                    </span>
                    <input
                      type="checkbox"
                      checked={options.removeBg}
                      onChange={(e) =>
                        setOptions((p) => ({ ...p, removeBg: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>

                  {options.removeBg && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-neutral-400">Model</span>
                      <select
                        value={options.model}
                        onChange={(e) =>
                          setOptions((p) => ({ ...p, model: e.target.value }))
                        }
                        className="w-full rounded-lg border border-neutral-800 bg-[#1A1A1A] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      >
                        <option value="u2netp">U2Net-P (Fast · ~4.7 MB)</option>
                        <option value="silueta">Silueta (Lite · ~43 MB)</option>
                        <option value="u2net">U2Net (Balanced · ~176 MB)</option>
                      </select>
                    </label>
                  )}

                  {/* Background Fill */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] text-neutral-400">
                      Canvas Background
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {BG_SWATCHES.map((swatch) => {
                        const active =
                          options.bgColor.toLowerCase() ===
                          swatch.value.toLowerCase();
                        return (
                          <button
                            key={swatch.value}
                            type="button"
                            title={swatch.label}
                            onClick={() =>
                              setOptions((p) => ({ ...p, bgColor: swatch.value }))
                            }
                            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                              active
                                ? 'border-white ring-1 ring-white/50'
                                : 'border-neutral-700'
                            }`}
                            style={{
                              background:
                                swatch.value === 'transparent'
                                  ? 'repeating-conic-gradient(#333 0% 25%,#111 0% 50%) 0 0 / 10px 10px'
                                  : swatch.value,
                            }}
                          >
                            {active && (
                              <Check
                                className={`h-3.5 w-3.5 ${
                                  swatch.value === '#111827' ||
                                  swatch.value === 'transparent'
                                    ? 'text-white'
                                    : 'text-black'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                      <input
                        type="color"
                        value={
                          options.bgColor.startsWith('#')
                            ? options.bgColor
                            : '#FFFFFF'
                        }
                        onChange={(e) =>
                          setOptions((p) => ({ ...p, bgColor: e.target.value }))
                        }
                        className="h-7 w-7 cursor-pointer rounded-lg border border-neutral-700 bg-[#1A1A1A] p-0.5"
                      />
                    </div>
                  </div>
                </div>

                {/* Framing & Shadow */}
                <div className="space-y-3 rounded-xl border border-neutral-800/80 bg-[#111111] p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-neutral-400">
                        Aspect Ratio
                      </span>
                      <select
                        value={options.aspectRatio}
                        onChange={(e) =>
                          setOptions((p) => ({
                            ...p,
                            aspectRatio: e.target.value as AiEditOptions['aspectRatio'],
                          }))
                        }
                        className="w-full rounded-lg border border-neutral-800 bg-[#1A1A1A] px-2 py-1.5 text-xs text-white focus:outline-none"
                      >
                        <option value="original">Original</option>
                        <option value="1:1">1:1 Square</option>
                        <option value="4:5">4:5 Portrait</option>
                        <option value="16:9">16:9 Wide</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-neutral-400">Format</span>
                      <select
                        value={options.outputFormat}
                        onChange={(e) =>
                          setOptions((p) => ({
                            ...p,
                            outputFormat: e.target.value as AiEditOptions['outputFormat'],
                          }))
                        }
                        className="w-full rounded-lg border border-neutral-800 bg-[#1A1A1A] px-2 py-1.5 text-xs text-white focus:outline-none"
                      >
                        <option value="webp">WebP (Optimized)</option>
                        <option value="png">PNG (Lossless)</option>
                        <option value="jpeg">JPEG</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[10px] text-neutral-400">
                      <span>Padding</span>
                      <span>{options.paddingPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={options.paddingPct}
                      onChange={(e) =>
                        setOptions((p) => ({
                          ...p,
                          paddingPct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-white"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between">
                    <span className="text-xs text-neutral-200">
                      Studio Drop Shadow
                    </span>
                    <input
                      type="checkbox"
                      checked={options.addShadow}
                      onChange={(e) =>
                        setOptions((p) => ({ ...p, addShadow: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>
                </div>

                {/* Enhancements */}
                <div className="space-y-2.5 rounded-xl border border-neutral-800/80 bg-[#111111] p-3">
                  <label className="flex cursor-pointer items-center justify-between">
                    <span className="text-xs font-medium text-white">
                      Auto-Enhance Contrast
                    </span>
                    <input
                      type="checkbox"
                      checked={options.autoEnhance}
                      onChange={(e) =>
                        setOptions((p) => ({
                          ...p,
                          autoEnhance: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded accent-white"
                    />
                  </label>

                  {(
                    [
                      ['brightness', 'Brightness', 0.6, 1.4],
                      ['contrast', 'Contrast', 0.6, 1.5],
                      ['sharpness', 'Sharpness', 0.5, 2.0],
                      ['saturation', 'Saturation', 0.0, 1.8],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <label key={key} className="block space-y-1">
                      <div className="flex justify-between text-[10px] text-neutral-400">
                        <span>{label}</span>
                        <span>{Math.round(options[key] * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={0.02}
                        value={options[key]}
                        onChange={(e) =>
                          setOptions((p) => ({
                            ...p,
                            [key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-white"
                      />
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-neutral-400">
                    Alt Text
                  </span>
                  <input
                    type="text"
                    value={alt}
                    onChange={(e) => onUpdateProp('alt', e.target.value)}
                    placeholder="Describe this image"
                    className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400">
                      Fit
                    </span>
                    <select
                      value={objectFit}
                      onChange={(e) => onUpdateProp('objectFit', e.target.value)}
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="cover">Cover (fill)</option>
                      <option value="contain">Contain (fit)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400">
                      Focal Position
                    </span>
                    <select
                      value={objectPosition}
                      onChange={(e) =>
                        onUpdateProp('objectPosition', e.target.value)
                      }
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="center">Center</option>
                      <option value="top">Top</option>
                      <option value="bottom">Bottom</option>
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400">
                      Height (px)
                    </span>
                    <input
                      type="number"
                      min={60}
                      max={800}
                      value={height}
                      onChange={(e) =>
                        onUpdateProp('height', Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400">
                      Radius (px)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={64}
                      value={borderRadius}
                      onChange={(e) =>
                        onUpdateProp('borderRadius', Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </label>
                </div>

                <div className="border-t border-neutral-800/80 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUrlDraft(value);
                      setShowCustomUrl((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 transition hover:text-white"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {showCustomUrl ? 'Hide custom link' : 'Paste custom link instead'}
                  </button>
                  {showCustomUrl && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={customUrlDraft}
                        onChange={(e) => setCustomUrlDraft(e.target.value)}
                        placeholder="https://... or {{product.image}}"
                        className="flex-1 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProp('src', customUrlDraft.trim());
                          setShowCustomUrl(false);
                        }}
                        className="rounded-lg border border-neutral-700 bg-[#1C1C1C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#262626]"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-900/60 bg-red-950/40 px-3 py-2 text-[11px] text-red-300">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-neutral-800/90 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-neutral-800 bg-[#141414] px-3.5 py-2 text-xs font-medium text-neutral-300 transition hover:text-white"
          >
            Close
          </button>

          {tab === 'ai' && !isBound ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void runAi(true)}
                disabled={processing || saving || !health?.online}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-[#1C1C1C] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#262626] disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                Preview Edit
              </button>
              <button
                type="button"
                onClick={() => void runAi(false)}
                disabled={processing || saving || !health?.online}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Apply &amp; Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
