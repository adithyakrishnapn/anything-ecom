import pg from 'pg';
import type { AppConfig } from '../config.ts';
import { activeProjectPools } from './metrics.ts';
import { log } from './logger.ts';

const { Pool } = pg;

export interface ProjectDbTarget {
  id: string;
  ref: string;
  dbName: string;
  dbHost: string;
  dbPort: number;
  maxDbConnections: number;
  statementTimeoutMs: number;
}

export class DbPoolManager {
  private metaPool: pg.Pool;
  private projectPools = new Map<string, { pool: pg.Pool; lastUsed: number }>();
  private config: AppConfig;

  constructor(config: AppConfig) {
    this.config = config;
    this.metaPool = new Pool({
      connectionString: config.metaDatabaseUrl,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    this.metaPool.on('error', (err) => {
      log('error', 'Meta DB pool error', { error: err.message });
    });
  }

  getMetaPool(): pg.Pool {
    return this.metaPool;
  }

  getProjectPool(target: ProjectDbTarget): pg.Pool {
    const existing = this.projectPools.get(target.id);
    if (existing) {
      existing.lastUsed = Date.now();
      return existing.pool;
    }

    if (this.projectPools.size >= this.config.maxCachedProjectPools) {
      this.evictOldestPool();
    }

    const host = target.dbHost === 'pgbouncer' ? this.config.pgbouncerHost : target.dbHost;
    const port = target.dbHost === 'pgbouncer' ? this.config.pgbouncerPort : target.dbPort;

    const pool = new Pool({
      host,
      port,
      user: this.config.pgUser,
      password: this.config.pgPassword,
      database: target.dbName,
      max: Math.min(target.maxDbConnections, 25),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    pool.on('error', (err) => {
      log('error', 'Project DB pool error', { projectRef: target.ref, error: err.message });
    });

    this.projectPools.set(target.id, { pool, lastUsed: Date.now() });
    activeProjectPools.set(this.projectPools.size);
    return pool;
  }

  private evictOldestPool(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of this.projectPools.entries()) {
      if (v.lastUsed < oldestTime) {
        oldestTime = v.lastUsed;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      const entry = this.projectPools.get(oldestKey);
      this.projectPools.delete(oldestKey);
      activeProjectPools.set(this.projectPools.size);
      entry?.pool.end().catch(() => {});
    }
  }

  async evictProject(projectId: string): Promise<void> {
    const entry = this.projectPools.get(projectId);
    if (entry) {
      this.projectPools.delete(projectId);
      activeProjectPools.set(this.projectPools.size);
      await entry.pool.end().catch(() => {});
    }
  }

  async runAsRole<T>(
    target: ProjectDbTarget,
    role: 'anon' | 'authenticated' | 'service_role',
    claims: Record<string, unknown>,
    fn: (client: pg.PoolClient) => Promise<T>
  ): Promise<T> {
    const pool = this.getProjectPool(target);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // SET LOCAL ensures state is strictly scoped to this transaction (PgBouncer tx-mode safe)
      await client.query(`SET LOCAL ROLE ${role}`);
      await client.query(`SELECT set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify(claims),
      ]);
      const timeoutMs = Math.max(100, Math.min(target.statementTimeoutMs, 60_000));
      await client.query(`SET LOCAL statement_timeout = ${timeoutMs}`);
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async closeAll(): Promise<void> {
    const closing = Array.from(this.projectPools.values()).map((v) =>
      v.pool.end().catch(() => {})
    );
    this.projectPools.clear();
    activeProjectPools.set(0);
    await Promise.all([...closing, this.metaPool.end().catch(() => {})]);
  }
}
