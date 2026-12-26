# anything-ecom

Multi-tenant e-commerce website builder and storefront platform built with **Next.js (App Router)**, **Arri RPC**, **Drizzle ORM**, and a self-hosted **PostgreSQL + PgBouncer + SeaweedFS + Valkey** backend service.

---

## Architecture Overview

The platform uses a clean **control-plane / data-plane** split so additional `backend-service` servers can be added later without changing auth or store ownership tables.

| Service / Directory | Role | Default Port |
| --- | --- | --- |
| `frontend/` | Next.js 15 App Router — `/login`, `/dashboard` (stores), `/dashboard/stores/[storeSlug]/setup` (blank canvas or template picker), visual `/studio` editor, public storefronts (`/store/[storeSlug]`), blog, SEO (`sitemap.xml`, `robots.txt`, `llms.txt`), and Next.js API routes | `3002` |
| `backend/` | Arri RPC API layer — owns auth (`users`) and the store registry (`stores` with `store_ref`, `db_name`, `service_url`) in a separate local PostgreSQL DB (`anythingecom`) managed via **Drizzle ORM**. Also exposes storefront, catalog, SEO, blog, redirect, domain-resolution, and asset upload RPC procedures | `3001` |
| `backend-service/` | Core multi-tenant BaaS data plane (Fastify) — runs in Docker behind Nginx. Provisions an isolated PostgreSQL DB (`proj_<ref>`), scoped keys, storefront tables, and storage bucket per store | `80` (Nginx) |
| `backend-service/docker/` | Docker infrastructure: PostgreSQL (`5433`), PgBouncer (`6432`), SeaweedFS S3 storage (`8333`), Valkey (`6380`), Prometheus, and Grafana | `5433` / `6432` / `8333` / `6380` |

### Database Layout
- **Local PostgreSQL (`anythingecom`, port `5432`) — managed by Drizzle ORM (`backend/src/db/schema.ts`):**
  - `users` — merchant accounts and `scrypt`-hashed passwords
  - `stores` — `user_id`, `store_slug`, `store_name`, `store_ref`, `db_name`, `service_url`, `custom_domain`, `status`
- **Docker PostgreSQL (`baas-postgres`, port `5433`) — managed by `backend-service`:**
  - `platform_meta` — shard-local routing, keys, migrations, and storage metadata (`customers`, `projects`, `stores`, `project_api_keys`, `project_migrations`, `storage_buckets`, `storage_objects`, `storage_multipart_uploads`, `audit_logs`)
  - `proj_<ref>` — one isolated database per store (`pages`, `page_snapshots`, `catalog_categories`, `catalog_products`, `catalog_orders`, `store_config`, `seo_settings`, `page_seo_overrides`, `blog_posts`, `redirects`)

### Key Capabilities
- **Auth & Store Management:** Sign up / sign in (`/login`), manage stores (`/dashboard`), and protect `/studio` with `HttpOnly` signed session cookies (`ae_session`).
- **Store Setup Flow (`/dashboard/stores/[storeSlug]/setup`):** After creating a store, choose **Create from scratch** or pick a storefront template. Selecting a template automatically uploads its images into that store's `storefront-assets` bucket in `backend-service` via `/api/templates/apply` (no Unsplash runtime dependency).
- **Multi-Tenant Storefronts:** Each merchant store resolves via `/store/[storeSlug]` or custom domains mapped through `src/middleware.ts`.
- **Visual Storefront Studio (`/studio`):**
  - AST-based page builder with AI editing, multi-page creation & deletion (`/store/[storeSlug]/[pageSlug]`), `+ Components` palette, and animated canvas/layer-tree drag-and-drop reordering.
  - Custom theme/style & page JSON import (`Import Style` modal and `/templates`), snapshots/history, universal element **Link** inspector, plus catalog, categories, orders, and payments panels.
- **Built-in SEO & Blog (`/studio` → Marketing):**
  - Global SEO settings, per-page SEO overrides, canonical URLs, and 301/302 redirect manager with loop detection.
  - Built-in blog powered by TipTap rich-text editor, FAQs, RSS feed (`/store/[storeSlug]/blog/rss.xml`), scheduled publish cron endpoint, and template-matched public styling.

---

## Commands Reference

### Core Services
```powershell
# Start / rebuild the full Docker backend-service stack (detached mode behind Nginx on http://localhost)
pnpm run backend-service

# Tail backend-service container logs (control-plane, rest-service, storage-service)
pnpm run backend-service:logs

# Stop the Docker backend-service stack
pnpm run backend-service:down

# Run backend-service locally with Node watch mode (requires Docker infra running)
pnpm run backend-service:dev

# Wipe containers/volumes, rebuild, apply 001_platform_meta.sql, sync PgBouncer password, restart control-plane & reload Nginx
pnpm reset backend-service
# (alias)
pnpm run reset:backend-service

# Start Arri RPC backend (port 3001 — prestart runs `arri build`)
pnpm run backend

# Start Arri RPC backend in watch mode
pnpm run backend:dev

# Start Next.js frontend (port 3002)
pnpm --dir frontend run dev
```

### Database Management (Drizzle ORM — `anythingecom`)
Requires `DATABASE_URL` in `backend/.env` (fails fast if missing).

```powershell
# Push schema changes from backend/src/db/schema.ts to anythingecom
pnpm run db:push

# Generate SQL migration files in backend/drizzle/
pnpm run db:generate

# Open Drizzle Studio to browse/edit anythingecom tables
pnpm run db:studio
```

### Typechecking & Tests
```powershell
# Frontend TypeScript check
pnpm --dir frontend typecheck

# Arri backend TypeScript check
pnpm run backend:typecheck

# Core backend-service TypeScript check & tests
pnpm run backend-service:typecheck
pnpm run backend-service:test
```

---

## Local Development Setup

### 1. Configure Environment Variables
Copy the example env files and fill in strong matching secrets (keep `.env` files out of git):
- `backend-service/docker/.env.example` → `backend-service/docker/.env`
- `backend/.env.example` → `backend/.env`
  - Set `DATABASE_URL` to your local PostgreSQL `anythingecom` database (e.g. `postgres://postgres:<password>@127.0.0.1:5432/anythingecom`).
  - Set `BACKEND_SERVICE_URL=http://localhost` and `BACKEND_SERVICE_PUBLIC_URL=http://localhost` when running `backend-service` in Docker.
  - Set `ADMIN_API_TOKEN` to match `backend-service/docker/.env`.
- `frontend/.env.example` → `frontend/.env`
  - Set `NEXT_PUBLIC_ARRI_API_URL=http://localhost:3001` (Arri mounts procedures directly at the root when explicit paths are defined).

### 2. Initialize Databases
```powershell
# Create and initialize the Docker backend-service stack (includes platform_meta migration & PgBouncer password sync)
pnpm reset backend-service

# Push the Drizzle schema to your local anythingecom database
pnpm run db:push
```

### 3. Run Backend & Frontend
```powershell
# Terminal 1 (Arri RPC backend on http://localhost:3001)
pnpm run backend

# Terminal 2 (Next.js frontend on http://localhost:3002)
pnpm --dir frontend run dev
```

### Useful URLs
- **Login / Sign Up:** `http://localhost:3002/login`
- **Stores Dashboard:** `http://localhost:3002/dashboard`
- **Studio Editor:** `http://localhost:3002/studio`
- **Templates:** `http://localhost:3002/templates`
- **Public Storefront:** `http://localhost:3002/store/<storeSlug>`
- **backend-service Admin UI:** `http://localhost/admin` (authenticate with `ADMIN_API_TOKEN`)
- **Nginx Health:** `http://localhost/nginx-health`

---

## Git Workflow

- **`dev` is the main integration/development branch.**
- Create feature branches off `dev` (e.g. `feat/Marketing`, `feat/editor`).
- Merge completed feature branches into `dev`, pull the latest `dev` before continuing downstream feature work, and keep `.env` / `.env.local` / runtime `.data/` artifacts out of version control.
- `frontend/src/lib/arriClient.ts` is auto-generated by `backend/arri.config.ts` whenever `arri build` or `arri dev` runs (configured in `.gitattributes` with `eol=lf` so line endings stay consistent across Windows/Linux).
