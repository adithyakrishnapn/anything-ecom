import client from 'prom-client';

export const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'baas_node_' });

export const httpRequestsTotal = new client.Counter({
  name: 'baas_http_requests_total',
  help: 'Total HTTP requests processed',
  labelNames: ['service', 'method', 'status', 'project_ref'] as const,
  registers: [register],
});

export const httpRequestDuration = new client.Histogram({
  name: 'baas_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['service', 'method', 'status'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

export const dbQueryDuration = new client.Histogram({
  name: 'baas_db_query_duration_seconds',
  help: 'PostgreSQL query execution duration in seconds',
  labelNames: ['project_ref', 'operation'] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 3],
  registers: [register],
});

export const storageBytesTransferred = new client.Counter({
  name: 'baas_storage_bytes_transferred_total',
  help: 'Total storage bytes uploaded or downloaded',
  labelNames: ['direction', 'project_ref'] as const,
  registers: [register],
});

export const activeProjectPools = new client.Gauge({
  name: 'baas_active_project_pools',
  help: 'Number of active cached project DB pools',
  registers: [register],
});
