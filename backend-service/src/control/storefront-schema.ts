import crypto from 'node:crypto';
import type pg from 'pg';
import type { ProjectDbTarget } from '../lib/db-pool.ts';
import type { DbPoolManager } from '../lib/db-pool.ts';

export const STOREFRONT_SCHEMA_VERSION = 'v001_storefront_schema';
export const STOREFRONT_SCHEMA_NAME = 'Storefront pages, catalog, marketing, SEO, blog, and redirects';

export const STOREFRONT_TENANT_SQL = `
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  page_slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT 'Storefront',
  tree_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS page_snapshots (
  id TEXT PRIMARY KEY,
  page_slug TEXT NOT NULL,
  session_id TEXT NOT NULL DEFAULT 'default',
  source TEXT NOT NULL DEFAULT 'save',
  summary TEXT NOT NULL DEFAULT '',
  tree_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_page_snapshots_slug_time ON page_snapshots(page_slug, created_at DESC);

CREATE TABLE IF NOT EXISTS catalog_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog_products (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'General',
  image TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  customer TEXT NOT NULL,
  email TEXT NOT NULL,
  items_count INTEGER NOT NULL DEFAULT 1,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS store_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  payments JSONB NOT NULL DEFAULT '{}'::jsonb,
  marketing JSONB NOT NULL DEFAULT '{}'::jsonb,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seo_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  site_name TEXT NOT NULL,
  title_template TEXT NOT NULL DEFAULT '%s',
  default_description TEXT NOT NULL DEFAULT '',
  default_og_image TEXT NOT NULL DEFAULT '',
  twitter_handle TEXT NOT NULL DEFAULT '',
  organization_name TEXT NOT NULL DEFAULT '',
  organization_logo TEXT NOT NULL DEFAULT '',
  organization_email TEXT NOT NULL DEFAULT '',
  organization_phone TEXT NOT NULL DEFAULT '',
  same_as JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_site_verification TEXT NOT NULL DEFAULT '',
  ga4_measurement_id TEXT NOT NULL DEFAULT '',
  custom_domain TEXT NOT NULL DEFAULT '',
  llms_intro_text TEXT NOT NULL DEFAULT '',
  ai_crawlers JSONB NOT NULL DEFAULT '{"gptBot":true,"claudeBot":true,"perplexityBot":true,"googleExtended":true,"ccBot":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS page_seo_overrides (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_key TEXT NOT NULL,
  meta_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  canonical_override TEXT NOT NULL DEFAULT '',
  noindex BOOLEAN NOT NULL DEFAULT FALSE,
  nofollow BOOLEAN NOT NULL DEFAULT FALSE,
  og_image TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (target_type, target_key)
);

CREATE TABLE IF NOT EXISTS blog_posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL DEFAULT '<p></p>',
  cover_image TEXT NOT NULL DEFAULT '',
  cover_alt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  author TEXT NOT NULL DEFAULT 'Editorial Team',
  category TEXT NOT NULL DEFAULT 'General',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  canonical_override TEXT NOT NULL DEFAULT '',
  noindex BOOLEAN NOT NULL DEFAULT FALSE,
  nofollow BOOLEAN NOT NULL DEFAULT FALSE,
  og_image TEXT NOT NULL DEFAULT '',
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_product_handles JSONB NOT NULL DEFAULT '[]'::jsonb,
  reading_time_minutes INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_status_pub ON blog_posts(status, published_at DESC);

CREATE TABLE IF NOT EXISTS redirects (
  id TEXT PRIMARY KEY,
  from_path TEXT NOT NULL UNIQUE,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

export async function ensurePlatformStoresTable(meta: pg.Pool): Promise<void> {
  await meta.query(`
    CREATE TABLE IF NOT EXISTS stores (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      store_slug TEXT NOT NULL UNIQUE,
      customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      project_ref TEXT NOT NULL UNIQUE,
      custom_domain TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'deleted')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_stores_slug ON stores(store_slug);
    CREATE INDEX IF NOT EXISTS idx_stores_domain ON stores(custom_domain);
    CREATE INDEX IF NOT EXISTS idx_stores_customer ON stores(customer_id);
  `);
}

export async function applyStorefrontSchema(
  db: DbPoolManager,
  target: ProjectDbTarget
): Promise<boolean> {
  const meta = db.getMetaPool();
  const existing = await meta.query(
    `SELECT 1 FROM project_migrations WHERE project_id = $1 AND version = $2`,
    [target.id, STOREFRONT_SCHEMA_VERSION]
  );
  if ((existing.rowCount ?? 0) > 0) {
    return false;
  }

  const pool = db.getProjectPool(target);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL lock_timeout = '5000ms'`);
    await client.query(STOREFRONT_TENANT_SQL);
    await client.query(`
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
    `);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  const checksum = crypto.createHash('sha256').update(STOREFRONT_TENANT_SQL).digest('hex');
  await meta.query(
    `INSERT INTO project_migrations (project_id, version, name, checksum)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (project_id, version) DO NOTHING`,
    [target.id, STOREFRONT_SCHEMA_VERSION, STOREFRONT_SCHEMA_NAME, checksum]
  );

  // Ensure default public asset bucket exists for this project
  await meta.query(
    `INSERT INTO storage_buckets (project_id, name, public)
     VALUES ($1, 'storefront-assets', true)
     ON CONFLICT (project_id, name) DO NOTHING`,
    [target.id]
  );

  return true;
}
