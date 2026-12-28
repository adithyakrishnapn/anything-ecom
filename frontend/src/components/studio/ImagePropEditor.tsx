'use client';

import React, { useRef, useState } from 'react';
import {
  Database,
  ImageIcon,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { AiImageEditorModal } from './AiImageEditorModal';

export interface ImageDataSourceOption {
  label: string;
  value: string;
}

export function ImagePropEditor({
  storeSlug,
  value,
  alt,
  height,
  objectFit,
  objectPosition,
  borderRadius,
  dataSourceOptions,
  onUpdateProp,
}: {
  storeSlug: string;
  value: string;
  alt: string;
  height: number;
  objectFit: 'cover' | 'contain';
  objectPosition: 'center' | 'top' | 'bottom' | 'left' | 'right';
  borderRadius: number;
  dataSourceOptions: ImageDataSourceOption[];
  onUpdateProp: (propKey: string, nextValue: unknown) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const isBound = typeof value === 'string' && value.trim().startsWith('{{');
  const activeBinding = dataSourceOptions.find((opt) => opt.value === value.trim());
  const hasDataSources = dataSourceOptions.length > 0 || isBound;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('storeSlug', storeSlug);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Upload failed');
      }
      onUpdateProp('src', data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  }

  function handleSourceChange(nextVal: string) {
    setError('');
    if (nextVal === '__static__') {
      if (isBound) {
        onUpdateProp('src', '/template-assets/fashion-hero.jpg');
      }
      return;
    }
    onUpdateProp('src', nextVal);
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-neutral-400">Image</span>
        {isBound && (
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-900/70 bg-sky-950/50 px-2 py-0.5 text-[10px] font-medium text-sky-300">
            <Database className="h-2.5 w-2.5" />
            {activeBinding?.label || 'Dynamic'}
          </span>
        )}
      </div>

      {/* Data source selector (shown inside product loops or when already bound) */}
      {hasDataSources && (
        <label className="block space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-medium text-neutral-500">
            <Database className="h-3 w-3" />
            Source
          </span>
          <select
            value={isBound ? value.trim() : '__static__'}
            onChange={(e) => handleSourceChange(e.target.value)}
            className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
          >
            <option value="__static__">Uploaded image</option>
            {dataSourceOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            {isBound && !activeBinding && (
              <option value={value.trim()}>{value.trim()}</option>
            )}
          </select>
        </label>
      )}

      {/* Visual Thumbnail */}
      <div className="relative overflow-hidden rounded-xl border border-neutral-800 bg-[#141414]">
        {isBound ? (
          <div className="flex h-28 flex-col items-center justify-center gap-1.5 px-3 text-center">
            <Database className="h-5 w-5 text-sky-400" />
            <span className="text-[11px] font-medium text-neutral-200">
              {activeBinding?.label || 'Dynamic image'}
            </span>
            <code className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-neutral-400">
              {value.trim()}
            </code>
          </div>
        ) : value ? (
          <img
            src={value}
            alt={alt || 'Selected image'}
            className="h-28 w-full"
            style={{
              objectFit,
              objectPosition,
            }}
          />
        ) : (
          <div className="flex h-28 flex-col items-center justify-center gap-1 text-neutral-500">
            <ImageIcon className="h-5 w-5" />
            <span className="text-[11px]">No image selected</span>
          </div>
        )}

        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/75 text-xs text-white backdrop-blur-xs">
            <Loader2 className="h-4 w-4 animate-spin" />
            Uploading...
          </div>
        )}
      </div>

      {/* Primary Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Change Image
        </button>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 transition hover:border-neutral-700 hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Edit Image
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 px-2.5 py-1.5 text-[10px] text-red-300">
          {error}
        </div>
      )}

      <AiImageEditorModal
        open={editOpen}
        storeSlug={storeSlug}
        value={value}
        alt={alt}
        height={height}
        objectFit={objectFit}
        objectPosition={objectPosition}
        borderRadius={borderRadius}
        isBound={isBound}
        activeBindingLabel={activeBinding?.label}
        uploading={uploading}
        onClose={() => setEditOpen(false)}
        onReplaceFile={() => fileInputRef.current?.click()}
        onUpdateProp={onUpdateProp}
      />
    </div>
  );
}
