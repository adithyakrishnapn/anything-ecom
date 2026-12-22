import net from 'node:net';
import Fastify from 'fastify';
import { loadConfig } from './config.ts';
import { registerControlRoutes } from './control/routes.ts';
import { ProjectAuthResolver } from './lib/auth.ts';
import { DbPoolManager } from './lib/db-pool.ts';
import { log } from './lib/logger.ts';
import { httpRequestDuration, httpRequestsTotal, register } from './lib/metrics.ts';
import { RateLimiter } from './lib/rate-limiter.ts';
import { registerRestRoutes } from './rest/routes.ts';
import { createObjectStore } from './storage/object-store.ts';
import { registerStorageRoutes } from './storage/routes.ts';

async function main() {
  const config = loadConfig();
  const app = Fastify({
    logger: false,
    bodyLimit: 10 * 1024 * 1024, // 10 MiB for JSON REST payloads; Storage streams raw
    trustProxy: true,
  });

  const db = new DbPoolManager(config);
  const rateLimiter = new RateLimiter(config.redisUrl);
  const authResolver = new ProjectAuthResolver(db, config);

  // Strict dependency verification — fail fast if any required technology is unavailable
  await db.getMetaPool().query('SELECT 1').catch((err: Error) => {
    throw new Error(`PostgreSQL (platform_meta) unreachable: ${err.message}`);
  });

  await rateLimiter.connect().catch((err: Error) => {
    throw new Error(`Valkey/Redis unreachable at ${config.redisUrl}: ${err.message}`);
  });

  if (config.mode === 'all' || config.mode === 'rest' || config.mode === 'control') {
    await new Promise<void>((resolve, reject) => {
      const sock = net.createConnection({ host: config.pgbouncerHost, port: config.pgbouncerPort });
      sock.setTimeout(3000);
      sock.on('connect', () => {
        sock.destroy();
        resolve();
      });
      sock.on('timeout', () => {
        sock.destroy();
        reject(new Error(`PgBouncer connection timed out at ${config.pgbouncerHost}:${config.pgbouncerPort}`));
      });
      sock.on('error', (err) => {
        reject(new Error(`PgBouncer unreachable at ${config.pgbouncerHost}:${config.pgbouncerPort}: ${err.message}`));
      });
    });
  }

  // Supabase SDK CORS headers
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Access-Control-Allow-Origin', '*');
    reply.header(
      'Access-Control-Allow-Headers',
      'authorization, x-client-info, apikey, content-type, prefer, range, x-upsert, accept-profile, content-profile, x-project-ref, tus-resumable, upload-length, upload-metadata, upload-offset'
    );
    reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
    reply.header(
      'Access-Control-Expose-Headers',
      'content-range, tus-resumable, upload-offset, location'
    );
    if (req.method === 'OPTIONS') {
      return reply.code(204).send();
    }
    (req as unknown as { _startAt: bigint })._startAt = process.hrtime.bigint();
  });

  app.addHook('onResponse', async (req, reply) => {
    const startAt = (req as unknown as { _startAt?: bigint })._startAt;
    if (!startAt) return;
    const durationSec = Number(process.hrtime.bigint() - startAt) / 1e9;
    const status = String(reply.statusCode);
    httpRequestsTotal.inc({
      service: config.mode,
      method: req.method,
      status,
      project_ref: (req.headers['x-project-ref'] as string) || 'unknown',
    });
    httpRequestDuration.observe({ service: config.mode, method: req.method, status }, durationSec);
  });

  app.get('/healthz', async () => ({ status: 'ok', mode: config.mode }));

  app.get('/readyz', async (_req, reply) => {
    try {
      await db.getMetaPool().query('SELECT 1');
      return { status: 'ready', mode: config.mode };
    } catch (err) {
      return reply.code(503).send({ status: 'not_ready', error: (err as Error).message });
    }
  });

  app.get('/metrics', async (_req, reply) => {
    reply.header('Content-Type', register.contentType);
    return register.metrics();
  });

  let orphanCleanupTimer: NodeJS.Timeout | undefined;

  if (config.mode === 'all' || config.mode === 'rest') {
    registerRestRoutes(app, db, authResolver, rateLimiter);
  }

  if (config.mode === 'all' || config.mode === 'storage') {
    const store = createObjectStore(config);
    await store.ensureBucket();
    orphanCleanupTimer = registerStorageRoutes(app, db, config, authResolver, rateLimiter, store);
  }

  if (config.mode === 'all' || config.mode === 'control') {
    await registerControlRoutes(app, db, config, authResolver);
  }

  // Graceful shutdown & connection draining
  const shutdown = async (signal: string) => {
    log('info', 'Received shutdown signal, draining connections...', { signal });
    if (orphanCleanupTimer) clearInterval(orphanCleanupTimer);
    await app.close();
    await rateLimiter.close();
    await db.closeAll();
    log('info', 'Shutdown complete');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  await app.listen({ host: config.host, port: config.port });
  log('info', 'backend-service started', {
    mode: config.mode,
    host: config.host,
    port: config.port,
    storageBackend: config.storageBackend,
  });
}

main().catch((err) => {
  log('error', 'Fatal startup error', { error: (err as Error).message });
  process.exit(1);
});
