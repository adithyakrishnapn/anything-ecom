const ARRI_BASE_URL = (
  process.env.NEXT_PUBLIC_ARRI_API_URL ||
  process.env.NEXT_PUBLIC_PLATFORM_API_URL ||
  'http://localhost:3001'
).replace(/\/+$/, '').replace(/\/rpc$/, '');

export function getArriBaseUrl(): string {
  return ARRI_BASE_URL;
}

export async function callArriRpc<TRes>(
  rpcPath: string,
  payload: Record<string, unknown>
): Promise<TRes | null> {
  const cleanPath = rpcPath.replace(/^\/+/, '');
  try {
    const res = await fetch(`${ARRI_BASE_URL}/${cleanPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as TRes;
  } catch {
    return null;
  }
}

export async function requireArriRpc<TRes>(
  rpcPath: string,
  payload: Record<string, unknown>
): Promise<TRes> {
  const cleanPath = rpcPath.replace(/^\/+/, '');
  const res = await fetch(`${ARRI_BASE_URL}/${cleanPath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(
      `Arri RPC /${cleanPath} failed (HTTP ${res.status})${detail ? `: ${detail}` : ''}`
    );
  }
  return (await res.json()) as TRes;
}
