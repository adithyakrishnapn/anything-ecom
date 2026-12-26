import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface StoreContext {
  id: string;
  storeSlug: string;
  customerId: string;
  projectId: string;
  storeRef: string;
  dbName?: string;
  customDomain: string;
  status: string;
  anonKey: string;
  serviceRoleKey: string;
}

function readLocalEnvFile(): Record<string, string> {
  const result: Record<string, string> = {};
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  for (const candidate of [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "backend", ".env"),
    path.resolve(moduleDir, "../.env"),
    path.resolve(moduleDir, "../../.env"),
  ]) {
    try {
      const raw = fs.readFileSync(candidate, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (key && !(key in result)) result[key] = val;
      }
      break;
    } catch {
      // try next path
    }
  }
  return result;
}

const fileEnv = readLocalEnvFile();

const CONTROL_URL = (
  process.env.BACKEND_SERVICE_URL ||
  fileEnv.BACKEND_SERVICE_URL ||
  "http://localhost:8080"
).replace(/\/$/, "");
const PUBLIC_STORAGE_URL = (
  process.env.BACKEND_SERVICE_PUBLIC_URL ||
  fileEnv.BACKEND_SERVICE_PUBLIC_URL ||
  CONTROL_URL
).replace(/\/$/, "");
const ADMIN_TOKEN =
process.env.ADMIN_API_TOKEN ||
  fileEnv.ADMIN_API_TOKEN ||
  "dev-admin-token-change-in-prod";

const storeCache = new Map<string, { ctx: StoreContext; expiresAt: number }>();

function adminHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${ADMIN_TOKEN}`,
  };
}

function tenantHeaders(
  ctx: StoreContext,
  prefer?: string,
  hasBody = true
): Record<string, string> {
  return {
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
    Authorization: `Bearer ${ctx.serviceRoleKey}`,
    apikey: ctx.serviceRoleKey,
    "X-Store-Ref": ctx.storeRef,
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

async function parseErrorDetail(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  return text ? `HTTP ${res.status}: ${text}` : `HTTP ${res.status}`;
}

export function invalidateStoreContext(storeSlug: string): void {
  storeCache.delete(storeSlug.trim().toLowerCase());
}

export async function provisionStoreInBackendService(input: {
  storeSlug: string;
  storeName?: string;
  customerId?: string;
  customerEmail?: string;
  customerName?: string;
  customDomain?: string;
}): Promise<StoreContext> {
  const res = await fetch(`${CONTROL_URL}/api/control/stores`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      `backend-service store provisioning failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as {
    store: {
      id: string;
      storeSlug: string;
      customerId: string;
      projectId: string;
      storeRef: string;
      dbName?: string;
      customDomain?: string;
      status: string;
    };
    keys: { anon: string; service_role: string };
  };
  const ctx: StoreContext = {
    id: data.store.id,
    storeSlug: data.store.storeSlug,
    customerId: data.store.customerId,
    projectId: data.store.projectId,
    storeRef: data.store.storeRef,
    dbName: data.store.dbName,
    customDomain: data.store.customDomain ?? "",
    status: data.store.status,
    anonKey: data.keys.anon,
    serviceRoleKey: data.keys.service_role,
  };
  storeCache.set(ctx.storeSlug.toLowerCase(), {
    ctx,
    expiresAt: Date.now() + 30_000,
  });
  return ctx;
}

export async function ensureStoreContext(
  rawStoreSlug: string
): Promise<StoreContext> {
  const storeSlug =
    rawStoreSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-") ||
    "demo-store";

  const cached = storeCache.get(storeSlug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ctx;
  }

  const getRes = await fetch(
    `${CONTROL_URL}/api/control/stores/${encodeURIComponent(storeSlug)}`,
    { headers: adminHeaders() }
  );

  if (getRes.ok) {
    const data = (await getRes.json()) as {
      store: {
        id: string;
        storeSlug: string;
        customerId: string;
        projectId: string;
        storeRef: string;
        customDomain?: string;
        status: string;
      };
      keys: { anon: string; service_role: string };
    };
    const ctx: StoreContext = {
      id: data.store.id,
      storeSlug: data.store.storeSlug,
      customerId: data.store.customerId,
      projectId: data.store.projectId,
      storeRef: data.store.storeRef,
      customDomain: data.store.customDomain ?? "",
      status: data.store.status,
      anonKey: data.keys.anon,
      serviceRoleKey: data.keys.service_role,
    };
    storeCache.set(storeSlug, { ctx, expiresAt: Date.now() + 30_000 });
    return ctx;
  }

  if (getRes.status === 404) {
    return provisionStoreInBackendService({ storeSlug, storeName: storeSlug });
  }

  throw new Error(
    `backend-service store lookup failed (${await parseErrorDetail(getRes)})`
  );
}

export async function listStoresFromBackendService(): Promise<
  Array<{
    storeSlug: string;
    customerId: string;
    storeRef: string;
    customDomain: string;
    status: string;
  }>
> {
  const res = await fetch(`${CONTROL_URL}/api/control/stores`, {
    headers: adminHeaders(),
  });
  if (!res.ok) {
    throw new Error(
      `backend-service list stores failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as {
    stores?: Array<{
      store_slug: string;
      customer_id: string;
      store_ref: string;
      custom_domain?: string | null;
      status: string;
    }>;
  };
  return (data.stores ?? []).map((s) => ({
    storeSlug: s.store_slug,
    customerId: s.customer_id,
    storeRef: s.store_ref,
    customDomain: s.custom_domain ?? "",
    status: s.status,
  }));
}

export async function resolveDomainInBackendService(
  domain: string
): Promise<{ storeSlug: string; storeRef: string } | null> {
  const clean = domain
    .split(":")[0]
    .trim()
    .toLowerCase()
    .replace(/^www\./, "");
  if (!clean || clean === "localhost" || clean === "127.0.0.1") {
    return null;
  }
  const res = await fetch(
    `${CONTROL_URL}/api/control/stores/by-domain/${encodeURIComponent(clean)}`,
    { headers: adminHeaders() }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(
      `backend-service domain lookup failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as {
    store_slug: string;
    store_ref: string;
  };
  return {
    storeSlug: data.store_slug,
    storeRef: data.store_ref,
  };
}

export async function updateStoreInBackendService(
  storeSlug: string,
  patch: { customDomain?: string; customerId?: string }
): Promise<void> {
  const res = await fetch(
    `${CONTROL_URL}/api/control/stores/${encodeURIComponent(storeSlug)}`,
    {
      method: "PATCH",
      headers: adminHeaders(),
      body: JSON.stringify(patch),
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(
      `backend-service store update failed (${await parseErrorDetail(res)})`
    );
  }
  invalidateStoreContext(storeSlug);
}

export async function createCustomerInBackendService(input: {
  name: string;
  email: string;
}): Promise<{ id: string; name: string; email: string; status: string }> {
  const res = await fetch(`${CONTROL_URL}/api/control/customers`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      `backend-service create customer failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as {
    id: string;
    name: string;
    email: string;
    status: string;
  };
}

export interface PlatformUser {
  id: string;
  customerId: string;
  name: string;
  email: string;
  status: string;
  createdAt?: string;
}

export async function signupUserInBackendService(input: {
  name: string;
  email: string;
  password: string;
}): Promise<PlatformUser> {
  const res = await fetch(`${CONTROL_URL}/api/control/auth/signup`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(
      body?.error || `Signup failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as { user: PlatformUser };
  return data.user;
}

export async function loginUserInBackendService(input: {
  email: string;
  password: string;
}): Promise<PlatformUser> {
  const res = await fetch(`${CONTROL_URL}/api/control/auth/login`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(
      body?.error || `Login failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as { user: PlatformUser };
  return data.user;
}

export async function listCustomerStoresFromBackendService(
  customerId: string
): Promise<
  Array<{
    id: string;
    storeSlug: string;
    storeName: string;
    customerId: string;
    projectId: string;
    storeRef: string;
    dbName: string;
    customDomain: string;
    status: string;
    createdAt: string;
  }>
> {
  const res = await fetch(
    `${CONTROL_URL}/api/control/customers/${encodeURIComponent(customerId)}/stores`,
    { headers: adminHeaders() }
  );
  if (!res.ok) {
    throw new Error(
      `backend-service list customer stores failed (${await parseErrorDetail(res)})`
    );
  }
  const data = (await res.json()) as {
    stores?: Array<{
      id: string;
      storeSlug: string;
      storeName: string;
      customerId: string;
      projectId: string;
      storeRef: string;
      dbName: string;
      customDomain: string;
      status: string;
      createdAt: string;
    }>;
  };
  return data.stores ?? [];
}

export async function restSelect<T>(
  ctx: StoreContext,
  table: string,
  query = ""
): Promise<T[]> {
  const qs = query ? `?${query}` : "";
  const res = await fetch(`${CONTROL_URL}/rest/v1/${table}${qs}`, {
    method: "GET",
    headers: tenantHeaders(ctx, undefined, false),
  });
  if (!res.ok) {
    throw new Error(
      `REST select ${table} failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as T[];
}

export async function restUpsert<T>(
  ctx: StoreContext,
  table: string,
  rows: Record<string, unknown> | Record<string, unknown>[],
  onConflict: string
): Promise<T[]> {
  const res = await fetch(
    `${CONTROL_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: "POST",
      headers: tenantHeaders(
        ctx,
        "return=representation,resolution=merge-duplicates"
      ),
      body: JSON.stringify(rows),
    }
  );
  if (!res.ok) {
    throw new Error(
      `REST upsert ${table} failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as T[];
}

export async function restInsert<T>(
  ctx: StoreContext,
  table: string,
  rows: Record<string, unknown> | Record<string, unknown>[]
): Promise<T[]> {
  const res = await fetch(`${CONTROL_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: tenantHeaders(ctx, "return=representation"),
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    throw new Error(
      `REST insert ${table} failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as T[];
}

export async function restPatch<T>(
  ctx: StoreContext,
  table: string,
  filterQuery: string,
  patch: Record<string, unknown>
): Promise<T[]> {
  const res = await fetch(`${CONTROL_URL}/rest/v1/${table}?${filterQuery}`, {
    method: "PATCH",
    headers: tenantHeaders(ctx, "return=representation"),
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw new Error(
      `REST patch ${table} failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as T[];
}

export async function restDelete<T>(
  ctx: StoreContext,
  table: string,
  filterQuery: string
): Promise<T[]> {
  const res = await fetch(`${CONTROL_URL}/rest/v1/${table}?${filterQuery}`, {
    method: "DELETE",
    headers: tenantHeaders(ctx, "return=representation", false),
  });
  if (!res.ok) {
    throw new Error(
      `REST delete ${table} failed (${await parseErrorDetail(res)})`
    );
  }
  return (await res.json()) as T[];
}

export async function uploadStoreAssetToBackendService(
  ctx: StoreContext,
  objectPath: string,
  contentType: string,
  bytes: Buffer
): Promise<string> {
  const bucket = "storefront-assets";
  const uploadUrl = `${CONTROL_URL}/storage/v1/object/${bucket}/${objectPath}`;
  let res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ctx.serviceRoleKey}`,
      apikey: ctx.serviceRoleKey,
      "X-Store-Ref": ctx.storeRef,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: new Uint8Array(bytes),
  });

  if (res.status === 404) {
    await fetch(`${CONTROL_URL}/storage/v1/bucket`, {
      method: "POST",
      headers: tenantHeaders(ctx),
      body: JSON.stringify({ name: bucket, public: true }),
    });
    res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ctx.serviceRoleKey}`,
        apikey: ctx.serviceRoleKey,
        "X-Store-Ref": ctx.storeRef,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: new Uint8Array(bytes),
    });
  }

  if (!res.ok) {
    throw new Error(
      `Storage upload failed (${await parseErrorDetail(res)})`
    );
  }

  return `${PUBLIC_STORAGE_URL}/storage/v1/object/public/${bucket}/${objectPath}?store_ref=${encodeURIComponent(ctx.storeRef)}`;
}
