import {
  ensureStoreContext,
  listStoresFromBackendService,
  restDelete,
  restInsert,
  restSelect,
  restUpsert,
} from "./backendService.js";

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

interface PageRow {
  id: string;
  page_slug: string;
  title: string;
  tree_json: unknown;
  updated_at: string;
}

interface SnapshotRow {
  id: string;
  page_slug: string;
  session_id: string;
  source: string;
  summary: string;
  tree_json: unknown;
  created_at: string;
}

const MAX_SNAPSHOTS = 20;

function mapPageRow(storeSlug: string, row: PageRow): StoredPage {
  return {
    id: row.id,
    storeSlug,
    pageSlug: row.page_slug,
    title: row.title,
    treeJson:
      typeof row.tree_json === "string"
        ? row.tree_json
        : JSON.stringify(row.tree_json),
    updatedAt: row.updated_at,
  };
}

function mapSnapshotRow(storeSlug: string, row: SnapshotRow): PageSnapshot {
  return {
    id: row.id,
    storeSlug,
    pageSlug: row.page_slug,
    sessionId: row.session_id,
    source: row.source,
    summary: row.summary,
    treeJson:
      typeof row.tree_json === "string"
        ? row.tree_json
        : JSON.stringify(row.tree_json),
    createdAt: row.created_at,
  };
}

export async function getStoredPage(
  storeSlug: string,
  pageSlug: string
): Promise<StoredPage | null> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<PageRow>(
    ctx,
    "pages",
    `page_slug=eq.${encodeURIComponent(pageSlug)}&limit=1`
  );
  return rows[0] ? mapPageRow(ctx.storeSlug, rows[0]) : null;
}

export async function saveStoredPage(
  input: Omit<StoredPage, "id" | "updatedAt">
): Promise<StoredPage> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const parsedTree = JSON.parse(input.treeJson);
  const now = new Date().toISOString();
  const rows = await restUpsert<PageRow>(
    ctx,
    "pages",
    {
      id: `page_${ctx.storeSlug}_${input.pageSlug}`,
      page_slug: input.pageSlug,
      title: input.title,
      tree_json: JSON.stringify(parsedTree),
      updated_at: now,
    },
    "page_slug"
  );
  return mapPageRow(ctx.storeSlug, rows[0]);
}

export async function listStoredPages(storeSlug: string): Promise<StoredPage[]> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<PageRow>(
    ctx,
    "pages",
    "order=updated_at.desc"
  );
  return rows.map((row) => mapPageRow(ctx.storeSlug, row));
}

export async function deleteStoredPage(
  storeSlug: string,
  pageSlug: string
): Promise<boolean> {
  const ctx = await ensureStoreContext(storeSlug);
  const deleted = await restDelete<PageRow>(
    ctx,
    "pages",
    `page_slug=eq.${encodeURIComponent(pageSlug)}`
  );
  return deleted.length > 0;
}

export async function listStoredStores(): Promise<string[]> {
  const stores = await listStoresFromBackendService();
  return stores.map((s) => s.storeSlug);
}

export async function listPageSnapshots(
  storeSlug: string,
  pageSlug: string
): Promise<PageSnapshot[]> {
  const ctx = await ensureStoreContext(storeSlug);
  const rows = await restSelect<SnapshotRow>(
    ctx,
    "page_snapshots",
    `page_slug=eq.${encodeURIComponent(pageSlug)}&order=created_at.desc&limit=${MAX_SNAPSHOTS}`
  );
  return rows.map((row) => mapSnapshotRow(ctx.storeSlug, row));
}

export async function recordPageSnapshot(input: {
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: "save" | "ai";
  summary: string;
  treeJson: string;
}): Promise<PageSnapshot> {
  const ctx = await ensureStoreContext(input.storeSlug);
  const sessionId = input.sessionId || "default";

  if (input.source === "save" && sessionId) {
    await restDelete<SnapshotRow>(
      ctx,
      "page_snapshots",
      `page_slug=eq.${encodeURIComponent(input.pageSlug)}&source=eq.save&session_id=eq.${encodeURIComponent(sessionId)}`
    );
  }

  const parsedTree = JSON.parse(input.treeJson);
  const rows = await restInsert<SnapshotRow>(ctx, "page_snapshots", {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    page_slug: input.pageSlug,
    session_id: sessionId,
    source: input.source,
    summary: input.summary,
    tree_json: JSON.stringify(parsedTree),
    created_at: new Date().toISOString(),
  });

  // Trim older snapshots beyond MAX_SNAPSHOTS
  const all = await restSelect<SnapshotRow>(
    ctx,
    "page_snapshots",
    `page_slug=eq.${encodeURIComponent(input.pageSlug)}&order=created_at.desc&offset=${MAX_SNAPSHOTS}`
  );
  for (const old of all) {
    await restDelete(ctx, "page_snapshots", `id=eq.${encodeURIComponent(old.id)}`);
  }

  return mapSnapshotRow(ctx.storeSlug, rows[0]);
}

export async function restorePageSnapshot(
  storeSlug: string,
  pageSlug: string,
  snapshotId: string
): Promise<{
  restored: boolean;
  page: StoredPage | null;
  snapshot: PageSnapshot | null;
}> {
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
