import type { BuilderNode, PageDocument } from '@/builder/ast';
import { DEFAULT_STOREFRONT_PAGE } from '@/builder/templates';
import { callArriRpc, requireArriRpc } from './arriRpc';

export interface PersistedPageRecord {
  id: string;
  storeSlug: string;
  pageSlug: string;
  title: string;
  treeJson: string;
  updatedAt: string;
}

export interface PersistedSnapshot {
  id: string;
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: 'save' | 'ai';
  summary: string;
  treeJson: string;
  createdAt: string;
}

const MAX_SNAPSHOTS = 20;

function recordToPageDocument(record: PersistedPageRecord): PageDocument {
  return {
    id: record.id,
    storeSlug: record.storeSlug,
    pageSlug: record.pageSlug,
    title: record.title,
    root: JSON.parse(record.treeJson) as BuilderNode,
    updatedAt: record.updatedAt,
  };
}

export async function loadPersistedPage(
  storeSlug: string,
  pageSlug = 'home'
): Promise<PageDocument> {
  const data = await callArriRpc<Partial<PersistedPageRecord> & { found?: boolean }>(
    'pages/get',
    { storeSlug, pageSlug }
  );

  if (data?.found && data.treeJson) {
    return recordToPageDocument({
      id: data.id ?? `page_${storeSlug}_${pageSlug}`,
      storeSlug: data.storeSlug ?? storeSlug,
      pageSlug: data.pageSlug ?? pageSlug,
      title: data.title ?? 'Storefront',
      treeJson: data.treeJson,
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    });
  }

  return {
    ...DEFAULT_STOREFRONT_PAGE,
    id: `page_${storeSlug}_${pageSlug}`,
    storeSlug,
    pageSlug,
  };
}

export async function savePersistedPage(input: {
  storeSlug: string;
  pageSlug: string;
  title: string;
  treeJson: string;
  sessionId?: string;
  summary?: string;
}): Promise<{ record: PersistedPageRecord; backend: 'arri-backend' }> {
  const record = await requireArriRpc<PersistedPageRecord>('pages/save', input);
  return { record, backend: 'arri-backend' };
}

export async function listPersistedSnapshots(
  storeSlug: string,
  pageSlug: string
): Promise<PersistedSnapshot[]> {
  const data = await callArriRpc<{ snapshots?: PersistedSnapshot[] }>(
    'pages/history',
    { storeSlug, pageSlug }
  );
  return Array.isArray(data?.snapshots)
    ? data.snapshots.slice(0, MAX_SNAPSHOTS)
    : [];
}

export async function recordPersistedSnapshot(input: {
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: 'save' | 'ai';
  summary: string;
  treeJson: string;
}): Promise<PersistedSnapshot> {
  return requireArriRpc<PersistedSnapshot>('pages/snapshot', input);
}

export async function restorePersistedSnapshot(
  storeSlug: string,
  pageSlug: string,
  snapshotId: string
): Promise<{ restored: boolean; treeJson: string; summary: string }> {
  const data = await requireArriRpc<{
    restored?: boolean;
    treeJson?: string;
    summary?: string;
  }>('pages/restore', { storeSlug, pageSlug, snapshotId });

  return {
    restored: Boolean(data.restored),
    treeJson: data.treeJson || '',
    summary: data.summary || 'Restored snapshot',
  };
}

export async function listPersistedPages(
  storeSlug: string
): Promise<PersistedPageRecord[]> {
  const data = await callArriRpc<{ pages?: PersistedPageRecord[] }>('pages/list', {
    storeSlug,
  });
  return Array.isArray(data?.pages) ? data.pages : [];
}

export async function deletePersistedPage(
  storeSlug: string,
  pageSlug: string
): Promise<boolean> {
  const data = await requireArriRpc<{ deleted?: boolean }>('pages/delete', {
    storeSlug,
    pageSlug,
  });
  return Boolean(data.deleted);
}
