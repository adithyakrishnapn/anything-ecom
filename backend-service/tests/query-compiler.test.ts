import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileOrderClause,
  compileSelectList,
  compileWhereClause,
  parsePreferHeader,
} from '../src/rest/query-compiler.ts';
import type { ProjectSchema, TableSchema } from '../src/rest/schema-cache.ts';

function mockSchema(): { schema: ProjectSchema; usersTable: TableSchema } {
  const usersTable: TableSchema = {
    name: 'users',
    columns: new Map([
      ['id', { name: 'id', dataType: 'uuid', udtName: 'uuid', isNullable: false }],
      ['email', { name: 'email', dataType: 'text', udtName: 'text', isNullable: false }],
      ['age', { name: 'age', dataType: 'integer', udtName: 'int4', isNullable: true }],
      ['profile', { name: 'profile', dataType: 'jsonb', udtName: 'jsonb', isNullable: true }],
    ]),
    primaryKeys: ['id'],
    outgoingFks: [],
    incomingFks: [
      {
        constraintName: 'orders_user_id_fkey',
        sourceTable: 'orders',
        sourceColumn: 'user_id',
        targetTable: 'users',
        targetColumn: 'id',
      },
    ],
  };

  const ordersTable: TableSchema = {
    name: 'orders',
    columns: new Map([
      ['id', { name: 'id', dataType: 'uuid', udtName: 'uuid', isNullable: false }],
      ['user_id', { name: 'user_id', dataType: 'uuid', udtName: 'uuid', isNullable: false }],
      ['total', { name: 'total', dataType: 'numeric', udtName: 'numeric', isNullable: false }],
    ]),
    primaryKeys: ['id'],
    outgoingFks: [
      {
        constraintName: 'orders_user_id_fkey',
        sourceTable: 'orders',
        sourceColumn: 'user_id',
        targetTable: 'users',
        targetColumn: 'id',
      },
    ],
    incomingFks: [],
  };

  return {
    usersTable,
    schema: {
      loadedAt: Date.now(),
      tables: new Map([
        ['users', usersTable],
        ['orders', ordersTable],
      ]),
    },
  };
}

test('compileWhereClause handles PostgREST operators and parameterized bindings', () => {
  const params: unknown[] = [];
  const sql = compileWhereClause(
    {
      age: 'gte.18',
      email: 'ilike.*@example.com',
      status: 'in.(active,pending)',
      or: '(age.lt.10,age.gt.65)',
      deleted_at: 'is.null',
    },
    params
  );

  assert.equal(
    sql,
    `WHERE t."age" >= $1 AND t."email" ILIKE $2 AND t."status" IN ($3, $4) AND (t."age" < $5 OR t."age" > $6) AND t."deleted_at" IS NULL`
  );
  assert.deepEqual(params, [18, '%@example.com', 'active', 'pending', 10, 65]);
});

test('compileSelectList supports JSONB operators and embedded one-to-many resources', () => {
  const { schema, usersTable } = mockSchema();
  const selectSql = compileSelectList('id,profile->>theme,orders(id,total)', usersTable, schema, 'public');
  assert.match(selectSql, /t\."id"/);
  assert.match(selectSql, /t\."profile"->>'theme' AS "theme"/);
  assert.match(selectSql, /json_agg\(r\).*FROM "public"\."orders"/);
});

test('compileOrderClause parses multi-column sorting and nulls', () => {
  const order = compileOrderClause('age.desc.nullslast,email.asc');
  assert.equal(order, 'ORDER BY t."age" DESC NULLS LAST, t."email" ASC');
});

test('parsePreferHeader extracts count, return mode, and upsert resolution', () => {
  const opts = parsePreferHeader('count=exact, return=representation, resolution=merge-duplicates');
  assert.equal(opts.count, 'exact');
  assert.equal(opts.returnMode, 'representation');
  assert.equal(opts.resolution, 'merge-duplicates');
});
