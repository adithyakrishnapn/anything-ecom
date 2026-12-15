import fs from "node:fs/promises";
import path from "node:path";

export interface StoredPage {
  id: string;
  storeSlug: string;
  pageSlug: string;
  title: string;
  treeJson: string;
  updatedAt: string;
}

export interface PageSnapshot {
  id: string;
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: string;
  summary: string;
  treeJson: string;
  createdAt: string;
}

const MAX_SNAPSHOTS = 20;
const DATA_DIR = path.resolve(process.cwd(), "data", "pages");

function pageFilePath(storeSlug: string, pageSlug: string): string {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, "_");
  const safePage = pageSlug.replace(/[^a-z0-9_-]/gi, "_");
  return path.join(DATA_DIR, safeStore, `${safePage}.json`);
}

function historyFilePath(storeSlug: string, pageSlug: string): string {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, "_");
  const safePage = pageSlug.replace(/[^a-z0-9_-]/gi, "_");
  return path.join(DATA_DIR, safeStore, `${safePage}.history.json`);
}

export async function getStoredPage(
  storeSlug: string,
  pageSlug: string
): Promise<StoredPage | null> {
  try {
    const raw = await fs.readFile(pageFilePath(storeSlug, pageSlug), "utf8");
    return JSON.parse(raw) as StoredPage;
  } catch {
    return null;
  }
}

export async function saveStoredPage(
  input: Omit<StoredPage, "id" | "updatedAt">
): Promise<StoredPage> {
  const filePath = pageFilePath(input.storeSlug, input.pageSlug);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const record: StoredPage = {
    id: `page_${input.storeSlug}_${input.pageSlug}`,
    storeSlug: input.storeSlug,
    pageSlug: input.pageSlug,
    title: input.title,
    treeJson: input.treeJson,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(filePath, JSON.stringify(record, null, 2), "utf8");
  return record;
}

export async function listStoredPages(storeSlug: string): Promise<StoredPage[]> {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, "_");
  const dir = path.join(DATA_DIR, safeStore);
  try {
    const files = await fs.readdir(dir);
    const pages: StoredPage[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const raw = await fs.readFile(path.join(dir, file), "utf8");
      pages.push(JSON.parse(raw) as StoredPage);
    }
    return pages;
  } catch {
    return [];
  }
}

export async function deleteStoredPage(
  storeSlug: string,
  pageSlug: string
): Promise<boolean> {
  try {
    await fs.unlink(pageFilePath(storeSlug, pageSlug));
    return true;
  } catch {
    return false;
  }
}

export async function listStoredStores(): Promise<string[]> {
  try {
    const entries = await fs.readdir(DATA_DIR, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

export async function listPageSnapshots(
  storeSlug: string,
  pageSlug: string
): Promise<PageSnapshot[]> {
  try {
    const raw = await fs.readFile(historyFilePath(storeSlug, pageSlug), "utf8");
    const parsed = JSON.parse(raw) as PageSnapshot[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SNAPSHOTS) : [];
  } catch {
    return [];
  }
}

export async function recordPageSnapshot(input: {
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: "save" | "ai";
  summary: string;
  treeJson: string;
}): Promise<PageSnapshot> {
  const filePath = historyFilePath(input.storeSlug, input.pageSlug);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const existing = await listPageSnapshots(input.storeSlug, input.pageSlug);

  // For manual/session saves, keep only the latest save per sessionId.
  const filtered =
    input.source === "save" && input.sessionId
      ? existing.filter(
          (s) => !(s.source === "save" && s.sessionId === input.sessionId)
        )
      : existing;

  const snapshot: PageSnapshot = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    storeSlug: input.storeSlug,
    pageSlug: input.pageSlug,
    sessionId: input.sessionId || "default",
    source: input.source,
    summary: input.summary,
    treeJson: input.treeJson,
    createdAt: new Date().toISOString(),
  };

  const next = [snapshot, ...filtered].slice(0, MAX_SNAPSHOTS);
  await fs.writeFile(filePath, JSON.stringify(next, null, 2), "utf8");
  return snapshot;
}

export async function restorePageSnapshot(
  storeSlug: string,
  pageSlug: string,
  snapshotId: string
): Promise<{ restored: boolean; page: StoredPage | null; snapshot: PageSnapshot | null }> {
  const snapshots = await listPageSnapshots(storeSlug, pageSlug);
  const target = snapshots.find((s) => s.id === snapshotId) ?? null;
  if (!target) {
    return { restored: false, page: null, snapshot: null };
  }
  const current = await getStoredPage(storeSlug, pageSlug);
  const page = await saveStoredPage({
    storeSlug,
    pageSlug,
    title: current?.title || "Storefront",
    treeJson: target.treeJson,
  });
  return { restored: true, page, snapshot: target };
}
