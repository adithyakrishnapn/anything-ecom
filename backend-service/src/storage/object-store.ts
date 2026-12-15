import crypto from 'node:crypto';
import type { Readable } from 'node:stream';
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateBucketCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import type { AppConfig } from '../config.ts';

export interface PutObjectResult {
  etag: string;
  sizeBytes: number;
}

export interface GetObjectResult {
  stream: Readable;
  contentLength?: number;
  contentRange?: string;
  etag?: string;
}

export interface ObjectStore {
  ensureBucket(): Promise<void>;
  putStream(key: string, stream: Readable, contentType: string, contentLength?: number): Promise<PutObjectResult>;
  getStream(key: string, range?: string): Promise<GetObjectResult>;
  deleteObject(key: string): Promise<void>;
  copyObject(sourceKey: string, destKey: string): Promise<void>;
  initMultipart(key: string, contentType: string): Promise<string>;
  uploadPart(key: string, uploadId: string, partNumber: number, body: Buffer): Promise<string>;
  completeMultipart(key: string, uploadId: string, parts: { partNumber: number; etag: string }[]): Promise<void>;
  abortMultipart(key: string, uploadId: string): Promise<void>;
}

export class S3ObjectStore implements ObjectStore {
  private client: S3Client;
  private bucket: string;

  constructor(config: AppConfig) {
    this.bucket = config.s3Bucket;
    this.client = new S3Client({
      region: config.s3Region,
      endpoint: config.s3Endpoint,
      forcePathStyle: config.s3ForcePathStyle,
      credentials: {
        accessKeyId: config.s3AccessKey,
        secretAccessKey: config.s3SecretKey,
      },
    });
  }

  async ensureBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if (status === 404) {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        return;
      }
      throw new Error(
        `S3/SeaweedFS unreachable at ${this.bucket} (${(err as Error).message})`
      );
    }
  }

  async putStream(
    key: string,
    stream: Readable,
    contentType: string,
    contentLength?: number
  ): Promise<PutObjectResult> {
    let bytes = 0;
    stream.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
    });

    const res = await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: stream,
        ContentType: contentType,
        ContentLength: contentLength,
      })
    );

    return {
      etag: (res.ETag ?? '').replace(/"/g, ''),
      sizeBytes: contentLength ?? bytes,
    };
  }

  async getStream(key: string, range?: string): Promise<GetObjectResult> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Range: range,
      })
    );
    return {
      stream: res.Body as Readable,
      contentLength: res.ContentLength,
      contentRange: res.ContentRange,
      etag: res.ETag?.replace(/"/g, ''),
    };
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async copyObject(sourceKey: string, destKey: string): Promise<void> {
    const got = await this.getStream(sourceKey);
    await this.putStream(destKey, got.stream, 'application/octet-stream', got.contentLength);
  }

  async initMultipart(key: string, contentType: string): Promise<string> {
    const res = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      })
    );
    return res.UploadId ?? crypto.randomUUID();
  }

  async uploadPart(key: string, uploadId: string, partNumber: number, body: Buffer): Promise<string> {
    const res = await this.client.send(
      new UploadPartCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        PartNumber: partNumber,
        Body: body,
      })
    );
    return (res.ETag ?? '').replace(/"/g, '');
  }

  async completeMultipart(
    key: string,
    uploadId: string,
    parts: { partNumber: number; etag: string }[]
  ): Promise<void> {
    await this.client.send(
      new CompleteMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: {
          Parts: parts.map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })),
        },
      })
    );
  }

  async abortMultipart(key: string, uploadId: string): Promise<void> {
    await this.client.send(
      new AbortMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
      })
    );
  }
}

export function createObjectStore(config: AppConfig): ObjectStore {
  return new S3ObjectStore(config);
}
