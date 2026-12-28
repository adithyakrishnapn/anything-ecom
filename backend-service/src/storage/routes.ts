import crypto from 'node:crypto';
import { Transform } from 'node:stream';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config.ts';
import type { ProjectAuthResolver } from '../lib/auth.ts';
import { signUrlToken, verifyUrlToken } from '../lib/crypto.ts';
import type { DbPoolManager } from '../lib/db-pool.ts';
import { log } from '../lib/logger.ts';
import { storageBytesTransferred } from '../lib/metrics.ts';
import type { RateLimiter } from '../lib/rate-limiter.ts';
import type { ObjectStore } from './object-store.ts';

function isMimeAllowed(mime: string, allowed: string[] | null): boolean {
  if (!allowed || allowed.length === 0) return true;
  return allowed.some((pattern) => {
    if (pattern === '*/*' || pattern === mime) return true;
    if (pattern.endsWith('/*')) {
      return mime.startsWith(pattern.slice(0, -1));
    }
    return false;
  });
}

function createSizeLimitedStream(maxBytes: number): Transform {
  let seen = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      seen += chunk.length;
      if (seen > maxBytes) {
        callback(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        return;
      }
      callback(null, chunk);
    },
  });
}

export function registerStorageRoutes(
  app: FastifyInstance,
  db: DbPoolManager,
  config: AppConfig,
  authResolver: ProjectAuthResolver,
  rateLimiter: RateLimiter,
  store: ObjectStore
): NodeJS.Timeout {
  const meta = db.getMetaPool();

  async function requireStorageAuth(req: FastifyRequest, reply: FastifyReply) {
    const ctx = await authResolver.authenticateRequest(req);
    const rl = await rateLimiter.allow(`storage:${ctx.project.id}`, ctx.project.rateLimitRps);
    if (!rl.allowed) {
      reply.header('Retry-After', '1');
      throw Object.assign(new Error('Rate limit exceeded'), { statusCode: 429 });
    }
    return ctx;
  }

  // ===========================================================================
  // Bucket Management
  // ===========================================================================

  app.post<{
    Body: {
      id?: string;
      name: string;
      public?: boolean;
      file_size_limit?: number | null;
      allowed_mime_types?: string[] | null;
    };
  }>('/storage/v1/bucket', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const name = req.body?.name ?? req.body?.id;
    if (!name) return reply.code(400).send({ error: 'Bucket name is required' });

    const res = await meta.query(
      `INSERT INTO storage_buckets (project_id, name, public, file_size_limit, allowed_mime_types)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (project_id, name) DO NOTHING
       RETURNING id, name, public, file_size_limit, allowed_mime_types, created_at, updated_at`,
      [
        ctx.project.id,
        name,
        Boolean(req.body?.public),
        req.body?.file_size_limit ?? null,
        req.body?.allowed_mime_types ?? null,
      ]
    );
    if (res.rowCount === 0) {
      return reply.code(409).send({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
    }
    return reply.code(200).send({ name: res.rows[0].name });
  });

  app.get('/storage/v1/bucket', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const res = await meta.query(
      `SELECT id, name, public, file_size_limit, allowed_mime_types, created_at, updated_at
       FROM storage_buckets WHERE project_id = $1 ORDER BY name`,
      [ctx.project.id]
    );
    return res.rows;
  });

  app.get<{ Params: { id: string } }>('/storage/v1/bucket/:id', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const res = await meta.query(
      `SELECT id, name, public, file_size_limit, allowed_mime_types, created_at, updated_at
       FROM storage_buckets WHERE project_id = $1 AND name = $2`,
      [ctx.project.id, req.params.id]
    );
    if (res.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });
    return res.rows[0];
  });

  app.put<{
    Params: { id: string };
    Body: { public?: boolean; file_size_limit?: number | null; allowed_mime_types?: string[] | null };
  }>('/storage/v1/bucket/:id', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const res = await meta.query(
      `UPDATE storage_buckets
       SET public = COALESCE($3, public),
           file_size_limit = COALESCE($4, file_size_limit),
           allowed_mime_types = COALESCE($5, allowed_mime_types),
           updated_at = now()
       WHERE project_id = $1 AND name = $2
       RETURNING name`,
      [
        ctx.project.id,
        req.params.id,
        req.body?.public ?? null,
        req.body?.file_size_limit ?? null,
        req.body?.allowed_mime_types ?? null,
      ]
    );
    if (res.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });
    return { message: 'Successfully updated' };
  });

  app.post<{ Params: { id: string } }>('/storage/v1/bucket/:id/empty', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const bRes = await meta.query(
      `SELECT id FROM storage_buckets WHERE project_id = $1 AND name = $2`,
      [ctx.project.id, req.params.id]
    );
    if (bRes.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });
    await meta.query(
      `UPDATE storage_objects SET status = 'deleted', updated_at = now() WHERE bucket_id = $1 AND status = 'active'`,
      [bRes.rows[0].id]
    );
    return { message: 'Successfully emptied' };
  });

  app.delete<{ Params: { id: string } }>('/storage/v1/bucket/:id', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const bRes = await meta.query(
      `SELECT b.id, COUNT(o.id) FILTER (WHERE o.status = 'active')::int AS obj_count
       FROM storage_buckets b
       LEFT JOIN storage_objects o ON o.bucket_id = b.id
       WHERE b.project_id = $1 AND b.name = $2
       GROUP BY b.id`,
      [ctx.project.id, req.params.id]
    );
    if (bRes.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });
    if (bRes.rows[0].obj_count > 0) {
      return reply.code(400).send({ error: 'Bucket must be empty before deletion' });
    }
    await meta.query(`DELETE FROM storage_buckets WHERE id = $1`, [bRes.rows[0].id]);
    return { message: 'Successfully deleted' };
  });

  // ===========================================================================
  // Streaming Object Upload & Replace (Zero full-file RAM buffering)
  // ===========================================================================

  app.register(async (streamScope) => {
    // Pass raw stream directly without buffering into memory
    streamScope.addContentTypeParser('*', (_req, payload, done) => {
      done(null, payload);
    });

    const handleUpload = async (
      req: FastifyRequest<{ Params: { bucket: string; '*': string } }>,
      reply: FastifyReply,
      isUpdate: boolean
    ) => {
      const ctx = await requireStorageAuth(req, reply);
      const bucketName = req.params.bucket;
      const objectName = req.params['*'];
      if (!objectName) return reply.code(400).send({ error: 'Object path is required' });

      const bRes = await meta.query(
        `SELECT id, file_size_limit, allowed_mime_types FROM storage_buckets WHERE project_id = $1 AND name = $2`,
        [ctx.project.id, bucketName]
      );
      if (bRes.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });
      const bucket = bRes.rows[0];

      const mimeType = (req.headers['content-type'] as string)?.split(';')[0]?.trim() || 'application/octet-stream';
      if (!isMimeAllowed(mimeType, bucket.allowed_mime_types)) {
        return reply.code(415).send({ error: `MIME type ${mimeType} is not allowed in this bucket` });
      }

      const maxBytes = Number(bucket.file_size_limit ?? ctx.project.maxFileSizeBytes);
      const contentLength = req.headers['content-length'] ? Number(req.headers['content-length']) : undefined;
      if (contentLength && contentLength > maxBytes) {
        return reply.code(413).send({ error: `File exceeds limit of ${maxBytes} bytes` });
      }

      const upsert = isUpdate || req.headers['x-upsert'] === 'true';
      const version = crypto.randomUUID();
      const s3Key = `${ctx.project.id}/${bucket.id}/${crypto.randomUUID()}/${version}`;

      const existing = await meta.query(
        `SELECT id, s3_key FROM storage_objects WHERE bucket_id = $1 AND name = $2 AND status = 'active'`,
        [bucket.id, objectName]
      );
      if ((existing.rowCount ?? 0) > 0 && !upsert) {
        return reply.code(409).send({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
      }

      // Insert pending metadata first so orphan cleanup can sweep if upload aborts
      const pending = await meta.query(
        `INSERT INTO storage_objects (project_id, bucket_id, name, s3_key, version, mime_type, owner_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
         ON CONFLICT (bucket_id, name) DO UPDATE
           SET s3_key = EXCLUDED.s3_key,
               version = EXCLUDED.version,
               mime_type = EXCLUDED.mime_type,
               status = 'active',
               updated_at = now()
         RETURNING id`,
        [ctx.project.id, bucket.id, objectName, s3Key, version, mimeType, ctx.userId ?? null]
      );

      const limiter = createSizeLimitedStream(maxBytes);
      const rawStream = req.raw.pipe(limiter);
      const putRes = await store.putStream(s3Key, rawStream, mimeType, contentLength);

      await meta.query(
        `UPDATE storage_objects SET size_bytes = $2, etag = $3, status = 'active', updated_at = now() WHERE id = $1`,
        [pending.rows[0].id, putRes.sizeBytes, putRes.etag]
      );

      storageBytesTransferred.inc({ direction: 'upload', project_ref: ctx.project.ref }, putRes.sizeBytes);

      return reply.code(200).send({
        Key: `${bucketName}/${objectName}`,
        Id: pending.rows[0].id,
      });
    };

    streamScope.post<{ Params: { bucket: string; '*': string } }>(
      '/storage/v1/object/:bucket/*',
      (req, reply) => handleUpload(req, reply, false)
    );

    streamScope.put<{ Params: { bucket: string; '*': string } }>(
      '/storage/v1/object/:bucket/*',
      (req, reply) => handleUpload(req, reply, true)
    );

    // TUS Resumable chunk upload
    streamScope.patch<{ Params: { id: string } }>(
      '/storage/v1/upload/resumable/:id',
      async (req, reply) => {
        const ctx = await requireStorageAuth(req, reply);
        const upRes = await meta.query(
          `SELECT * FROM storage_multipart_uploads WHERE upload_id = $1 AND project_id = $2`,
          [req.params.id, ctx.project.id]
        );
        if (upRes.rowCount === 0) return reply.code(404).send({ error: 'Upload not found' });
        const up = upRes.rows[0];

        const chunks: Buffer[] = [];
        for await (const chunk of req.raw) {
          chunks.push(chunk as Buffer);
        }
        const buf = Buffer.concat(chunks);
        const parts: { partNumber: number; etag: string }[] = Array.isArray(up.parts) ? up.parts : [];
        const partNumber = parts.length + 1;
        const etag = await store.uploadPart(up.s3_key, up.s3_upload_id, partNumber, buf);
        parts.push({ partNumber, etag });

        const newOffset = Number(up.offset_bytes) + buf.length;
        if (newOffset >= Number(up.total_size)) {
          await store.completeMultipart(up.s3_key, up.s3_upload_id, parts);
          await meta.query(
            `INSERT INTO storage_objects (project_id, bucket_id, name, s3_key, mime_type, size_bytes, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'active')
             ON CONFLICT (bucket_id, name) DO UPDATE
               SET s3_key = EXCLUDED.s3_key, size_bytes = EXCLUDED.size_bytes, status = 'active', updated_at = now()`,
            [ctx.project.id, up.bucket_id, up.object_name, up.s3_key, up.mime_type, newOffset]
          );
          await meta.query(`DELETE FROM storage_multipart_uploads WHERE upload_id = $1`, [up.upload_id]);
        } else {
          await meta.query(
            `UPDATE storage_multipart_uploads SET offset_bytes = $2, parts = $3::jsonb WHERE upload_id = $1`,
            [up.upload_id, newOffset, JSON.stringify(parts)]
          );
        }

        reply.header('Tus-Resumable', '1.0.0');
        reply.header('Upload-Offset', String(newOffset));
        return reply.code(204).send();
      }
    );
  });

  // TUS Resumable init
  app.post('/storage/v1/upload/resumable', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const totalSize = Number(req.headers['upload-length'] ?? 0);
    const metaHeader = String(req.headers['upload-metadata'] ?? '');
    const parsedMeta: Record<string, string> = {};
    for (const kv of metaHeader.split(',')) {
      const [k, v] = kv.trim().split(' ');
      if (k && v) parsedMeta[k] = Buffer.from(v, 'base64').toString('utf8');
    }
    const bucketName = parsedMeta.bucketName;
    const objectName = parsedMeta.objectName;
    const mimeType = parsedMeta.contentType || 'application/octet-stream';
    if (!bucketName || !objectName) {
      return reply.code(400).send({ error: 'Upload-Metadata must include bucketName and objectName' });
    }

    const bRes = await meta.query(
      `SELECT id FROM storage_buckets WHERE project_id = $1 AND name = $2`,
      [ctx.project.id, bucketName]
    );
    if (bRes.rowCount === 0) return reply.code(404).send({ error: 'Bucket not found' });

    const uploadId = crypto.randomUUID();
    const s3Key = `${ctx.project.id}/${bRes.rows[0].id}/${crypto.randomUUID()}/resumable`;
    const s3UploadId = await store.initMultipart(s3Key, mimeType);

    await meta.query(
      `INSERT INTO storage_multipart_uploads (upload_id, project_id, bucket_id, object_name, s3_key, s3_upload_id, mime_type, total_size, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + interval '24 hours')`,
      [uploadId, ctx.project.id, bRes.rows[0].id, objectName, s3Key, s3UploadId, mimeType, totalSize]
    );

    reply.header('Tus-Resumable', '1.0.0');
    reply.header('Location', `${config.publicUrl}/storage/v1/upload/resumable/${uploadId}`);
    return reply.code(201).send();
  });

  // ===========================================================================
  // Downloads (Authenticated, Public, Signed URLs) with HTTP Range Support
  // ===========================================================================

  async function streamDownload(
    reply: FastifyReply,
    projectId: string,
    projectRef: string,
    bucketName: string,
    objectName: string,
    rangeHeader?: string,
    requirePublic = false
  ) {
    const res = await meta.query(
      `SELECT o.s3_key, o.mime_type, o.size_bytes, o.etag, b.public
       FROM storage_objects o
       JOIN storage_buckets b ON b.id = o.bucket_id
       WHERE o.project_id = $1 AND b.name = $2 AND o.name = $3 AND o.status = 'active'`,
      [projectId, bucketName, objectName]
    );
    if (res.rowCount === 0) return reply.code(404).send({ error: 'Object not found' });
    const obj = res.rows[0];
    if (requirePublic && !obj.public) {
      return reply.code(403).send({ error: 'Bucket is not public' });
    }

    const got = await store.getStream(obj.s3_key, rangeHeader);
    reply.header('Content-Type', obj.mime_type);
    reply.header('Accept-Ranges', 'bytes');
    if (got.etag || obj.etag) reply.header('ETag', `"${got.etag || obj.etag}"`);
    if (got.contentLength !== undefined) reply.header('Content-Length', String(got.contentLength));
    if (got.contentRange) {
      reply.header('Content-Range', got.contentRange);
      reply.code(206);
    }

    storageBytesTransferred.inc(
      { direction: 'download', project_ref: projectRef },
      got.contentLength ?? Number(obj.size_bytes)
    );
    return reply.send(got.stream);
  }

  app.get<{ Params: { bucket: string; '*': string }; Querystring: { store_ref?: string; project_ref?: string } }>(
    '/storage/v1/object/public/:bucket/*',
    async (req, reply) => {
      const ref =
        (typeof req.query.store_ref === 'string' && req.query.store_ref.trim()) ||
        (typeof req.query.project_ref === 'string' && req.query.project_ref.trim()) ||
        authResolver.extractProjectRef(req);
      if (!ref) return reply.code(400).send({ error: 'Missing project reference' });
      const project = await authResolver.resolveProjectByRef(ref);
      if (!project) return reply.code(404).send({ error: 'Project not found' });
      return streamDownload(
        reply,
        project.id,
        project.ref,
        req.params.bucket,
        req.params['*'],
        req.headers.range as string | undefined,
        true
      );
    }
  );

  app.get<{ Params: { bucket: string; '*': string }; Querystring: { token?: string } }>(
    '/storage/v1/object/sign/:bucket/*',
    async (req, reply) => {
      if (req.query.token) {
        const claims = verifyUrlToken(req.query.token, config.platformMasterKey);
        if (!claims || claims.bucket !== req.params.bucket || claims.path !== req.params['*']) {
          return reply.code(403).send({ error: 'Invalid or expired signed URL token' });
        }
        return streamDownload(
          reply,
          claims.projectId,
          'signed',
          claims.bucket,
          claims.path,
          req.headers.range as string | undefined,
          false
        );
      }

      // Generate signed URL when called authenticated without ?token=
      const ctx = await requireStorageAuth(req, reply);
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const token = signUrlToken(
        { projectId: ctx.project.id, bucket: req.params.bucket, path: req.params['*'], exp },
        config.platformMasterKey
      );
      return {
        signedURL: `/object/sign/${req.params.bucket}/${req.params['*']}?token=${token}`,
      };
    }
  );

  app.post<{
    Params: { bucket: string; '*': string };
    Body: { expiresIn?: number };
  }>('/storage/v1/object/sign/:bucket/*', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const expiresIn = Math.max(1, Math.min(Number(req.body?.expiresIn ?? 3600), 604800));
    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    const token = signUrlToken(
      { projectId: ctx.project.id, bucket: req.params.bucket, path: req.params['*'], exp },
      config.platformMasterKey
    );
    return {
      signedURL: `/object/sign/${req.params.bucket}/${req.params['*']}?token=${token}`,
    };
  });

  app.get<{ Params: { bucket: string; '*': string } }>(
    '/storage/v1/object/:bucket/*',
    async (req, reply) => {
      const ctx = await requireStorageAuth(req, reply);
      return streamDownload(
        reply,
        ctx.project.id,
        ctx.project.ref,
        req.params.bucket,
        req.params['*'],
        req.headers.range as string | undefined,
        false
      );
    }
  );

  // ===========================================================================
  // List, Remove, Move, Copy
  // ===========================================================================

  app.post<{
    Params: { bucket: string };
    Body: { prefix?: string; limit?: number; offset?: number; search?: string };
  }>('/storage/v1/object/list/:bucket', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const prefix = req.body?.prefix ?? '';
    const limit = Math.min(Number(req.body?.limit ?? 100), 1000);
    const offset = Math.max(Number(req.body?.offset ?? 0), 0);
    const search = req.body?.search ? `%${req.body.search}%` : '%';

    const res = await meta.query(
      `SELECT o.id, o.name, o.created_at, o.updated_at,
              jsonb_build_object('size', o.size_bytes, 'mimetype', o.mime_type, 'eTag', o.etag) AS metadata
       FROM storage_objects o
       JOIN storage_buckets b ON b.id = o.bucket_id
       WHERE o.project_id = $1 AND b.name = $2 AND o.status = 'active'
         AND o.name LIKE $3 AND o.name LIKE $4
       ORDER BY o.name ASC
       LIMIT $5 OFFSET $6`,
      [ctx.project.id, req.params.bucket, `${prefix}%`, search, limit, offset]
    );
    return res.rows;
  });

  app.delete<{ Params: { bucket: string }; Body: { prefixes: string[] } }>(
    '/storage/v1/object/:bucket',
    async (req, reply) => {
      const ctx = await requireStorageAuth(req, reply);
      const prefixes = req.body?.prefixes ?? [];
      if (!Array.isArray(prefixes) || prefixes.length === 0) {
        return reply.code(400).send({ error: 'prefixes array is required' });
      }
      const res = await meta.query(
        `UPDATE storage_objects o
         SET status = 'deleted', updated_at = now()
         FROM storage_buckets b
         WHERE o.bucket_id = b.id AND o.project_id = $1 AND b.name = $2
           AND o.name = ANY($3::text[]) AND o.status = 'active'
         RETURNING o.name, o.id`,
        [ctx.project.id, req.params.bucket, prefixes]
      );
      return res.rows;
    }
  );

  app.post<{
    Body: { bucketId: string; sourceKey: string; destinationKey: string };
  }>('/storage/v1/object/move', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const { bucketId, sourceKey, destinationKey } = req.body ?? {};
    const res = await meta.query(
      `UPDATE storage_objects o
       SET name = $4, updated_at = now()
       FROM storage_buckets b
       WHERE o.bucket_id = b.id AND o.project_id = $1 AND b.name = $2
         AND o.name = $3 AND o.status = 'active'
       RETURNING o.id`,
      [ctx.project.id, bucketId, sourceKey, destinationKey]
    );
    if (res.rowCount === 0) return reply.code(404).send({ error: 'Source object not found' });
    return { message: 'Successfully moved' };
  });

  app.post<{
    Body: { bucketId: string; sourceKey: string; destinationKey: string };
  }>('/storage/v1/object/copy', async (req, reply) => {
    const ctx = await requireStorageAuth(req, reply);
    const { bucketId, sourceKey, destinationKey } = req.body ?? {};
    const src = await meta.query(
      `SELECT o.* FROM storage_objects o
       JOIN storage_buckets b ON b.id = o.bucket_id
       WHERE o.project_id = $1 AND b.name = $2 AND o.name = $3 AND o.status = 'active'`,
      [ctx.project.id, bucketId, sourceKey]
    );
    if (src.rowCount === 0) return reply.code(404).send({ error: 'Source object not found' });
    const row = src.rows[0];
    const destS3Key = `${ctx.project.id}/${row.bucket_id}/${crypto.randomUUID()}/copy`;
    await store.copyObject(row.s3_key, destS3Key);

    await meta.query(
      `INSERT INTO storage_objects (project_id, bucket_id, name, s3_key, mime_type, size_bytes, etag, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       ON CONFLICT (bucket_id, name) DO UPDATE SET s3_key = EXCLUDED.s3_key, updated_at = now()`,
      [ctx.project.id, row.bucket_id, destinationKey, destS3Key, row.mime_type, row.size_bytes, row.etag]
    );
    return { Key: `${bucketId}/${destinationKey}` };
  });

  // ===========================================================================
  // Background Orphan Cleanup Worker (every 10 minutes)
  // ===========================================================================
  return setInterval(async () => {
    try {
      const orphans = await meta.query(
        `SELECT id, s3_key FROM storage_objects
         WHERE status IN ('deleted', 'pending') AND updated_at < now() - interval '1 hour'
         LIMIT 100`
      );
      for (const row of orphans.rows) {
        await store.deleteObject(row.s3_key).catch(() => {});
        await meta.query(`DELETE FROM storage_objects WHERE id = $1`, [row.id]);
      }
      if ((orphans.rowCount ?? 0) > 0) {
        log('info', 'Cleaned up orphaned storage objects', { count: orphans.rowCount });
      }
    } catch (err) {
      log('warn', 'Orphan storage cleanup skipped', { error: (err as Error).message });
    }
  }, 10 * 60 * 1000);
}
