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

export function registerControlRoutes(
  app: FastifyInstance,
  db: DbPoolManager,
  config: AppConfig,
  authResolver: ProjectAuthResolver
): void {
  const adminGuard = { preHandler: requireAdminAuth(config) };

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

    const ref = generateProjectRef();
    const dbName = `proj_${ref}`;
    if (!SAFE_IDENT.test(dbName)) {
      return reply.code(500).send({ error: 'Invalid generated identifier' });
    }

    const jwtSecret = generateRandomSecret(32);
    const jwtSecretEnc = encryptSecret(jwtSecret, config.platformMasterKey);
    const maxConns = maxDbConnections ?? config.defaultMaxDbConnections;
    const stmtTimeout = statementTimeoutMs ?? config.defaultStatementTimeoutMs;
    const rps = rateLimitRps ?? config.defaultRateLimitRps;

    const meta = db.getMetaPool();
    const projRes = await meta.query(
      `INSERT INTO projects (
         customer_id, ref, name, db_name, db_host, db_port,
         jwt_secret_enc, max_db_connections, statement_timeout_ms, rate_limit_rps
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, ref, name, db_name, status, created_at`,
      [
        customerId,
        ref,
        name.trim(),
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
      // Create isolated PostgreSQL database and apply resource limits
      await meta.query(`CREATE DATABASE ${dbName}`);
      await meta.query(`REVOKE ALL ON DATABASE ${dbName} FROM PUBLIC`);
      await meta.query(`ALTER DATABASE ${dbName} CONNECTION LIMIT ${Number(maxConns)}`);
      await meta.query(`ALTER DATABASE ${dbName} SET statement_timeout = '${Number(stmtTimeout)}ms'`);
      await meta.query(`ALTER DATABASE ${dbName} SET lock_timeout = '3000ms'`);
      await meta.query(`ALTER DATABASE ${dbName} SET idle_in_transaction_session_timeout = '15000ms'`);

      // Ensure standard Supabase roles exist on the cluster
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

      // Initialize extensions & role grants inside the new project database
      const tempPool = db.getProjectPool({
        id: project.id,
        ref,
        dbName,
        dbHost: config.pgHost,
        dbPort: config.pgPort,
        maxDbConnections: 2,
        statementTimeoutMs: 10_000,
      });
      await tempPool.query(`
        CREATE EXTENSION IF NOT EXISTS pgcrypto;
        GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;
      `);

      // Generate Supabase-compatible anon & service_role JWTs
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

      log('info', 'Provisioned new project', { projectId: project.id, ref, dbName });

      return reply.code(201).send({
        project: { ...project, status: 'active' },
        apiUrl: config.publicUrl,
        keys: {
          anon: anonJwt,
          service_role: serviceJwt,
        },
      });
    } catch (err) {
      await meta.query(`UPDATE projects SET status = 'deleted' WHERE id = $1`, [project.id]).catch(() => {});
      log('error', 'Failed to provision project', { ref, error: (err as Error).message });
      return reply.code(500).send({ error: 'Project provisioning failed', detail: (err as Error).message });
    }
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
