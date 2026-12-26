import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config.ts';
import type { ProjectAuthResolver } from '../lib/auth.ts';
import {
  encryptSecret,
  generateProjectRef,
  generateRandomSecret,
  hashApiKey,
  signSupabaseJwt,
} from '../lib/crypto.ts';
import type { DbPoolManager } from '../lib/db-pool.ts';
import { log } from '../lib/logger.ts';
import { applyStorefrontSchema, ensurePlatformStoresTable } from './storefront-schema.ts';

const SAFE_IDENT = /^[a-z0-9_]+$/;

function requireAdminAuth(config: AppConfig) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const auth = req.headers.authorization;
    const token =
      typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')
        ? auth.slice(7).trim()
        : '';
    if (!token || token !== config.adminApiToken) {
      return reply.code(401).send({ error: 'Unauthorized: invalid admin token' });
    }
  };
}

export async function registerControlRoutes(
  app: FastifyInstance,
  db: DbPoolManager,
  config: AppConfig,
  authResolver: ProjectAuthResolver
): Promise<void> {
  const adminGuard = { preHandler: requireAdminAuth(config) };
  await ensurePlatformStoresTable(db.getMetaPool()).catch((err: Error) => {
    log('warn', 'Could not ensure stores table on startup', { error: err.message });
  });

  async function provisionIsolatedProject(input: {
    customerId: string;
    name: string;
    maxDbConnections?: number;
    statementTimeoutMs?: number;
    rateLimitRps?: number;
  }) {
    const ref = generateProjectRef();
    const dbName = `proj_${ref}`;
    if (!SAFE_IDENT.test(dbName)) {
      throw Object.assign(new Error('Invalid generated identifier'), { statusCode: 500 });
    }

    const jwtSecret = generateRandomSecret(32);
    const jwtSecretEnc = encryptSecret(jwtSecret, config.platformMasterKey);
    const maxConns = input.maxDbConnections ?? config.defaultMaxDbConnections;
    const stmtTimeout = input.statementTimeoutMs ?? config.defaultStatementTimeoutMs;
    const rps = input.rateLimitRps ?? config.defaultRateLimitRps;

    const meta = db.getMetaPool();
    const projRes = await meta.query(
      `INSERT INTO projects (
         customer_id, ref, name, db_name, db_host, db_port,
         jwt_secret_enc, max_db_connections, statement_timeout_ms, rate_limit_rps
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, ref, name, db_name, status, created_at`,
      [
        input.customerId,
        ref,
        input.name.trim(),
        dbName,
        config.pgbouncerHost,
        config.pgbouncerPort,
        jwtSecretEnc,
        maxConns,
        stmtTimeout,
        rps,
      ]
    );
    const project = projRes.rows[0];

    try {
      await meta.query(`CREATE DATABASE ${dbName}`);
      await meta.query(`REVOKE ALL ON DATABASE ${dbName} FROM PUBLIC`);
      await meta.query(`ALTER DATABASE ${dbName} CONNECTION LIMIT ${Number(maxConns)}`);
      await meta.query(`ALTER DATABASE ${dbName} SET statement_timeout = '${Number(stmtTimeout)}ms'`);
      await meta.query(`ALTER DATABASE ${dbName} SET lock_timeout = '3000ms'`);
      await meta.query(`ALTER DATABASE ${dbName} SET idle_in_transaction_session_timeout = '15000ms'`);

      await meta.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            CREATE ROLE anon NOLOGIN NOINHERIT;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN NOINHERIT;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
            CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
          END IF;
        END $$;
      `);
      await meta.query(
        `GRANT CONNECT, TEMP ON DATABASE ${dbName} TO anon, authenticated, service_role`
      );

      const directTarget = {
        id: project.id,
        ref,
        dbName,
        dbHost: config.pgHost,
        dbPort: config.pgPort,
        maxDbConnections: 2,
        statementTimeoutMs: 10_000,
      };
      const tempPool = db.getProjectPool(directTarget);
      await tempPool.query(`
        CREATE EXTENSION IF NOT EXISTS pgcrypto;
        GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;
      `);

      const [anonJwt, serviceJwt] = await Promise.all([
        signSupabaseJwt({ iss: 'supabase', ref, role: 'anon' }, jwtSecret),
        signSupabaseJwt({ iss: 'supabase', ref, role: 'service_role' }, jwtSecret),
      ]);

      await meta.query(
        `INSERT INTO project_api_keys (project_id, key_role, key_hash, key_prefix, jwt_token)
         VALUES ($1, 'anon', $2, $3, $4), ($1, 'service_role', $5, $6, $7)`,
        [
          project.id,
          hashApiKey(anonJwt),
          anonJwt.slice(0, 12),
          anonJwt,
          hashApiKey(serviceJwt),
          serviceJwt.slice(0, 12),
          serviceJwt,
        ]
      );

      await meta.query(`UPDATE projects SET status = 'active' WHERE id = $1`, [project.id]);
      await meta.query(
        `INSERT INTO audit_logs (project_id, actor, action, resource) VALUES ($1, 'admin', 'project.provision', $2)`,
        [project.id, dbName]
      );
      await db.evictProject(project.id);

      return {
        project: { ...project, status: 'active' },
        directTarget,
        keys: { anon: anonJwt, service_role: serviceJwt },
      };
    } catch (err) {
      await meta.query(`UPDATE projects SET status = 'deleted' WHERE id = $1`, [project.id]).catch(() => {});
      throw err;
    }
  }

  // Serve Admin Dashboard HTML
  app.get('/admin', async (_req, reply) => {
    const htmlPath = path.resolve(process.cwd(), 'public', 'admin.html');
    const html = await fs.readFile(htmlPath, 'utf8');
    return reply.type('text/html; charset=utf-8').send(html);
  });

  // Platform health & resource stats
  app.get('/api/control/stats', adminGuard, async () => {
    const meta = db.getMetaPool();
    const [customers, projects, storage, dbSizes, connections] = await Promise.all([
      meta.query(`SELECT COUNT(*)::int AS total FROM customers WHERE status = 'active'`),
      meta.query(`SELECT COUNT(*)::int AS total FROM projects WHERE status != 'deleted'`),
      meta.query(
        `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes, COUNT(*)::int AS total_objects
         FROM storage_objects WHERE status = 'active'`
      ),
      meta.query(
        `SELECT datname, pg_database_size(datname)::bigint AS size_bytes
         FROM pg_database WHERE datname LIKE 'proj_%' OR datname = 'platform_meta'`
      ),
      meta.query(
        `SELECT datname, count(*)::int AS active_connections
         FROM pg_stat_activity WHERE datname IS NOT NULL GROUP BY datname`
      ),
    ]);

    const totalMem = os.totalmem();
    const freeMem = os.freemem();

    return {
      customers: customers.rows[0].total,
      projects: projects.rows[0].total,
      storage: {
        totalBytes: Number(storage.rows[0].total_bytes),
        totalObjects: storage.rows[0].total_objects,
      },
      databases: dbSizes.rows.map((r) => ({
        name: r.datname,
        sizeBytes: Number(r.size_bytes),
      })),
      connections: connections.rows,
      system: {
        cpus: os.cpus().length,
        loadAvg: os.loadavg(),
        totalMemoryBytes: totalMem,
        freeMemoryBytes: freeMem,
        usedMemoryPct: Number((((totalMem - freeMem) / totalMem) * 100).toFixed(2)),
        uptimeSeconds: Math.floor(os.uptime()),
      },
    };
  });

  // Create Customer
  app.post<{ Body: { name: string; email: string } }>(
    '/api/control/customers',
    adminGuard,
    async (req, reply) => {
      const { name, email } = req.body ?? {};
      if (!name || !email) {
        return reply.code(400).send({ error: 'name and email are required' });
      }
      const res = await db.getMetaPool().query(
        `INSERT INTO customers (name, email) VALUES ($1, $2)
         RETURNING id, name, email, status, created_at`,
        [name.trim(), email.trim().toLowerCase()]
      );
      return reply.code(201).send(res.rows[0]);
    }
  );

  // List Customers
  app.get('/api/control/customers', adminGuard, async () => {
    const res = await db.getMetaPool().query(
      `SELECT id, name, email, status, created_at FROM customers WHERE status != 'deleted' ORDER BY created_at DESC`
    );
    return { customers: res.rows };
  });

  app.get<{ Params: { customerId: string } }>(
    '/api/control/customers/:customerId/stores',
    adminGuard,
    async (req, reply) => {
      const customerId = req.params.customerId?.trim();
      if (!customerId) {
        return reply.code(400).send({ error: 'customerId is required' });
      }
      const res = await db.getMetaPool().query(
        `SELECT s.id, s.store_slug, s.customer_id, s.project_id, s.store_ref, s.custom_domain, s.status, s.created_at, s.updated_at,
                p.name AS project_name, p.db_name
         FROM stores s
         JOIN projects p ON p.id = s.project_id
         WHERE s.customer_id = $1 AND s.status != 'deleted'
         ORDER BY s.created_at DESC`,
        [customerId]
      );
      return {
        stores: res.rows.map((r) => ({
          id: r.id,
          storeSlug: r.store_slug,
          storeName: r.project_name || r.store_slug,
          customerId: r.customer_id,
          projectId: r.project_id,
          storeRef: r.store_ref,
          dbName: r.db_name,
          customDomain: r.custom_domain ?? '',
          status: r.status,
          createdAt: r.created_at,
        })),
      };
    }
  );

  // List Projects with usage
  app.get('/api/control/projects', adminGuard, async () => {
    const res = await db.getMetaPool().query(
      `SELECT p.id, p.customer_id, p.ref, p.name, p.db_name, p.tier, p.status,
              p.max_db_connections, p.statement_timeout_ms, p.rate_limit_rps,
              p.max_storage_bytes, p.max_file_size_bytes, p.created_at,
              COALESCE(s.used_bytes, 0)::bigint AS used_storage_bytes,
              COALESCE(pg_database_size(p.db_name), 0)::bigint AS db_size_bytes
       FROM projects p
       LEFT JOIN (
         SELECT project_id, SUM(size_bytes) AS used_bytes
         FROM storage_objects WHERE status = 'active' GROUP BY project_id
       ) s ON s.project_id = p.id
       WHERE p.status != 'deleted'
       ORDER BY p.created_at DESC`
    );
    return { projects: res.rows };
  });

  // Provision a new isolated Project
  app.post<{
    Body: {
      customerId: string;
      name: string;
      maxDbConnections?: number;
      statementTimeoutMs?: number;
      rateLimitRps?: number;
    };
  }>('/api/control/projects', adminGuard, async (req, reply) => {
    const { customerId, name, maxDbConnections, statementTimeoutMs, rateLimitRps } = req.body ?? {};
    if (!customerId || !name) {
      return reply.code(400).send({ error: 'customerId and name are required' });
    }

    try {
      const result = await provisionIsolatedProject({
        customerId,
        name,
        maxDbConnections,
        statementTimeoutMs,
        rateLimitRps,
      });
      log('info', 'Provisioned new project', {
        projectId: result.project.id,
        ref: result.project.ref,
        dbName: result.project.db_name,
      });
      return reply.code(201).send({
        project: result.project,
        apiUrl: config.publicUrl,
        keys: result.keys,
      });
    } catch (err) {
      log('error', 'Failed to provision project', { error: (err as Error).message });
      return reply.code(500).send({ error: 'Project provisioning failed', detail: (err as Error).message });
    }
  });

  // ===========================================================================
  // Storefront Tenant Registry (store_slug <-> customer_id <-> store_ref)
  // ===========================================================================

  app.get('/api/control/stores', adminGuard, async () => {
    const res = await db.getMetaPool().query(
      `SELECT s.id, s.store_slug, s.customer_id, s.project_id, s.store_ref, s.custom_domain, s.status, s.created_at, s.updated_at
       FROM stores s
       WHERE s.status != 'deleted'
       ORDER BY s.created_at DESC`
    );
    return { stores: res.rows };
  });

  app.get<{ Params: { domain: string } }>(
    '/api/control/stores/by-domain/:domain',
    adminGuard,
    async (req, reply) => {
      const cleanDomain = req.params.domain.trim().toLowerCase().replace(/^www\./, '');
      const res = await db.getMetaPool().query(
        `SELECT s.store_slug, s.store_ref, s.custom_domain, s.customer_id
         FROM stores s
         WHERE s.status = 'active'
           AND (lower(s.custom_domain) = $1 OR lower(s.custom_domain) = $2)
         LIMIT 1`,
        [cleanDomain, `www.${cleanDomain}`]
      );
      if (res.rowCount === 0) {
        return reply.code(404).send({ error: 'Store not found for domain' });
      }
      return res.rows[0];
    }
  );

  app.get<{ Params: { storeSlug: string } }>(
    '/api/control/stores/:storeSlug',
    adminGuard,
    async (req, reply) => {
      const meta = db.getMetaPool();
      const res = await meta.query(
        `SELECT s.id, s.store_slug, s.customer_id, s.project_id, s.store_ref, s.custom_domain, s.status,
                p.db_name, p.db_host, p.db_port, p.max_db_connections, p.statement_timeout_ms
         FROM stores s
         JOIN projects p ON p.id = s.project_id
         WHERE s.store_slug = $1 AND s.status != 'deleted' AND p.status = 'active'
         LIMIT 1`,
        [req.params.storeSlug.trim()]
      );
      if (res.rowCount === 0) {
        return reply.code(404).send({ error: 'Store not found' });
      }
      const row = res.rows[0];

      // Ensure storefront tables exist on this tenant DB
      await applyStorefrontSchema(db, {
        id: row.project_id,
        ref: row.store_ref,
        dbName: row.db_name,
        dbHost: config.pgHost,
        dbPort: config.pgPort,
        maxDbConnections: 2,
        statementTimeoutMs: 10_000,
      });

      const keysRes = await meta.query(
        `SELECT key_role, jwt_token FROM project_api_keys
         WHERE project_id = $1 AND revoked = FALSE`,
        [row.project_id]
      );
      const keys: Record<string, string> = {};
      for (const k of keysRes.rows) {
        keys[k.key_role] = k.jwt_token;
      }

      return {
        store: {
          id: row.id,
          storeSlug: row.store_slug,
          customerId: row.customer_id,
          projectId: row.project_id,
          storeRef: row.store_ref,
          customDomain: row.custom_domain ?? '',
          status: row.status,
        },
        keys: {
          anon: keys.anon ?? '',
          service_role: keys.service_role ?? '',
        },
      };
    }
  );

  // Idempotent store creation / lookup (auto-creates customer, project, DB, and storefront tables)
  app.post<{
    Body: {
      storeSlug: string;
      storeName?: string;
      customerId?: string;
      customerEmail?: string;
      customerName?: string;
      customDomain?: string;
    };
  }>('/api/control/stores', adminGuard, async (req, reply) => {
    const rawSlug = req.body?.storeSlug?.trim();
    if (!rawSlug) {
      return reply.code(400).send({ error: 'storeSlug is required' });
    }
    const storeSlug = rawSlug.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const meta = db.getMetaPool();

    const existing = await meta.query(
      `SELECT s.id, s.store_slug, s.customer_id, s.project_id, s.store_ref, s.custom_domain, s.status
       FROM stores s WHERE s.store_slug = $1 AND s.status != 'deleted' LIMIT 1`,
      [storeSlug]
    );
    if ((existing.rowCount ?? 0) > 0) {
      const row = existing.rows[0];
      const keysRes = await meta.query(
        `SELECT key_role, jwt_token FROM project_api_keys WHERE project_id = $1 AND revoked = FALSE`,
        [row.project_id]
      );
      const keys: Record<string, string> = {};
      for (const k of keysRes.rows) keys[k.key_role] = k.jwt_token;
      return reply.code(200).send({
        store: {
          id: row.id,
          storeSlug: row.store_slug,
          customerId: row.customer_id,
          projectId: row.project_id,
          storeRef: row.store_ref,
          customDomain: row.custom_domain ?? '',
          status: row.status,
        },
        keys: { anon: keys.anon ?? '', service_role: keys.service_role ?? '' },
      });
    }

    let customerId = req.body?.customerId?.trim();
    if (!customerId) {
      const email = (req.body?.customerEmail || `${storeSlug}@stores.anythingecom.local`).toLowerCase().trim();
      const name = (req.body?.customerName || req.body?.storeName || storeSlug).trim();
      const custRes = await meta.query(
        `INSERT INTO customers (name, email) VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET updated_at = now()
         RETURNING id`,
        [name, email]
      );
      customerId = custRes.rows[0].id as string;
    }

    const provisioned = await provisionIsolatedProject({
      customerId,
      name: (req.body?.storeName || storeSlug).trim(),
    });
    await applyStorefrontSchema(db, provisioned.directTarget);

    const customDomain = req.body?.customDomain?.trim().toLowerCase() || null;
    const storeRes = await meta.query(
      `INSERT INTO stores (store_slug, customer_id, project_id, store_ref, custom_domain)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, store_slug, customer_id, project_id, store_ref, custom_domain, status`,
      [storeSlug, customerId, provisioned.project.id, provisioned.project.ref, customDomain]
    );
    const created = storeRes.rows[0];
    return reply.code(201).send({
      store: {
        id: created.id,
        storeSlug: created.store_slug,
        customerId: created.customer_id,
        projectId: created.project_id,
        storeRef: created.store_ref,
        dbName: provisioned.project.db_name,
        customDomain: created.custom_domain ?? '',
        status: created.status,
      },
      keys: provisioned.keys,
    });
  });

  app.patch<{
    Params: { storeSlug: string };
    Body: { customDomain?: string; customerId?: string; status?: string };
  }>('/api/control/stores/:storeSlug', adminGuard, async (req, reply) => {
    const cleanDomain =
      req.body?.customDomain !== undefined
        ? req.body.customDomain.trim().toLowerCase() || null
        : undefined;
    const res = await db.getMetaPool().query(
      `UPDATE stores
       SET custom_domain = CASE WHEN $2::boolean THEN $3 ELSE custom_domain END,
           customer_id = COALESCE($4, customer_id),
           status = COALESCE($5, status),
           updated_at = now()
       WHERE store_slug = $1 AND status != 'deleted'
       RETURNING id, store_slug, customer_id, project_id, store_ref, custom_domain, status`,
      [
        req.params.storeSlug.trim(),
        cleanDomain !== undefined,
        cleanDomain ?? null,
        req.body?.customerId ?? null,
        req.body?.status ?? null,
      ]
    );
    if (res.rowCount === 0) {
      return reply.code(404).send({ error: 'Store not found' });
    }
    const row = res.rows[0];
    return {
      store: {
        id: row.id,
        storeSlug: row.store_slug,
        customerId: row.customer_id,
        projectId: row.project_id,
        storeRef: row.store_ref,
        customDomain: row.custom_domain ?? '',
        status: row.status,
      },
    };
  });

  // Update project resource limits
  app.patch<{
    Params: { ref: string };
    Body: { maxDbConnections?: number; statementTimeoutMs?: number; rateLimitRps?: number };
  }>('/api/control/projects/:ref/limits', adminGuard, async (req, reply) => {
    const { ref } = req.params;
    const { maxDbConnections, statementTimeoutMs, rateLimitRps } = req.body ?? {};
    const meta = db.getMetaPool();

    const res = await meta.query(
      `UPDATE projects
       SET max_db_connections = COALESCE($2, max_db_connections),
           statement_timeout_ms = COALESCE($3, statement_timeout_ms),
           rate_limit_rps = COALESCE($4, rate_limit_rps),
           updated_at = now()
       WHERE ref = $1 AND status != 'deleted'
       RETURNING id, ref, db_name, max_db_connections, statement_timeout_ms, rate_limit_rps`,
      [ref, maxDbConnections ?? null, statementTimeoutMs ?? null, rateLimitRps ?? null]
    );

    if (res.rowCount === 0) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    const proj = res.rows[0];
    if (maxDbConnections) {
      await meta.query(`ALTER DATABASE ${proj.db_name} CONNECTION LIMIT ${Number(maxDbConnections)}`);
    }
    if (statementTimeoutMs) {
      await meta.query(`ALTER DATABASE ${proj.db_name} SET statement_timeout = '${Number(statementTimeoutMs)}ms'`);
    }
    authResolver.invalidate(ref);
    return proj;
  });

  // Run SQL migration on a project database (zero-downtime lock_timeout guarded)
  app.post<{
    Params: { ref: string };
    Body: { version: string; name: string; sql: string };
  }>('/api/control/projects/:ref/migrations', adminGuard, async (req, reply) => {
    const { ref } = req.params;
    const { version, name, sql } = req.body ?? {};
    if (!version || !name || !sql) {
      return reply.code(400).send({ error: 'version, name, and sql are required' });
    }

    const project = await authResolver.resolveProjectByRef(ref);
    if (!project) {
      return reply.code(404).send({ error: 'Project not found' });
    }

    const checksum = crypto.createHash('sha256').update(sql).digest('hex');
    const meta = db.getMetaPool();

    const existing = await meta.query(
      `SELECT checksum FROM project_migrations WHERE project_id = $1 AND version = $2`,
      [project.id, version]
    );
    if ((existing.rowCount ?? 0) > 0) {
      return reply.code(409).send({ error: `Migration ${version} already applied` });
    }

    const pool = db.getProjectPool(project);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SET LOCAL lock_timeout = '3000ms'`);
      await client.query(sql);
      await client.query(`
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
        GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
        GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
      `);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return reply.code(400).send({ error: 'Migration failed', detail: (err as Error).message });
    } finally {
      client.release();
    }

    await meta.query(
      `INSERT INTO project_migrations (project_id, version, name, checksum) VALUES ($1, $2, $3, $4)`,
      [project.id, version, name, checksum]
    );
    return { applied: true, version, name, checksum };
  });

  // Delete a project & drop its isolated database
  app.delete<{ Params: { ref: string } }>('/api/control/projects/:ref', adminGuard, async (req, reply) => {
    const { ref } = req.params;
    const meta = db.getMetaPool();
    const res = await meta.query(
      `SELECT id, db_name FROM projects WHERE ref = $1 AND status != 'deleted'`,
      [ref]
    );
    if (res.rowCount === 0) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    const { id, db_name: dbName } = res.rows[0];
    await db.evictProject(id);
    authResolver.invalidate(ref);

    if (SAFE_IDENT.test(dbName)) {
      await meta.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [dbName]
      );
      await meta.query(`DROP DATABASE IF EXISTS ${dbName}`);
    }

    await meta.query(`UPDATE projects SET status = 'deleted', updated_at = now() WHERE id = $1`, [id]);
    await meta.query(
      `INSERT INTO audit_logs (project_id, actor, action, resource) VALUES ($1, 'admin', 'project.delete', $2)`,
      [id, dbName]
    );
    return { deleted: true, ref };
  });
}
