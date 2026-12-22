# anything-ecom

Multi-tenant e-commerce website builder and storefront platform built with **Next.js (App Router)**, **Arri RPC**, and a self-hosted **PostgreSQL + PgBouncer + SeaweedFS + Valkey** backend service.

---

## Architecture Overview

| Service / Directory | Role | Default Port |
| --- | --- | --- |
| `frontend/` | Next.js 15 App Router — visual `/studio` editor, public storefronts (`/store/[storeSlug]`), blog, SEO (`sitemap.xml`, `robots.txt`, `llms.txt`), and Next.js API routes | `3002` |
| `backend/` | Arri RPC API layer — exposes typed storefront, catalog, SEO, blog, redirect, domain-resolution, and asset upload RPC procedures | `3001` |
| `backend-service/` | Core multi-tenant BaaS engine (Fastify) — manages platform metadata, tenant schemas, storefront persistence, catalog/blog/SEO/redirect tables, and object storage | `8085` |
| `backend-service/docker/` | Local Docker infrastructure: PostgreSQL, PgBouncer, SeaweedFS (S3-compatible media), and Valkey | `5432` / `6432` / `8333` / `6380` |

### Key Capabilities
- **Multi-Tenant Storefronts:** Each merchant store resolves via `/store/[storeSlug]` or custom domains mapped through `src/middleware.ts`.
- **Visual Storefront Studio (`/studio`):** AST-based page builder with AI editing, template gallery, snapshots/history, catalog, categories, orders, payments, and marketing workspace.
- **Built-in SEO & Blog (`/studio` → Marketing):**
  - Global SEO settings, per-page SEO overrides, canonical URLs, and 301/302 redirect manager with loop detection.
  - Built-in blog powered by TipTap rich-text editor, FAQs, RSS feed (`/store/[storeSlug]/blog/rss.xml`), scheduled publish cron endpoint, and template-matched public styling.
  - Auto-generated JSON-LD (`Organization`, `WebSite`, `Product`, `BlogPosting`, `FAQPage`, `BreadcrumbList`), dynamic `robots.txt`, `sitemap.xml`, `llms.txt`, and GA4 ecommerce tracking.

---

## Local Development Setup

### 1. Start Infrastructure (Docker)
Start PostgreSQL, PgBouncer, SeaweedFS, and Valkey from `backend-service/docker`:
```powershell
docker compose -f backend-service/docker/docker-compose.yml up -d
```

### 2. Configure Environment Variables
Copy the example env files where applicable and adjust secrets/URLs:
- `frontend/.env.example` → `frontend/.env.local`
- `backend/.env.example` → `backend/.env`

### 3. Run the Services (3 Terminals from Repo Root / Service Folders)

1. **Core Platform Service (`8085`)**:
   ```powershell
   pnpm run backend-service
   ```
2. **Arri RPC Backend (`3001`)**:
   ```powershell
   pnpm run backend
   ```
   *(Runs `arri build` via `prestart` before starting `.output/server.mjs`; use `pnpm run backend:dev` for watch mode.)*
3. **Next.js Frontend (`3002`)**:
   ```powershell
   pnpm --dir frontend run dev
   ```

Open:
- **Studio Editor:** `http://localhost:3002/studio`
- **Public Storefront:** `http://localhost:3002/store/demo-store`
- **Templates:** `http://localhost:3002/templates`

---

## Typechecking & Verification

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

## Git Workflow

- **`dev` is the main integration/development branch.**
- Create feature branches off `dev` (e.g. `feat/Marketing`, `feat/editor`).
- Merge completed feature branches into `dev`, pull the latest `dev` before continuing downstream feature work, and keep `.env` / `.env.local` / runtime `.data/` artifacts out of version control.
