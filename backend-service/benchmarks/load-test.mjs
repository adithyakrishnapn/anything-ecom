// Repeatable Load & Throughput Benchmark for backend-service
// Usage: BASE_URL=http://localhost:8080 API_KEY=<anon_jwt> TABLE=items CONCURRENCY=50 DURATION_SEC=15 node benchmarks/load-test.mjs

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080';
const API_KEY = process.env.API_KEY ?? '';
const TABLE = process.env.TABLE ?? 'items';
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 32);
const DURATION_MS = Number(process.env.DURATION_SEC ?? 10) * 1000;

async function worker(endAt, stats) {
  while (Date.now() < endAt) {
    const start = performance.now();
    try {
      const url = API_KEY
        ? `${BASE_URL}/rest/v1/${TABLE}?select=*&limit=20`
        : `${BASE_URL}/healthz`;
      const headers = API_KEY
        ? { apikey: API_KEY, Authorization: `Bearer ${API_KEY}` }
        : {};
      const res = await fetch(url, { headers });
      await res.arrayBuffer();
      const elapsed = performance.now() - start;
      stats.latencies.push(elapsed);
      if (res.ok) stats.ok++;
      else stats.errors++;
    } catch {
      stats.errors++;
    }
  }
}

async function main() {
  console.log(`Running benchmark: ${CONCURRENCY} workers for ${DURATION_MS / 1000}s against ${BASE_URL}`);
  const stats = { ok: 0, errors: 0, latencies: [] };
  const endAt = Date.now() + DURATION_MS;

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(endAt, stats)));

  stats.latencies.sort((a, b) => a - b);
  const total = stats.ok + stats.errors;
  const pct = (p) => stats.latencies[Math.floor(stats.latencies.length * p)]?.toFixed(2) ?? '0';

  console.log(JSON.stringify({
    totalRequests: total,
    successful: stats.ok,
    errors: stats.errors,
    rps: Number((total / (DURATION_MS / 1000)).toFixed(2)),
    latencyMs: {
      p50: Number(pct(0.5)),
      p95: Number(pct(0.95)),
      p99: Number(pct(0.99)),
      max: Number(stats.latencies.at(-1)?.toFixed(2) ?? 0),
    },
  }, null, 2));
}

main();
