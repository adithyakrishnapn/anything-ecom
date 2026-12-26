import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = process.argv[2];
if (arg && arg !== 'backend-service') {
  console.error(`Unknown reset target "${arg}". Usage: pnpm reset backend-service`);
  process.exit(1);
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const serviceDir = path.resolve(scriptDir, '..');
const composeFile = path.join(serviceDir, 'docker', 'docker-compose.yml');
const envFile = path.join(serviceDir, 'docker', '.env');
const migrationFile = path.join(serviceDir, 'migrations', '001_platform_meta.sql');

function readEnvValue(key) {
  if (!fs.existsSync(envFile)) {
    throw new Error(`Missing ${envFile}. Copy .env.example to .env first.`);
  }
  const content = fs.readFileSync(envFile, 'utf8');
  const re = new RegExp(`^${key}=(.+)$`, 'm');
  const match = content.match(re);
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
}

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

const pgPassword = readEnvValue('POSTGRES_PASSWORD');
const pgbPassword = readEnvValue('PGBOUNCER_AUTH_PASSWORD');

// 1. Delete containers, volumes, and orphan networks
run(`docker compose -f "${composeFile}" down -v --remove-orphans`);

// 2. Rebuild images and start fresh containers
run(`docker compose -f "${composeFile}" up -d --build`);

// 3. Apply platform_meta schema
console.log('\n> Applying 001_platform_meta.sql to baas-postgres...');
const sql = fs.readFileSync(migrationFile, 'utf8');
const migrate = spawnSync(
  'docker',
  [
    'exec',
    '-i',
    '-e',
    `PGPASSWORD=${pgPassword}`,
    'baas-postgres',
    'psql',
    '-U',
    'postgres',
    '-d',
    'platform_meta',
  ],
  { input: sql, stdio: ['pipe', 'inherit', 'inherit'] }
);
if (migrate.status !== 0) {
  process.exit(migrate.status ?? 1);
}

// 3b. Sync pgbouncer role password with PGBOUNCER_AUTH_PASSWORD from docker/.env
if (pgbPassword) {
  console.log('\n> Syncing pgbouncer role password...');
  const safePw = pgbPassword.replace(/'/g, "''");
  const syncPgb = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      '-e',
      `PGPASSWORD=${pgPassword}`,
      'baas-postgres',
      'psql',
      '-U',
      'postgres',
      '-d',
      'platform_meta',
    ],
    {
      input: `ALTER ROLE pgbouncer WITH LOGIN PASSWORD '${safePw}';\n`,
      stdio: ['pipe', 'inherit', 'inherit'],
    }
  );
  if (syncPgb.status !== 0) {
    process.exit(syncPgb.status ?? 1);
  }
  run('docker restart baas-pgbouncer');
}

// 4. Restart control-plane so it auto-creates the stores registry table, then reload Nginx
run('docker restart baas-control');
console.log('\n> Waiting for baas-control...');
await new Promise((resolve) => setTimeout(resolve, 2500));
run('docker exec baas-nginx nginx -s reload');

console.log('\nbackend-service reset complete and ready on http://localhost');
