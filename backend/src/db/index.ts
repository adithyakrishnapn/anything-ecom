import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

function readLocalEnvFile(): Record<string, string> {
  const result: Record<string, string> = {};
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  for (const candidate of [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "backend", ".env"),
    path.resolve(moduleDir, "../.env"),
    path.resolve(moduleDir, "../../.env"),
  ]) {
    try {
      const raw = fs.readFileSync(candidate, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (key && !(key in result)) result[key] = val;
      }
      break;
    } catch {
      // try next path
    }
  }
  return result;
}

const fileEnv = readLocalEnvFile();

const resolvedDatabaseUrl = process.env.DATABASE_URL || fileEnv.DATABASE_URL;
if (!resolvedDatabaseUrl) {
  throw new Error(
    "Missing required environment variable DATABASE_URL (expected in process.env or backend/.env)"
  );
}

export const DATABASE_URL: string = resolvedDatabaseUrl;

export const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
});

export const db = drizzle(pool, { schema });
export { schema };
