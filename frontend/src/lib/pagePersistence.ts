import fs from 'node:fs/promises';
import path from 'node:path';
import type { BuilderNode, PageDocument } from '@/builder/ast';
import { DEFAULT_STOREFRONT_PAGE } from '@/builder/templates';

const ARRI_API_URL =
  process.env.NEXT_PUBLIC_ARRI_API_URL ||
  process.env.NEXT_PUBLIC_PLATFORM_API_URL ||
  'http://localhost:3001';
const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.data', 'pages');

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

function localFilePath(storeSlug: string, pageSlug: string): string {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, '_');
  const safePage = pageSlug.replace(/[^a-z0-9_-]/gi, '_');
  return path.join(LOCAL_DATA_DIR, safeStore, `${safePage}.json`);
}

function localHistoryFilePath(storeSlug: string, pageSlug: string): string {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, '_');
  const safePage = pageSlug.replace(/[^a-z0-9_-]/gi, '_');
  return path.join(LOCAL_DATA_DIR, safeStore, `${safePage}.history.json`);
}

async function readLocalSnapshots(storeSlug: string, pageSlug: string): Promise<PersistedSnapshot[]> {
  try {
    const raw = await fs.readFile(localHistoryFilePath(storeSlug, pageSlug), 'utf8');
    const parsed = JSON.parse(raw) as PersistedSnapshot[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SNAPSHOTS) : [];
  } catch {
    return [];
  }
}

async function writeLocalSnapshot(input: {
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: 'save' | 'ai';
  summary: string;
  treeJson: string;
}): Promise<PersistedSnapshot> {
  const filePath = localHistoryFilePath(input.storeSlug, input.pageSlug);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const existing = await readLocalSnapshots(input.storeSlug, input.pageSlug);
  const filtered =
    input.source === 'save' && input.sessionId
      ? existing.filter((s) => !(s.source === 'save' && s.sessionId === input.sessionId))
      : existing;

  const snapshot: PersistedSnapshot = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    storeSlug: input.storeSlug,
    pageSlug: input.pageSlug,
    sessionId: input.sessionId || 'default',
    source: input.source,
    summary: input.summary,
    treeJson: input.treeJson,
    createdAt: new Date().toISOString(),
  };

  const next = [snapshot, ...filtered].slice(0, MAX_SNAPSHOTS);
  await fs.writeFile(filePath, JSON.stringify(next, null, 2), 'utf8');
  return snapshot;
}

async function readLocalPage(storeSlug: string, pageSlug: string): Promise<PersistedPageRecord | null> {
  try {
    const raw = await fs.readFile(localFilePath(storeSlug, pageSlug), 'utf8');
    return JSON.parse(raw) as PersistedPageRecord;
  } catch {
    return null;
  }
}

async function writeLocalPage(record: PersistedPageRecord): Promise<void> {
  const filePath = localFilePath(record.storeSlug, record.pageSlug);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(record, null, 2), 'utf8');
}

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

export async function loadPersistedPage(storeSlug: string, pageSlug = 'home'): Promise<PageDocument> {
  // 1. Try Arri backend first
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeSlug, pageSlug }),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<PersistedPageRecord> & { found?: boolean };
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
    }
  } catch {
    // platform-api offline; fall through to local server persistence
  }

  // 2. Fallback to local server-side JSON store
  const local = await readLocalPage(storeSlug, pageSlug);
  if (local?.treeJson) {
    return recordToPageDocument(local);
  }

  // 3. Default starter template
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
}): Promise<{ record: PersistedPageRecord; backend: 'arri-backend' | 'local-server' }> {
  const record: PersistedPageRecord = {
    id: `page_${input.storeSlug}_${input.pageSlug}`,
    storeSlug: input.storeSlug,
    pageSlug: input.pageSlug,
    title: input.title,
    treeJson: input.treeJson,
    updatedAt: new Date().toISOString(),
  };

  // Always persist locally on the Next.js server so saves are durable even if Arri backend is offline
  await writeLocalPage(record);
  await writeLocalSnapshot({
    storeSlug: input.storeSlug,
    pageSlug: input.pageSlug,
    sessionId: input.sessionId || 'default',
    source: 'save',
    summary: input.summary || 'Session save',
    treeJson: input.treeJson,
  });

  // Sync to Arri backend when available
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (res.ok) {
      const remote = (await res.json()) as PersistedPageRecord;
      return { record: remote, backend: 'arri-backend' };
    }
  } catch {
    // Arri backend offline; local server persistence succeeded
  }

  return { record, backend: 'local-server' };
}

export async function listPersistedSnapshots(
  storeSlug: string,
  pageSlug: string
): Promise<PersistedSnapshot[]> {
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeSlug, pageSlug }),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { snapshots?: PersistedSnapshot[] };
      if (Array.isArray(data.snapshots) && data.snapshots.length > 0) {
        return data.snapshots.slice(0, MAX_SNAPSHOTS);
      }
    }
  } catch {
    // fallback to local
  }
  return readLocalSnapshots(storeSlug, pageSlug);
}

export async function recordPersistedSnapshot(input: {
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: 'save' | 'ai';
  summary: string;
  treeJson: string;
}): Promise<PersistedSnapshot> {
  const localSnap = await writeLocalSnapshot(input);
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/snapshot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (res.ok) {
      return (await res.json()) as PersistedSnapshot;
    }
  } catch {
    // fallback to local
  }
  return localSnap;
}

export async function restorePersistedSnapshot(
  storeSlug: string,
  pageSlug: string,
  snapshotId: string
): Promise<{ restored: boolean; treeJson: string; summary: string }> {
  // Check Arri backend first
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeSlug, pageSlug, snapshotId }),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        restored?: boolean;
        treeJson?: string;
        summary?: string;
      };
      if (data.restored && data.treeJson) {
        const current = await readLocalPage(storeSlug, pageSlug);
        await writeLocalPage({
          id: `page_${storeSlug}_${pageSlug}`,
          storeSlug,
          pageSlug,
          title: current?.title || 'Storefront',
          treeJson: data.treeJson,
          updatedAt: new Date().toISOString(),
        });
        return {
          restored: true,
          treeJson: data.treeJson,
          summary: data.summary || 'Restored snapshot',
        };
      }
    }
  } catch {
    // fallback to local
  }

  const localSnaps = await readLocalSnapshots(storeSlug, pageSlug);
  const target = localSnaps.find((s) => s.id === snapshotId);
  if (!target) {
    return { restored: false, treeJson: '', summary: '' };
  }
  const current = await readLocalPage(storeSlug, pageSlug);
  await writeLocalPage({
    id: `page_${storeSlug}_${pageSlug}`,
    storeSlug,
    pageSlug,
    title: current?.title || 'Storefront',
    treeJson: target.treeJson,
    updatedAt: new Date().toISOString(),
  });
  return {
    restored: true,
    treeJson: target.treeJson,
    summary: target.summary,
  };
}

export async function listPersistedPages(storeSlug: string): Promise<PersistedPageRecord[]> {
  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeSlug }),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { pages?: PersistedPageRecord[] };
      if (Array.isArray(data.pages) && data.pages.length > 0) {
        return data.pages;
      }
    }
  } catch {
    // fallback to local
  }

  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, '_');
  const dir = path.join(LOCAL_DATA_DIR, safeStore);
  try {
    const files = await fs.readdir(dir);
    const pages: PersistedPageRecord[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const raw = await fs.readFile(path.join(dir, file), 'utf8');
      pages.push(JSON.parse(raw) as PersistedPageRecord);
    }
    return pages;
  } catch {
    return [];
  }
}

export async function deletePersistedPage(storeSlug: string, pageSlug: string): Promise<boolean> {
  let deleted = false;
  try {
    await fs.unlink(localFilePath(storeSlug, pageSlug));
    deleted = true;
  } catch {
    // ignore if not on local disk
  }

  try {
    const res = await fetch(`${ARRI_API_URL}/rpc/pages/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeSlug, pageSlug }),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { deleted?: boolean };
      deleted = deleted || Boolean(data.deleted);
    }
  } catch {
    // ignore
  }

  return deleted;
}
