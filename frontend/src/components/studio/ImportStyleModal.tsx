'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, FileJson, Palette, Upload, X } from 'lucide-react';
import {
  parseImportedTemplateJson,
  type ParsedTemplateImport,
  type TemplateStyleConfig,
} from '@/builder/templateStyle';

export function ImportStyleModal({
  open,
  initialStyle,
  onClose,
  onImport,
}: {
  open: boolean;
  initialStyle: TemplateStyleConfig;
  onClose: () => void;
  onImport: (result: ParsedTemplateImport) => Promise<void> | void;
}) {
  const [tab, setTab] = useState<'import' | 'create'>('import');
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(initialStyle, null, 2)
  );
  const [styleForm, setStyleForm] = useState<TemplateStyleConfig>(initialStyle);
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStyleForm(initialStyle);
      setRawJson(JSON.stringify(initialStyle, null, 2));
      setError('');
    }
    wasOpenRef.current = open;
  }, [open, initialStyle]);

  if (!open) return null;

  function updateStyleField<K extends keyof TemplateStyleConfig>(
    key: K,
    val: TemplateStyleConfig[K]
  ) {
    setStyleForm((prev) => {
      const next = { ...prev, [key]: val };
      setRawJson(JSON.stringify(next, null, 2));
      return next;
    });
    setError('');
  }

  async function handleFileSelect(file: File) {
    try {
      const text = await file.text();
      setRawJson(text);
      const parsed = parseImportedTemplateJson(text);
      if (parsed.kind === 'style') {
        setStyleForm((prev) => ({ ...prev, ...parsed.style }));
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON file');
    }
  }

  async function handleApplyRawJson() {
    setSubmitting(true);
    setError('');
    try {
      const parsed = parseImportedTemplateJson(rawJson);
      await onImport(parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON or failed to save');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyCustomStyle() {
    setSubmitting(true);
    setError('');
    try {
      await onImport({ kind: 'style', style: styleForm });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save custom style');
    } finally {
      setSubmitting(false);
    }
  }

  function handleDownloadStyleJson() {
    const json = JSON.stringify(styleForm, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(styleForm.name || 'custom-style')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.style.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const colorFields: Array<[keyof TemplateStyleConfig, string]> = [
    ['pageBg', 'Page Background'],
    ['announcementBg', 'Announcement Bar'],
    ['headerBg', 'Header Background'],
    ['headerText', 'Header Text'],
    ['heroBg', 'Hero Background'],
    ['heroHeadingColor', 'Hero Heading'],
    ['primaryBtnBg', 'Primary Button / Accent'],
    ['primaryBtnText', 'Primary Button Text'],
    ['cardBg', 'Product Card Surface'],
    ['cardBtnBg', 'Card Button Fill'],
    ['footerBg', 'Footer Background'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-800 bg-[#0A0A0A] text-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileJson className="h-4 w-4 text-white" />
            <h2 className="text-sm font-semibold">Import Template or Custom Style JSON</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-[#141414] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center justify-between border-b border-neutral-800/80 px-5 py-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'import'
                  ? 'bg-white text-black'
                  : 'border border-neutral-800 bg-[#141414] text-neutral-300 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'create'
                  ? 'bg-white text-black'
                  : 'border border-neutral-800 bg-[#141414] text-neutral-300 hover:text-white'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              Create Custom Style
            </button>
          </div>
          <button
            type="button"
            onClick={handleDownloadStyleJson}
            className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-[11px] font-medium text-neutral-300 hover:border-neutral-700 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export Style JSON
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-red-300">
              {error}
            </div>
          )}

          {tab === 'import' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-700 bg-[#111111] p-3.5">
                <div>
                  <div className="font-semibold text-white">Upload a .json file</div>
                  <div className="text-[11px] text-neutral-400">
                    Supports full Page AST JSON (from Export JSON) or Custom Style JSON palettes.
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200">
                  <Upload className="h-3.5 w-3.5" />
                  Choose .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileSelect(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                  Or Paste Template / Style JSON
                </label>
                <textarea
                  rows={12}
                  value={rawJson}
                  onChange={(e) => {
                    setRawJson(e.target.value);
                    setError('');
                  }}
                  className="w-full rounded-xl border border-neutral-800 bg-[#141414] p-3 font-mono text-[11px] leading-relaxed text-neutral-100 focus:border-white/40 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Style Name
                  </label>
                  <input
                    type="text"
                    value={String(styleForm.name || '')}
                    onChange={(e) => updateStyleField('name', e.target.value)}
                    className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Font Family (optional)
                  </label>
                  <input
                    type="text"
                    value={String(styleForm.fontFamily || '')}
                    onChange={(e) => updateStyleField('fontFamily', e.target.value)}
                    placeholder="e.g. Georgia, serif"
                    className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Card Border Radius
                  </label>
                  <input
                    type="text"
                    value={String(styleForm.cardRadius || '12px')}
                    onChange={(e) => updateStyleField('cardRadius', e.target.value)}
                    className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-400">
                    Button Radius (px)
                  </label>
                  <input
                    type="number"
                    value={Number(styleForm.buttonRadius ?? 8)}
                    onChange={(e) =>
                      updateStyleField('buttonRadius', Number(e.target.value) || 0)
                    }
                    className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {colorFields.map(([key, label]) => {
                  const val = String(styleForm[key] || '#000000');
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded-xl border border-neutral-800 bg-[#141414] px-3 py-2"
                    >
                      <span className="text-[11px] font-medium text-neutral-300">{label}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={/^#[0-9a-f]{6}$/i.test(val) ? val : '#000000'}
                          onChange={(e) => updateStyleField(key, e.target.value)}
                          className="h-6 w-6 cursor-pointer rounded border border-neutral-700 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateStyleField(key, e.target.value)}
                          className="w-20 rounded border border-neutral-800 bg-[#0A0A0A] px-2 py-1 font-mono text-[11px] text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-neutral-800 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-neutral-800 bg-[#141414] px-3.5 py-1.5 text-xs font-medium text-neutral-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void (tab === 'import' ? handleApplyRawJson() : handleApplyCustomStyle())}
            className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {submitting
              ? 'Applying & Saving...'
              : tab === 'import'
                ? 'Import & Apply'
                : 'Apply Custom Style'}
          </button>
        </div>
      </div>
    </div>
  );
}
