export type ServiceMode = 'all' | 'rest' | 'storage' | 'control';

export interface AppConfig {
  mode: ServiceMode;
  host: string;
  port: number;
  publicUrl: string;
  metaDatabaseUrl: string;
  pgHost: string;
  pgPort: number;
  pgUser: string;
  pgPassword: string;
  pgbouncerHost: string;
  pgbouncerPort: number;
  redisUrl: string;
  platformMasterKey: string;
  adminApiToken: string;
  internalServiceSecret: string;
  storageBackend: 's3';
  s3Endpoint: string;
  s3Region: string;
  s3Bucket: string;
  s3AccessKey: string;
  s3SecretKey: string;
  s3ForcePathStyle: boolean;
  defaultMaxDbConnections: number;
  defaultStatementTimeoutMs: number;
  defaultRateLimitRps: number;
  defaultMaxFileSizeBytes: number;
  prometheusUrl: string;
  maxCachedProjectPools: number;
}

function parseMode(raw?: string): ServiceMode {
  if (raw === 'rest' || raw === 'storage' || raw === 'control' || raw === 'all') {
    return raw;
  }
  return 'all';
}

export function loadConfig(): AppConfig {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1];
  const mode = parseMode(modeArg ?? process.env.SERVICE_MODE);

  const defaultPort = mode === 'storage' ? 8081 : mode === 'control' ? 8082 : 8080;

  return {
    mode,
    host: process.env.HOST ?? '0.0.0.0',
    port: Number(process.env.PORT ?? defaultPort),
    publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? defaultPort}`,
    metaDatabaseUrl:
      process.env.META_DATABASE_URL ??
      'postgres://postgres:postgres@127.0.0.1:5432/platform_meta',
    pgHost: process.env.POSTGRES_HOST ?? '127.0.0.1',
    pgPort: Number(process.env.POSTGRES_PORT ?? 5432),
    pgUser: process.env.POSTGRES_USER ?? 'postgres',
    pgPassword: process.env.POSTGRES_PASSWORD ?? 'postgres',
    pgbouncerHost: process.env.PGBOUNCER_HOST ?? '127.0.0.1',
    pgbouncerPort: Number(process.env.PGBOUNCER_PORT ?? 6432),
    redisUrl: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379',
    platformMasterKey:
      process.env.PLATFORM_MASTER_KEY ??
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    adminApiToken: process.env.ADMIN_API_TOKEN ?? 'dev-admin-token-change-in-prod',
    internalServiceSecret: process.env.INTERNAL_SERVICE_SECRET ?? 'dev-internal-secret',
    storageBackend: 's3',
    s3Endpoint: process.env.S3_ENDPOINT ?? 'http://127.0.0.1:8333',
    s3Region: process.env.S3_REGION ?? 'us-east-1',
    s3Bucket: process.env.S3_BUCKET ?? 'baas-objects',
    s3AccessKey: process.env.S3_ACCESS_KEY ?? 'minioadmin',
    s3SecretKey: process.env.S3_SECRET_KEY ?? 'minioadmin',
    s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
    defaultMaxDbConnections: Number(process.env.DEFAULT_MAX_DB_CONNECTIONS ?? 20),
    defaultStatementTimeoutMs: Number(process.env.DEFAULT_STATEMENT_TIMEOUT_MS ?? 8000),
    defaultRateLimitRps: Number(process.env.DEFAULT_RATE_LIMIT_RPS ?? 100),
    defaultMaxFileSizeBytes: Number(process.env.DEFAULT_MAX_FILE_SIZE_BYTES ?? 52428800),
    prometheusUrl: process.env.PROMETHEUS_URL ?? '',
    maxCachedProjectPools: Number(process.env.MAX_CACHED_PROJECT_POOLS ?? 100),
  };
}
