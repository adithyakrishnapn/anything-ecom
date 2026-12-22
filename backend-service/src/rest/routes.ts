import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ProjectAuthResolver } from '../lib/auth.ts';
import type { DbPoolManager } from '../lib/db-pool.ts';
import { dbQueryDuration } from '../lib/metrics.ts';
import type { RateLimiter } from '../lib/rate-limiter.ts';
import {
  compileOrderClause,
  compileSelectList,
  compileWhereClause,
  parsePreferHeader,
  quoteIdent,
} from './query-compiler.ts';
import { SchemaCache } from './schema-cache.ts';

function mapPgError(err: unknown): { status: number; body: Record<string, unknown> } {
  const e = err as {
    statusCode?: number;
    pgrstCode?: string;
    code?: string;
    message?: string;
    detail?: string;
    hint?: string;
  };
  if (e.statusCode) {
    return {
      status: e.statusCode,
      body: { code: e.pgrstCode ?? 'PGRST000', message: e.message ?? 'Error', details: e.detail ?? null, hint: e.hint ?? null },
    };
  }
  switch (e.code) {
    case '23505':
      return { status: 409, body: { code: e.code, message: e.message, details: e.detail, hint: e.hint } };
    case '23503':
    case '23502':
    case '22P02':
      return { status: 400, body: { code: e.code, message: e.message, details: e.detail, hint: e.hint } };
    case '42501':
      return { status: 403, body: { code: e.code, message: e.message, details: e.detail, hint: e.hint } };
    case '42P01':
    case '42883':
      return { status: 404, body: { code: e.code, message: e.message, details: e.detail, hint: e.hint } };
    case '57014':
      return { status: 504, body: { code: e.code, message: 'Query canceled due to statement timeout', details: null, hint: null } };
    default:
      return { status: 500, body: { code: e.code ?? 'INTERNAL', message: e.message ?? 'Database error', details: e.detail ?? null, hint: null } };
  }
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => esc(r[h])).join(','));
  }
  return lines.join('\n');
}

function parseRangeHeader(rangeHeader?: string): { offset?: number; limit?: number } {
  if (!rangeHeader) return {};
  const match = rangeHeader.match(/^(\d+)-(\d+)?$/);
  if (!match) return {};
  const start = Number(match[1]);
  const end = match[2] !== undefined ? Number(match[2]) : undefined;
  if (end !== undefined && end < start) return {};
  return {
    offset: start,
    limit: end !== undefined ? end - start + 1 : undefined,
  };
}

export function registerRestRoutes(
  app: FastifyInstance,
  db: DbPoolManager,
  authResolver: ProjectAuthResolver,
  rateLimiter: RateLimiter
): void {
  const schemaCache = new SchemaCache();

  async function withAuthAndRateLimit(req: FastifyRequest, reply: FastifyReply) {
    const ctx = await authResolver.authenticateRequest(req);
    const rl = await rateLimiter.allow(`rest:${ctx.project.id}`, ctx.project.rateLimitRps);
    if (!rl.allowed) {
      reply.header('Retry-After', '1');
      throw Object.assign(new Error('Rate limit exceeded for project'), {
        statusCode: 429,
        pgrstCode: 'PGRST429',
      });
    }
    return ctx;
  }

  // RPC endpoint (POST & GET)
  app.post<{ Params: { fn: string }; Body: Record<string, unknown> }>(
    '/rest/v1/rpc/:fn',
    async (req, reply) => {
      try {
        const ctx = await withAuthAndRateLimit(req, reply);
        const schemaName = (req.headers['accept-profile'] as string) || 'public';
        const fnName = quoteIdent(req.params.fn);
        const args = req.body && typeof req.body === 'object' ? req.body : {};
        const keys = Object.keys(args);
        const params: unknown[] = [];
        const argList = keys
          .map((k) => {
            params.push(args[k]);
            return `${quoteIdent(k)} => $${params.length}`;
          })
          .join(', ');

        const sql = `SELECT * FROM ${quoteIdent(schemaName)}.${fnName}(${argList})`;
        const endTimer = dbQueryDuration.startTimer({ project_ref: ctx.project.ref, operation: 'rpc' });
        const rows = await db.runAsRole(ctx.project, ctx.role, ctx.claims, async (client) => {
          const res = await client.query(sql, params);
          return res.rows;
        });
        endTimer();

        if (req.headers.accept === 'application/vnd.pgrst.object+json') {
          if (rows.length !== 1) {
            return reply.code(406).send({
              code: 'PGRST116',
              message: 'JSON object requested, multiple (or no) rows returned',
            });
          }
          return reply.send(rows[0]);
        }
        return reply.send(rows);
      } catch (err) {
        const mapped = mapPgError(err);
        return reply.code(mapped.status).send(mapped.body);
      }
    }
  );

  // SELECT
  app.get<{ Params: { table: string }; Querystring: Record<string, string | string[] | undefined> }>(
    '/rest/v1/:table',
    async (req, reply) => {
      try {
        const ctx = await withAuthAndRateLimit(req, reply);
        const schemaName = (req.headers['accept-profile'] as string) || 'public';
        const prefer = parsePreferHeader(req.headers.prefer);
        const tableIdent = quoteIdent(req.params.table);
        const endTimer = dbQueryDuration.startTimer({ project_ref: ctx.project.ref, operation: 'select' });

        const result = await db.runAsRole(ctx.project, ctx.role, ctx.claims, async (client) => {
          let schema = await schemaCache.getSchema(client, ctx.project.id, schemaName);
          let table = schema.tables.get(req.params.table);
          if (!table) {
            schemaCache.invalidate(ctx.project.id, schemaName);
            schema = await schemaCache.getSchema(client, ctx.project.id, schemaName);
            table = schema.tables.get(req.params.table);
          }
          if (!table) {
            throw Object.assign(new Error(`Relation '${req.params.table}' does not exist`), {
              statusCode: 404,
              pgrstCode: 'PGRST205',
            });
          }

          const selectParam = typeof req.query.select === 'string' ? req.query.select : undefined;
          const selectList = compileSelectList(selectParam, table, schema, schemaName, 't');

          const params: unknown[] = [];
          const whereSql = compileWhereClause(req.query, params, 't');
          const orderParam = typeof req.query.order === 'string' ? req.query.order : undefined;
          const orderSql = compileOrderClause(orderParam, 't');

          const rangeParsed = parseRangeHeader(req.headers.range as string | undefined);
          const limit =
            typeof req.query.limit === 'string' ? Number(req.query.limit) : rangeParsed.limit;
          const offset =
            typeof req.query.offset === 'string' ? Number(req.query.offset) : rangeParsed.offset;

          let limitSql = '';
          if (limit !== undefined && !Number.isNaN(limit)) {
            params.push(Math.max(0, limit));
            limitSql += ` LIMIT $${params.length}`;
          }
          if (offset !== undefined && !Number.isNaN(offset)) {
            params.push(Math.max(0, offset));
            limitSql += ` OFFSET $${params.length}`;
          }

          const sql = `SELECT ${selectList} FROM ${quoteIdent(schemaName)}.${tableIdent} t ${whereSql} ${orderSql}${limitSql}`;
          const res = await client.query(sql, params);

          let totalCount: number | undefined;
          if (prefer.count === 'exact') {
            const countParams: unknown[] = [];
            const countWhere = compileWhereClause(req.query, countParams, 't');
            const cRes = await client.query(
              `SELECT COUNT(*)::int AS total FROM ${quoteIdent(schemaName)}.${tableIdent} t ${countWhere}`,
              countParams
            );
            totalCount = cRes.rows[0].total;
          }

          return { rows: res.rows, totalCount, offset: offset ?? 0 };
        });
        endTimer();

        if (result.totalCount !== undefined) {
          const endIdx =
            result.rows.length > 0 ? result.offset + result.rows.length - 1 : '*';
          const rangeStr =
            result.rows.length > 0
              ? `${result.offset}-${endIdx}/${result.totalCount}`
              : `*/${result.totalCount}`;
          reply.header('Content-Range', rangeStr);
        }

        if (req.headers.accept === 'application/vnd.pgrst.object+json') {
          if (result.rows.length !== 1) {
            return reply.code(406).send({
              code: 'PGRST116',
              message: 'JSON object requested, multiple (or no) rows returned',
            });
          }
          return reply.send(result.rows[0]);
        }

        if (req.headers.accept === 'text/csv') {
          return reply.type('text/csv; charset=utf-8').send(toCsv(result.rows));
        }

        return reply.send(result.rows);
      } catch (err) {
        const mapped = mapPgError(err);
        return reply.code(mapped.status).send(mapped.body);
      }
    }
  );

  // INSERT / UPSERT
  app.post<{
    Params: { table: string };
    Querystring: Record<string, string | string[] | undefined>;
    Body: Record<string, unknown> | Record<string, unknown>[];
  }>('/rest/v1/:table', async (req, reply) => {
    try {
      const ctx = await withAuthAndRateLimit(req, reply);
      const schemaName = (req.headers['content-profile'] as string) || 'public';
      const prefer = parsePreferHeader(req.headers.prefer);
      const tableIdent = quoteIdent(req.params.table);
      const rowsInput = Array.isArray(req.body) ? req.body : [req.body];

      if (rowsInput.length === 0 || !rowsInput[0]) {
        return reply.code(201).send([]);
      }

      const endTimer = dbQueryDuration.startTimer({ project_ref: ctx.project.ref, operation: 'insert' });
      const rows = await db.runAsRole(ctx.project, ctx.role, ctx.claims, async (client) => {
        let schema = await schemaCache.getSchema(client, ctx.project.id, schemaName);
        let table = schema.tables.get(req.params.table);
        if (!table) {
          schemaCache.invalidate(ctx.project.id, schemaName);
          schema = await schemaCache.getSchema(client, ctx.project.id, schemaName);
          table = schema.tables.get(req.params.table);
        }
        if (!table) {
          throw Object.assign(new Error(`Relation '${req.params.table}' does not exist`), {
            statusCode: 404,
            pgrstCode: 'PGRST205',
          });
        }

        const columns = Array.from(
          new Set(rowsInput.flatMap((r) => Object.keys(r)))
        );
        const quotedCols = columns.map(quoteIdent);
        const params: unknown[] = [];
        const valuesTuples = rowsInput.map((row) => {
          const placeholders = columns.map((col) => {
            if (row[col] === undefined) return 'DEFAULT';
            params.push(row[col]);
            return `$${params.length}`;
          });
          return `(${placeholders.join(', ')})`;
        });

        let conflictSql = '';
        if (prefer.resolution === 'merge-duplicates' || prefer.resolution === 'ignore-duplicates') {
          const onConflictParam =
            typeof req.query.on_conflict === 'string'
              ? req.query.on_conflict.split(',').map((c) => quoteIdent(c.trim()))
              : table.primaryKeys.map(quoteIdent);
          if (onConflictParam.length > 0) {
            if (prefer.resolution === 'ignore-duplicates') {
              conflictSql = ` ON CONFLICT (${onConflictParam.join(', ')}) DO NOTHING`;
            } else {
              const updates = columns
                .filter((c) => !onConflictParam.includes(quoteIdent(c)))
                .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`);
              conflictSql =
                updates.length > 0
                  ? ` ON CONFLICT (${onConflictParam.join(', ')}) DO UPDATE SET ${updates.join(', ')}`
                  : ` ON CONFLICT (${onConflictParam.join(', ')}) DO NOTHING`;
            }
          }
        }

        const returningSql = prefer.returnMode === 'representation' ? ' RETURNING *' : '';
        const sql = `INSERT INTO ${quoteIdent(schemaName)}.${tableIdent} (${quotedCols.join(', ')}) VALUES ${valuesTuples.join(', ')}${conflictSql}${returningSql}`;
        const res = await client.query(sql, params);
        return res.rows;
      });
      endTimer();

      if (prefer.returnMode !== 'representation') {
        return reply.code(201).send();
      }
      if (req.headers.accept === 'application/vnd.pgrst.object+json') {
        return reply.code(201).send(rows[0] ?? null);
      }
      return reply.code(201).send(rows);
    } catch (err) {
      const mapped = mapPgError(err);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  // UPDATE
  app.patch<{
    Params: { table: string };
    Querystring: Record<string, string | string[] | undefined>;
    Body: Record<string, unknown>;
  }>('/rest/v1/:table', async (req, reply) => {
    try {
      const ctx = await withAuthAndRateLimit(req, reply);
      const schemaName = (req.headers['content-profile'] as string) || 'public';
      const prefer = parsePreferHeader(req.headers.prefer);
      const tableIdent = quoteIdent(req.params.table);
      const body = req.body ?? {};
      const keys = Object.keys(body);
      if (keys.length === 0) {
        return reply.code(400).send({ code: 'PGRST100', message: 'Empty update payload' });
      }

      const endTimer = dbQueryDuration.startTimer({ project_ref: ctx.project.ref, operation: 'update' });
      const rows = await db.runAsRole(ctx.project, ctx.role, ctx.claims, async (client) => {
        const params: unknown[] = [];
        const setClauses = keys.map((k) => {
          params.push(body[k]);
          return `${quoteIdent(k)} = $${params.length}`;
        });
        const whereSql = compileWhereClause(req.query, params, 't');
        const returningSql = prefer.returnMode === 'representation' ? ' RETURNING *' : '';
        const sql = `UPDATE ${quoteIdent(schemaName)}.${tableIdent} t SET ${setClauses.join(', ')} ${whereSql}${returningSql}`;
        const res = await client.query(sql, params);
        return res.rows;
      });
      endTimer();

      if (prefer.returnMode !== 'representation') {
        return reply.code(204).send();
      }
      return reply.code(200).send(rows);
    } catch (err) {
      const mapped = mapPgError(err);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  // DELETE
  app.delete<{
    Params: { table: string };
    Querystring: Record<string, string | string[] | undefined>;
  }>('/rest/v1/:table', async (req, reply) => {
    try {
      const ctx = await withAuthAndRateLimit(req, reply);
      const schemaName = (req.headers['content-profile'] as string) || 'public';
      const prefer = parsePreferHeader(req.headers.prefer);
      const tableIdent = quoteIdent(req.params.table);

      const endTimer = dbQueryDuration.startTimer({ project_ref: ctx.project.ref, operation: 'delete' });
      const rows = await db.runAsRole(ctx.project, ctx.role, ctx.claims, async (client) => {
        const params: unknown[] = [];
        const whereSql = compileWhereClause(req.query, params, 't');
        const returningSql = prefer.returnMode === 'representation' ? ' RETURNING *' : '';
        const sql = `DELETE FROM ${quoteIdent(schemaName)}.${tableIdent} t ${whereSql}${returningSql}`;
        const res = await client.query(sql, params);
        return res.rows;
      });
      endTimer();

      if (prefer.returnMode !== 'representation') {
        return reply.code(204).send();
      }
      return reply.code(200).send(rows);
    } catch (err) {
      const mapped = mapPgError(err);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
