import type pg from 'pg';

export interface ColumnInfo {
  name: string;
  dataType: string;
  udtName: string;
  isNullable: boolean;
}

export interface ForeignKeyInfo {
  constraintName: string;
  sourceTable: string;
  sourceColumn: string;
  targetTable: string;
  targetColumn: string;
}

export interface TableSchema {
  name: string;
  columns: Map<string, ColumnInfo>;
  primaryKeys: string[];
  outgoingFks: ForeignKeyInfo[];
  incomingFks: ForeignKeyInfo[];
}

export interface ProjectSchema {
  tables: Map<string, TableSchema>;
  loadedAt: number;
}

export class SchemaCache {
  private cache = new Map<string, ProjectSchema>();
  private ttlMs = 60_000;

  invalidate(projectId: string, schemaName = 'public'): void {
    this.cache.delete(`${projectId}:${schemaName}`);
  }

  async getSchema(
    client: pg.PoolClient,
    projectId: string,
    schemaName = 'public'
  ): Promise<ProjectSchema> {
    const key = `${projectId}:${schemaName}`;
    const existing = this.cache.get(key);
    if (existing && Date.now() - existing.loadedAt < this.ttlMs) {
      return existing;
    }

    const colsRes = await client.query(
      `SELECT table_name, column_name, data_type, udt_name, is_nullable
       FROM information_schema.columns
       WHERE table_schema = $1
       ORDER BY table_name, ordinal_position`,
      [schemaName]
    );

    const pkRes = await client.query(
      `SELECT tc.table_name, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = $1`,
      [schemaName]
    );

    const fkRes = await client.query(
      `SELECT
         tc.constraint_name,
         tc.table_name AS source_table,
         kcu.column_name AS source_column,
         ccu.table_name AS target_table,
         ccu.column_name AS target_column
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
       WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = $1`,
      [schemaName]
    );

    const tables = new Map<string, TableSchema>();
    const ensureTable = (name: string): TableSchema => {
      let t = tables.get(name);
      if (!t) {
        t = {
          name,
          columns: new Map(),
          primaryKeys: [],
          outgoingFks: [],
          incomingFks: [],
        };
        tables.set(name, t);
      }
      return t;
    };

    for (const row of colsRes.rows) {
      const t = ensureTable(row.table_name);
      t.columns.set(row.column_name, {
        name: row.column_name,
        dataType: row.data_type,
        udtName: row.udt_name,
        isNullable: row.is_nullable === 'YES',
      });
    }

    for (const row of pkRes.rows) {
      const t = tables.get(row.table_name);
      if (t) t.primaryKeys.push(row.column_name);
    }

    for (const row of fkRes.rows) {
      const fk: ForeignKeyInfo = {
        constraintName: row.constraint_name,
        sourceTable: row.source_table,
        sourceColumn: row.source_column,
        targetTable: row.target_table,
        targetColumn: row.target_column,
      };
      tables.get(fk.sourceTable)?.outgoingFks.push(fk);
      tables.get(fk.targetTable)?.incomingFks.push(fk);
    }

    const schema: ProjectSchema = { tables, loadedAt: Date.now() };
    this.cache.set(key, schema);
    return schema;
  }
}
