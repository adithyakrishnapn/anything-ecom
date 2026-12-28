import type { FastifyRequest } from 'fastify';
import * as jose from 'jose';
import type { AppConfig } from '../config.ts';
import { decryptSecret, verifySupabaseJwt } from './crypto.ts';
import type { DbPoolManager, ProjectDbTarget } from './db-pool.ts';

export interface ResolvedProject extends ProjectDbTarget {
  customerId: string;
  name: string;
  status: string;
  jwtSecret: string;
  rateLimitRps: number;
  maxStorageBytes: number;
  maxFileSizeBytes: number;
}

export interface AuthContext {
  project: ResolvedProject;
  role: 'anon' | 'authenticated' | 'service_role';
  claims: Record<string, unknown>;
  userId?: string;
}

interface CachedProject {
  project: ResolvedProject;
  expiresAt: number;
}

export class ProjectAuthResolver {
  private cache = new Map<string, CachedProject>();
  private db: DbPoolManager;
  private config: AppConfig;

  constructor(db: DbPoolManager, config: AppConfig) {
    this.db = db;
    this.config = config;
  }

  invalidate(ref: string): void {
    this.cache.delete(ref);
  }

  extractProjectRef(req: FastifyRequest): string | null {
    const headerRef = req.headers['x-store-ref'] ?? req.headers['x-project-ref'];
    if (typeof headerRef === 'string' && headerRef.trim()) {
      return headerRef.trim();
    }

    const host = req.headers.host;
    if (host) {
      const hostname = host.split(':')[0];
      const parts = hostname.split('.');
      if (parts.length >= 2 && parts[0] !== 'localhost' && parts[0] !== '127' && parts[0] !== 'api') {
        return parts[0];
      }
    }

    const token = this.extractBearerOrApiKey(req);
    if (token) {
      try {
        const unverified = jose.decodeJwt(token);
        if (typeof unverified.ref === 'string' && unverified.ref.length > 0) {
          return unverified.ref;
        }
      } catch {
        // Ignore malformed token here; full verification happens next
      }
    }

    return null;
  }

  private extractBearerOrApiKey(req: FastifyRequest): string | null {
    const auth = req.headers.authorization;
    if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
      return auth.slice(7).trim();
    }
    const apikey = req.headers.apikey;
    if (typeof apikey === 'string' && apikey.trim()) {
      return apikey.trim();
    }
    return null;
  }

  async resolveProjectByRef(ref: string): Promise<ResolvedProject | null> {
    const now = Date.now();
    const cached = this.cache.get(ref);
    if (cached && cached.expiresAt > now) {
      return cached.project;
    }

    const res = await this.db.getMetaPool().query(
      `SELECT id, customer_id, ref, name, db_name, db_host, db_port, status,
              jwt_secret_enc, max_db_connections, statement_timeout_ms,
              rate_limit_rps, max_storage_bytes, max_file_size_bytes
       FROM projects
       WHERE ref = $1 AND status = 'active'
       LIMIT 1`,
      [ref]
    );

    if (res.rowCount === 0) return null;
    const row = res.rows[0];
    const project: ResolvedProject = {
      id: row.id,
      customerId: row.customer_id,
      ref: row.ref,
      name: row.name,
      dbName: row.db_name,
      dbHost: row.db_host,
      dbPort: Number(row.db_port),
      status: row.status,
      jwtSecret: decryptSecret(row.jwt_secret_enc, this.config.platformMasterKey),
      maxDbConnections: Number(row.max_db_connections),
      statementTimeoutMs: Number(row.statement_timeout_ms),
      rateLimitRps: Number(row.rate_limit_rps),
      maxStorageBytes: Number(row.max_storage_bytes),
      maxFileSizeBytes: Number(row.max_file_size_bytes),
    };

    this.cache.set(ref, { project, expiresAt: now + 30_000 });
    return project;
  }

  async authenticateRequest(req: FastifyRequest): Promise<AuthContext> {
    const ref = this.extractProjectRef(req);
    if (!ref) {
      throw Object.assign(new Error('Missing project reference (Host subdomain, X-Project-Ref, or JWT ref)'), {
        statusCode: 400,
      });
    }

    const project = await this.resolveProjectByRef(ref);
    if (!project) {
      throw Object.assign(new Error(`Project not found or inactive: ${ref}`), {
        statusCode: 404,
      });
    }

    const apikey = typeof req.headers.apikey === 'string' ? req.headers.apikey.trim() : null;
    const authHeader =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.toLowerCase().startsWith('bearer ')
        ? req.headers.authorization.slice(7).trim()
        : null;

    const tokenToVerify = authHeader ?? apikey;
    if (!tokenToVerify) {
      throw Object.assign(new Error('Missing API key or Authorization Bearer token'), {
        statusCode: 401,
      });
    }

    let payload: jose.JWTPayload;
    try {
      payload = await verifySupabaseJwt(tokenToVerify, project.jwtSecret);
    } catch {
      throw Object.assign(new Error('Invalid or expired JWT / API key'), {
        statusCode: 401,
      });
    }

    if (payload.ref && payload.ref !== project.ref) {
      throw Object.assign(new Error('Token project reference mismatch'), {
        statusCode: 403,
      });
    }

    const rawRole = typeof payload.role === 'string' ? payload.role : 'anon';
    const role: 'anon' | 'authenticated' | 'service_role' =
      rawRole === 'service_role'
        ? 'service_role'
        : rawRole === 'authenticated'
          ? 'authenticated'
          : 'anon';

    return {
      project,
      role,
      claims: payload as Record<string, unknown>,
      userId: typeof payload.sub === 'string' ? payload.sub : undefined,
    };
  }
}
