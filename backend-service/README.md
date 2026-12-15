# backend-service — Self-Hosted Multi-Tenant Supabase-Compatible BaaS

A production-grade, resource-efficient, multi-tenant Backend-as-a-Service platform providing **PostgREST-compatible Database REST APIs** (`/rest/v1/*`) and **Supabase-compatible S3 Object Storage** (`/storage/v1/*`), engineered for a **24 GB RAM / 1 TB disk / Intel Xeon** Linux server.

## Quick Start (Local Development)

From the workspace root:

```bash
pnpm run backend-service
```

Other workspace scripts:
- `pnpm run backend-service:dev` — Watch mode
- `pnpm run backend-service:typecheck` — TypeScript typecheck
- `pnpm run backend-service:test` — Run automated test suite

## Production Deployment (Linux + Docker)

1. Configure environment secrets:
   ```bash
   cd backend-service/docker
   cp .env.example .env
   # Edit .env with strong POSTGRES_PASSWORD, PLATFORM_MASTER_KEY, ADMIN_API_TOKEN, S3 keys
   ```
2. Start the full stack (Nginx, REST, Storage, Control Plane, PgBouncer, PostgreSQL 17, SeaweedFS, Valkey, Prometheus, Grafana):
   ```bash
   docker compose up -d --build
   ```
3. Apply the `platform_meta` database migration:
   ```bash
   docker exec -i baas-postgres psql -U postgres -d platform_meta < ../migrations/001_platform_meta.sql
   ```
4. Access the Admin Dashboard at `http://<server-ip>/admin` and authenticate with `ADMIN_API_TOKEN`.

## Using with `@supabase/supabase-js` & `supabase_flutter`

Replace the Supabase project URL and `anon` key with the credentials returned by `POST /api/control/projects`:

```ts
import { createClient } from '@supabase/supabase-js';

const supabase = createClient('https://your-domain.com', '<project_anon_jwt>');

const { data, error } = await supabase
  .from('users')
  .select('id, email, orders(id, total)')
  .eq('status', 'active')
  .order('created_at', { ascending: false })
  .limit(20);
```

## Endpoints

- `GET /healthz` — Liveness probe
- `GET /readyz` — Readiness probe (checks `platform_meta` PostgreSQL)
- `GET /metrics` — Prometheus metrics
- `ALL /rest/v1/:table` & `POST /rest/v1/rpc/:fn` — PostgREST-compatible Database API
- `ALL /storage/v1/*` — Supabase Storage-compatible API (streaming uploads/downloads, signed URLs, TUS resumable)
- `GET /admin` & `/api/control/*` — Multi-tenant Control Plane & Admin Dashboard
