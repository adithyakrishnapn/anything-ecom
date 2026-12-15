import type { ProjectSchema, TableSchema } from './schema-cache.ts';

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function quoteIdent(name: string): string {
  if (!IDENT_RE.test(name)) {
    throw Object.assign(new Error(`Invalid SQL identifier: ${name}`), {
      statusCode: 400,
      pgrstCode: 'PGRST100',
    });
  }
  return `"${name}"`;
}

export interface PreferOptions {
  count?: 'exact' | 'planned' | 'estimated';
  returnMode: 'minimal' | 'representation' | 'headers-only';
  resolution?: 'merge-duplicates' | 'ignore-duplicates';
}

export function parsePreferHeader(header?: string | string[]): PreferOptions {
  const opts: PreferOptions = { returnMode: 'minimal' };
  if (!header) return opts;
  const raw = Array.isArray(header) ? header.join(',') : header;
  for (const part of raw.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (trimmed === 'count=exact') opts.count = 'exact';
    else if (trimmed === 'count=planned') opts.count = 'planned';
    else if (trimmed === 'count=estimated') opts.count = 'estimated';
    else if (trimmed === 'return=representation') opts.returnMode = 'representation';
    else if (trimmed === 'return=minimal') opts.returnMode = 'minimal';
    else if (trimmed === 'return=headers-only') opts.returnMode = 'headers-only';
    else if (trimmed === 'resolution=merge-duplicates') opts.resolution = 'merge-duplicates';
    else if (trimmed === 'resolution=ignore-duplicates') opts.resolution = 'ignore-duplicates';
  }
  return opts;
}

export interface CompiledQuery {
  sql: string;
  params: unknown[];
  countSql?: string;
  countParams?: unknown[];
}

function parseJsonColumnExpr(expr: string, tableAlias: string): string {
  // Supports col, col->a->b, col->>a
  const arrowIdx = expr.indexOf('->');
  if (arrowIdx === -1) {
    return `${tableAlias}.${quoteIdent(expr)}`;
  }
  const baseCol = expr.slice(0, arrowIdx);
  let rest = expr.slice(arrowIdx);
  let sql = `${tableAlias}.${quoteIdent(baseCol)}`;
  while (rest.length > 0) {
    const isText = rest.startsWith('->>');
    const op = isText ? '->>' : '->';
    rest = rest.slice(op.length);
    const nextArrow = rest.indexOf('->');
    const key = nextArrow === -1 ? rest : rest.slice(0, nextArrow);
    rest = nextArrow === -1 ? '' : rest.slice(nextArrow);
    if (/^\d+$/.test(key)) {
      sql = `${sql}${op}${key}`;
    } else {
      const safeKey = key.replace(/'/g, "''");
      sql = `${sql}${op}'${safeKey}'`;
    }
  }
  return sql;
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of input) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function compileSelectList(
  selectParam: string | undefined,
  table: TableSchema,
  schema: ProjectSchema,
  schemaName: string,
  tableAlias = 't'
): string {
  if (!selectParam || selectParam.trim() === '*') {
    return `${tableAlias}.*`;
  }

  const items = splitTopLevelCommas(selectParam);
  const projections: string[] = [];

  for (const item of items) {
    if (item === '*') {
      projections.push(`${tableAlias}.*`);
      continue;
    }

    // Embedded resource: e.g. orders(id,total) or alias:orders!inner(id)
    const embedMatch = item.match(/^([a-zA-Z0-9_]+:)?([a-zA-Z0-9_]+)(?:![a-zA-Z0-9_]+)?\((.*)\)$/);
    if (embedMatch) {
      const alias = embedMatch[1] ? embedMatch[1].slice(0, -1) : embedMatch[2];
      const relTableName = embedMatch[2];
      const innerSelect = embedMatch[3];
      const relTable = schema.tables.get(relTableName);
      if (!relTable) {
        throw Object.assign(new Error(`Related resource '${relTableName}' not found`), {
          statusCode: 400,
          pgrstCode: 'PGRST200',
        });
      }

      const outgoing = table.outgoingFks.find((fk) => fk.targetTable === relTableName);
      const incoming = table.incomingFks.find((fk) => fk.sourceTable === relTableName);
      const relAlias = `rel_${alias}`;
      const relProj = compileSelectList(innerSelect, relTable, schema, schemaName, relAlias);

      if (outgoing) {
        // Many-to-one: single object
        projections.push(
          `(SELECT row_to_json(r) FROM (SELECT ${relProj} FROM ${quoteIdent(schemaName)}.${quoteIdent(relTableName)} ${relAlias} WHERE ${relAlias}.${quoteIdent(outgoing.targetColumn)} = ${tableAlias}.${quoteIdent(outgoing.sourceColumn)} LIMIT 1) r) AS ${quoteIdent(alias)}`
        );
      } else if (incoming) {
        // One-to-many: array of objects
        projections.push(
          `COALESCE((SELECT json_agg(r) FROM (SELECT ${relProj} FROM ${quoteIdent(schemaName)}.${quoteIdent(relTableName)} ${relAlias} WHERE ${relAlias}.${quoteIdent(incoming.sourceColumn)} = ${tableAlias}.${quoteIdent(incoming.targetColumn)}) r), '[]'::json) AS ${quoteIdent(alias)}`
        );
      } else {
        throw Object.assign(
          new Error(`Could not find a relationship between '${table.name}' and '${relTableName}'`),
          { statusCode: 400, pgrstCode: 'PGRST200' }
        );
      }
      continue;
    }

    // Column with optional alias: alias:col or col->json
    const colonIdx = item.indexOf(':');
    if (colonIdx !== -1) {
      const alias = item.slice(0, colonIdx).trim();
      const colExpr = item.slice(colonIdx + 1).trim();
      projections.push(`${parseJsonColumnExpr(colExpr, tableAlias)} AS ${quoteIdent(alias)}`);
    } else {
      const colExpr = item.trim();
      if (colExpr.includes('->')) {
        const lastKey = colExpr.split(/->+/).pop() ?? 'val';
        projections.push(`${parseJsonColumnExpr(colExpr, tableAlias)} AS ${quoteIdent(lastKey)}`);
      } else {
        projections.push(parseJsonColumnExpr(colExpr, tableAlias));
      }
    }
  }

  return projections.join(', ');
}

function parseValueLiteral(raw: string): unknown {
  if (raw === 'null') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw !== '' && !Number.isNaN(Number(raw)) && !raw.startsWith('0')) {
    return Number(raw);
  }
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1);
  }
  return raw;
}

function compileFilterCondition(
  colExpr: string,
  filterExpr: string,
  params: unknown[],
  tableAlias = 't'
): string {
  let negated = false;
  let expr = filterExpr;
  if (expr.startsWith('not.')) {
    negated = true;
    expr = expr.slice(4);
  }

  const dotIdx = expr.indexOf('.');
  if (dotIdx === -1) {
    throw Object.assign(new Error(`Invalid filter expression: ${filterExpr}`), {
      statusCode: 400,
      pgrstCode: 'PGRST100',
    });
  }

  const op = expr.slice(0, dotIdx);
  const valRaw = expr.slice(dotIdx + 1);
  const colSql = parseJsonColumnExpr(colExpr, tableAlias);

  const pushParam = (v: unknown): string => {
    params.push(v);
    return `$${params.length}`;
  };

  let cond: string;
  switch (op) {
    case 'eq':
      cond = `${colSql} = ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'neq':
      cond = `${colSql} <> ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'gt':
      cond = `${colSql} > ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'gte':
      cond = `${colSql} >= ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'lt':
      cond = `${colSql} < ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'lte':
      cond = `${colSql} <= ${pushParam(parseValueLiteral(valRaw))}`;
      break;
    case 'like':
      cond = `${colSql} LIKE ${pushParam(valRaw.replace(/\*/g, '%'))}`;
      break;
    case 'ilike':
      cond = `${colSql} ILIKE ${pushParam(valRaw.replace(/\*/g, '%'))}`;
      break;
    case 'is': {
      const lower = valRaw.toLowerCase();
      if (lower === 'null') cond = `${colSql} IS NULL`;
      else if (lower === 'true') cond = `${colSql} IS TRUE`;
      else if (lower === 'false') cond = `${colSql} IS FALSE`;
      else {
        throw Object.assign(new Error(`Invalid IS value: ${valRaw}`), { statusCode: 400 });
      }
      break;
    }
    case 'in': {
      const inner = valRaw.startsWith('(') && valRaw.endsWith(')') ? valRaw.slice(1, -1) : valRaw;
      const items = inner ? splitTopLevelCommas(inner).map(parseValueLiteral) : [];
      if (items.length === 0) {
        cond = 'FALSE';
      } else {
        const placeholders = items.map((i) => pushParam(i)).join(', ');
        cond = `${colSql} IN (${placeholders})`;
      }
      break;
    }
    case 'cs':
      cond = `${colSql} @> ${pushParam(valRaw)}`;
      break;
    case 'cd':
      cond = `${colSql} <@ ${pushParam(valRaw)}`;
      break;
    case 'ov':
      cond = `${colSql} && ${pushParam(valRaw)}`;
      break;
    case 'fts':
      cond = `to_tsvector('english', ${colSql}::text) @@ to_tsquery('english', ${pushParam(valRaw)})`;
      break;
    case 'plfts':
      cond = `to_tsvector('english', ${colSql}::text) @@ plainto_tsquery('english', ${pushParam(valRaw)})`;
      break;
    case 'phfts':
      cond = `to_tsvector('english', ${colSql}::text) @@ phraseto_tsquery('english', ${pushParam(valRaw)})`;
      break;
    case 'wfts':
      cond = `to_tsvector('english', ${colSql}::text) @@ websearch_to_tsquery('english', ${pushParam(valRaw)})`;
      break;
    default:
      throw Object.assign(new Error(`Unsupported filter operator: ${op}`), {
        statusCode: 400,
        pgrstCode: 'PGRST100',
      });
  }

  return negated ? `NOT (${cond})` : cond;
}

function compileLogicalGroup(
  conjunction: 'AND' | 'OR',
  rawGroup: string,
  params: unknown[],
  tableAlias = 't'
): string {
  const inner =
    rawGroup.startsWith('(') && rawGroup.endsWith(')') ? rawGroup.slice(1, -1) : rawGroup;
  const parts = splitTopLevelCommas(inner);
  const clauses: string[] = [];

  for (const part of parts) {
    if (part.startsWith('or(')) {
      clauses.push(compileLogicalGroup('OR', part.slice(2), params, tableAlias));
    } else if (part.startsWith('and(')) {
      clauses.push(compileLogicalGroup('AND', part.slice(3), params, tableAlias));
    } else {
      const firstDot = part.indexOf('.');
      if (firstDot === -1) continue;
      const col = part.slice(0, firstDot);
      const rest = part.slice(firstDot + 1);
      clauses.push(compileFilterCondition(col, rest, params, tableAlias));
    }
  }

  return clauses.length > 0 ? `(${clauses.join(` ${conjunction} `)})` : 'TRUE';
}

export function compileWhereClause(
  query: Record<string, string | string[] | undefined>,
  params: unknown[],
  tableAlias = 't'
): string {
  const reserved = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
  const clauses: string[] = [];

  for (const [key, val] of Object.entries(query)) {
    if (reserved.has(key) || val === undefined) continue;
    const values = Array.isArray(val) ? val : [val];

    for (const v of values) {
      if (key === 'or') {
        clauses.push(compileLogicalGroup('OR', v, params, tableAlias));
      } else if (key === 'and') {
        clauses.push(compileLogicalGroup('AND', v, params, tableAlias));
      } else {
        clauses.push(compileFilterCondition(key, v, params, tableAlias));
      }
    }
  }

  return clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
}

export function compileOrderClause(orderParam?: string, tableAlias = 't'): string {
  if (!orderParam) return '';
  const parts = orderParam.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return '';

  const clauses = parts.map((part) => {
    const segments = part.split('.');
    const col = parseJsonColumnExpr(segments[0], tableAlias);
    const dir = segments[1]?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    const nulls =
      segments[2]?.toLowerCase() === 'nullsfirst'
        ? ' NULLS FIRST'
        : segments[2]?.toLowerCase() === 'nullslast'
          ? ' NULLS LAST'
          : '';
    return `${col} ${dir}${nulls}`;
  });
  return `ORDER BY ${clauses.join(', ')}`;
}
