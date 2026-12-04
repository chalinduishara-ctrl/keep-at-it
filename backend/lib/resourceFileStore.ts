import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { R2StorageConfig } from '../config.ts';
import type { R2ObjectClient } from './apkReleaseStore.ts';

export const MAX_RESOURCE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per study PDF / note
const RESOURCE_PREFIX = 'study-resources';
const SAFE_KEY_PATTERN = /^study-resources\/([a-zA-Z0-9_-]{1,128})\/([a-zA-Z0-9._-]{1,140})$/;

const ALLOWED_EXTENSION_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export interface StoredResourceFile {
  fileKey: string;
  fileName: string;
  sizeBytes: number;
  contentType: string;
  sha256: string;
}

export interface ListedResourceFile {
  fileKey: string;
  ownerUid: string;
  fileName: string;
  sizeBytes: number;
  contentType: string;
  lastModified?: string;
}

export interface OpenedR2Stream {
  stream: Readable;
  contentLength?: number;
  contentType?: string;
}

export type ResourceDownloadTarget =
  | {
      kind: 'redirect';
      redirectUrl: string;
      fileName: string;
      contentType: string;
    }
  | {
      kind: 'r2-stream';
      fileName: string;
      contentType: string;
      sizeBytes?: number;
      openStream: () => Promise<OpenedR2Stream>;
    }
  | {
      kind: 'local-file';
      filePath: string;
      fileName: string;
      contentType: string;
      sizeBytes: number;
    };

export function isR2NotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e.name === 'NoSuchKey' ||
    e.name === 'NotFound' ||
    e.Code === 'NoSuchKey' ||
    e.$metadata?.httpStatusCode === 404
  );
}

export function describeR2Failure(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Cloudflare R2 storage request failed.';
  const e = err as {
    name?: string;
    Code?: string;
    code?: string;
    message?: string;
    $metadata?: { httpStatusCode?: number };
  };
  const code = e.Code || e.code || e.name || '';
  if (code === 'NoSuchBucket') {
    return 'Cloudflare R2 bucket was not found. Check R2_BUCKET_NAME on the server.';
  }
  if (
    code === 'InvalidAccessKeyId' ||
    code === 'SignatureDoesNotMatch' ||
    code === 'AccessDenied' ||
    e.$metadata?.httpStatusCode === 403
  ) {
    return 'Cloudflare R2 rejected access. Check R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and bucket permissions.';
  }
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
    return 'Cloudflare R2 TLS endpoint verification failed. Verify R2_ACCOUNT_ID.';
  }
  if (code === 'RequestTimeTooSkewed') {
    return 'Cloudflare R2 rejected request timestamp skew.';
  }
  const msg = typeof e.message === 'string' ? e.message.trim().slice(0, 140) : '';
  return msg
    ? `Cloudflare R2 storage error${code ? ` (${code})` : ''}: ${msg}`
    : 'Cloudflare R2 storage request failed.';
}

export class ResourceUploadError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ResourceUploadError';
    this.status = status;
  }
}

export function sanitizeResourceFileName(rawName: string | undefined): {
  fileName: string;
  ext: string;
  contentType: string;
} {
  if (!rawName || typeof rawName !== 'string') {
    throw new ResourceUploadError(400, 'File name is required.');
  }
  const base = path.basename(rawName.trim());
  const ext = path.extname(base).toLowerCase();
  const contentType = ALLOWED_EXTENSION_MIME[ext];
  if (!contentType) {
    throw new ResourceUploadError(
      400,
      'Unsupported file format. Allowed: PDF, PNG, JPG, WEBP, TXT, MD, CSV, DOC, DOCX.'
    );
  }

  const stemRaw = base.slice(0, base.length - ext.length);
  const cleanStem = stemRaw
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  const safeStem = cleanStem || 'study-material';
  return {
    fileName: `${safeStem}${ext}`,
    ext,
    contentType,
  };
}

export function hasValidResourceSignature(ext: string, header: Buffer): boolean {
  if (ext === '.pdf') {
    return header.length >= 5 && header.subarray(0, Math.min(header.length, 1024)).includes('%PDF-');
  }
  if (ext === '.png') {
    return (
      header.length >= 4 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47
    );
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      header.length >= 12 &&
      header.subarray(0, 4).toString('ascii') === 'RIFF' &&
      header.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return header.length > 0;
}

export function parseResourceFileKey(fileKey: string): { ownerUid: string; objectName: string } | null {
  if (typeof fileKey !== 'string') return null;
  const trimmed = fileKey.trim();
  const match = SAFE_KEY_PATTERN.exec(trimmed);
  if (!match) return null;
  if (trimmed.includes('..') || trimmed.includes('\\')) return null;
  return { ownerUid: match[1], objectName: match[2] };
}

function confinePath(baseDir: string, ...segments: string[]): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, ...segments);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new ResourceUploadError(400, 'Invalid resource storage path.');
  }
  return resolved;
}

export class ResourceFileStore {
  private readonly storageDir: string;
  private readonly r2Config: R2StorageConfig | null;
  private readonly r2Client: R2ObjectClient | null;

  constructor(options?: {
    storageDir?: string;
    r2Config?: R2StorageConfig;
    r2Client?: R2ObjectClient;
  }) {
    const r2Cfg = options?.r2Config?.enabled ? options.r2Config : null;
    this.r2Config = r2Cfg;

    if (r2Cfg) {
      const endpoint =
        r2Cfg.endpoint?.trim() || `https://${r2Cfg.accountId}.r2.cloudflarestorage.com`;
      this.r2Client =
        options?.r2Client ??
        new S3Client({
          region: 'auto',
          endpoint,
          forcePathStyle: true,
          credentials: {
            accessKeyId: r2Cfg.accessKeyId,
            secretAccessKey: r2Cfg.secretAccessKey,
          },
          requestChecksumCalculation: 'WHEN_REQUIRED',
          responseChecksumValidation: 'WHEN_REQUIRED',
        });
      this.storageDir = path.resolve(
        options?.storageDir ?? path.join(os.tmpdir(), 'do-at-it-resource-staging')
      );
    } else {
      this.r2Client = null;
      this.storageDir = path.resolve(
        options?.storageDir ?? path.join(process.cwd(), 'backend', 'storage', 'study_resources')
      );
    }
  }

  get isR2Enabled(): boolean {
    return Boolean(this.r2Config && this.r2Client);
  }

  async saveResourceStream(
    source: Readable,
    options: {
      ownerUid: string;
      rawFileName: string;
      contentLength?: number;
    }
  ): Promise<StoredResourceFile> {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(options.ownerUid)) {
      source.resume();
      throw new ResourceUploadError(400, 'Invalid owner identifier.');
    }

    const { fileName, ext, contentType } = sanitizeResourceFileName(options.rawFileName);

    if (
      options.contentLength !== undefined &&
      (!Number.isFinite(options.contentLength) ||
        options.contentLength < 1 ||
        options.contentLength > MAX_RESOURCE_FILE_BYTES)
    ) {
      source.resume();
      throw new ResourceUploadError(
        options.contentLength > MAX_RESOURCE_FILE_BYTES ? 413 : 400,
        options.contentLength > MAX_RESOURCE_FILE_BYTES
          ? 'Study file exceeds the 25 MB upload limit.'
          : 'Uploaded file is empty.'
      );
    }

    await fsp.mkdir(this.storageDir, { recursive: true });
    const objectName = `${crypto.randomUUID()}-${fileName}`;
    const fileKey = `${RESOURCE_PREFIX}/${options.ownerUid}/${objectName}`;
    const tempPath = confinePath(this.storageDir, `tmp-${crypto.randomUUID()}${ext}`);

    const hash = crypto.createHash('sha256');
    const writeStream = fs.createWriteStream(tempPath, { flags: 'w', mode: 0o640 });

    let totalBytes = 0;
    const headerChunks: Buffer[] = [];
    let headerBytes = 0;
    let headerChecked = false;
    let aborted = false;

    const cleanupTemp = async () => {
      try {
        writeStream.destroy();
      } catch {
        // Ignore stream destroy error
      }
      await fsp.rm(tempPath, { force: true }).catch(() => undefined);
    };

    try {
      await new Promise<void>((resolve, reject) => {
        const fail = (err: Error) => {
          if (aborted) return;
          aborted = true;
          reject(err);
        };

        source.on('aborted', () => fail(new ResourceUploadError(499, 'Upload was cancelled.')));
        source.on('error', (err) =>
          fail(err instanceof Error ? err : new ResourceUploadError(400, 'Upload stream failed.'))
        );
        writeStream.on('error', (err) =>
          fail(err instanceof Error ? err : new ResourceUploadError(500, 'Disk write failed.'))
        );
        writeStream.on('finish', () => {
          if (!aborted) resolve();
        });

        source.on('data', (chunk: Buffer | string) => {
          if (aborted) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (buf.length === 0) return;

          totalBytes += buf.length;
          if (totalBytes > MAX_RESOURCE_FILE_BYTES) {
            source.destroy();
            fail(new ResourceUploadError(413, 'Study file exceeds the 25 MB upload limit.'));
            return;
          }

          if (!headerChecked) {
            headerChunks.push(buf);
            headerBytes += buf.length;
            if (headerBytes >= 12) {
              headerChecked = true;
              const combined = Buffer.concat(headerChunks);
              if (!hasValidResourceSignature(ext, combined)) {
                source.destroy();
                fail(
                  new ResourceUploadError(
                    400,
                    'File signature does not match the declared study file format.'
                  )
                );
                return;
              }
            }
          }

          hash.update(buf);
          const ok = writeStream.write(buf);
          if (!ok) {
            source.pause();
            writeStream.once('drain', () => {
              if (!aborted) source.resume();
            });
          }
        });

        source.on('end', () => {
          if (aborted) return;
          if (totalBytes === 0) {
            fail(new ResourceUploadError(400, 'Uploaded file is empty.'));
            return;
          }
          if (!headerChecked) {
            const combined = Buffer.concat(headerChunks);
            if (!hasValidResourceSignature(ext, combined)) {
              fail(
                new ResourceUploadError(
                  400,
                  'File signature does not match the declared study file format.'
                )
              );
              return;
            }
          }
          writeStream.end();
        });
      });
    } catch (err) {
      await cleanupTemp();
      throw err;
    }

    const sha256 = hash.digest('hex');

    if (this.r2Config && this.r2Client) {
      const disposition =
        ext === '.doc' || ext === '.docx'
          ? `attachment; filename="${fileName}"`
          : `inline; filename="${fileName}"`;
      try {
        const bodyBuffer = await fsp.readFile(tempPath);
        await this.r2Client.send(
          new PutObjectCommand({
            Bucket: this.r2Config.bucketName,
            Key: fileKey,
            Body: bodyBuffer,
            ContentLength: bodyBuffer.length,
            ContentType: contentType,
            ContentDisposition: disposition,
            CacheControl: 'public, max-age=86400',
          })
        );
      } finally {
        await fsp.rm(tempPath, { force: true }).catch(() => undefined);
      }
    } else {
      const ownerDir = confinePath(this.storageDir, options.ownerUid);
      await fsp.mkdir(ownerDir, { recursive: true });
      const finalPath = confinePath(ownerDir, objectName);
      await fsp.rename(tempPath, finalPath);
    }

    return {
      fileKey,
      fileName,
      sizeBytes: totalBytes,
      contentType,
      sha256,
    };
  }

  async getDownloadTarget(
    fileKey: string,
    options?: { forceStream?: boolean }
  ): Promise<ResourceDownloadTarget | null> {
    const parsed = parseResourceFileKey(fileKey);
    if (!parsed) return null;

    const ext = path.extname(parsed.objectName).toLowerCase();
    const contentType = ALLOWED_EXTENSION_MIME[ext] ?? 'application/octet-stream';
    const fileName = parsed.objectName.replace(/^[a-f0-9-]{36}-/i, '') || parsed.objectName;

    if (this.r2Config && this.r2Client) {
      if (this.r2Config.publicBaseUrl && !options?.forceStream) {
        return {
          kind: 'redirect',
          redirectUrl: `${this.r2Config.publicBaseUrl}/${fileKey}`,
          fileName,
          contentType,
        };
      }
      const bucketName = this.r2Config.bucketName;
      const client = this.r2Client;
      return {
        kind: 'r2-stream',
        fileName,
        contentType,
        openStream: async () => {
          const res = (await client.send(
            new GetObjectCommand({
              Bucket: bucketName,
              Key: fileKey,
            })
          )) as { Body?: Readable; ContentLength?: number; ContentType?: string };
          if (!res?.Body) {
            throw new ResourceUploadError(404, 'Study file not found.');
          }
          return {
            stream: res.Body,
            contentLength:
              typeof res.ContentLength === 'number' && Number.isFinite(res.ContentLength)
                ? res.ContentLength
                : undefined,
            contentType:
              typeof res.ContentType === 'string' && res.ContentType.trim()
                ? res.ContentType.trim()
                : undefined,
          };
        },
      };
    }

    const filePath = confinePath(this.storageDir, parsed.ownerUid, parsed.objectName);
    try {
      const stat = await fsp.stat(filePath);
      if (!stat.isFile()) return null;
      return {
        kind: 'local-file',
        filePath,
        fileName,
        contentType,
        sizeBytes: stat.size,
      };
    } catch {
      return null;
    }
  }

  async deleteResourceFile(fileKey: string): Promise<boolean> {
    const parsed = parseResourceFileKey(fileKey);
    if (!parsed) return false;

    if (this.r2Config && this.r2Client) {
      await this.r2Client
        .send(
          new DeleteObjectCommand({
            Bucket: this.r2Config.bucketName,
            Key: fileKey,
          })
        )
        .catch(() => undefined);
      return true;
    }

    const filePath = confinePath(this.storageDir, parsed.ownerUid, parsed.objectName);
    await fsp.rm(filePath, { force: true }).catch(() => undefined);
    return true;
  }

  async listResourceFiles(options?: {
    ownerUid?: string;
    limit?: number;
  }): Promise<ListedResourceFile[]> {
    const rawOwner = typeof options?.ownerUid === 'string' ? options.ownerUid.trim() : '';
    if (rawOwner && !/^[a-zA-Z0-9_-]{1,128}$/.test(rawOwner)) {
      throw new ResourceUploadError(400, 'Invalid owner identifier filter.');
    }

    const limitRaw = typeof options?.limit === 'number' && Number.isFinite(options.limit)
      ? Math.floor(options.limit)
      : 20;
    const limit = Math.max(1, Math.min(50, limitRaw));
    const results: ListedResourceFile[] = [];

    if (this.r2Config && this.r2Client) {
      const prefix = rawOwner ? `${RESOURCE_PREFIX}/${rawOwner}/` : `${RESOURCE_PREFIX}/`;
      const response = (await this.r2Client.send(
        new ListObjectsV2Command({
          Bucket: this.r2Config.bucketName,
          Prefix: prefix,
          MaxKeys: limit,
        })
      )) as {
        Contents?: Array<{
          Key?: string;
          Size?: number;
          LastModified?: Date;
        }>;
      };

      for (const obj of response.Contents ?? []) {
        if (!obj.Key) continue;
        const parsed = parseResourceFileKey(obj.Key);
        if (!parsed) continue;
        const ext = path.extname(parsed.objectName).toLowerCase();
        const fileName = parsed.objectName.replace(/^[a-f0-9-]{36}-/i, '') || parsed.objectName;
        results.push({
          fileKey: obj.Key,
          ownerUid: parsed.ownerUid,
          fileName,
          sizeBytes: typeof obj.Size === 'number' ? obj.Size : 0,
          contentType: ALLOWED_EXTENSION_MIME[ext] ?? 'application/octet-stream',
          lastModified: obj.LastModified instanceof Date ? obj.LastModified.toISOString() : undefined,
        });
        if (results.length >= limit) break;
      }
      return results;
    }

    try {
      const ownerDirs = rawOwner
        ? [rawOwner]
        : (await fsp.readdir(this.storageDir, { withFileTypes: true }))
            .filter((entry) => entry.isDirectory() && /^[a-zA-Z0-9_-]{1,128}$/.test(entry.name))
            .map((entry) => entry.name);

      for (const owner of ownerDirs) {
        if (results.length >= limit) break;
        const ownerDir = confinePath(this.storageDir, owner);
        let entries;
        try {
          entries = await fsp.readdir(ownerDir, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          const fileKey = `${RESOURCE_PREFIX}/${owner}/${entry.name}`;
          const parsed = parseResourceFileKey(fileKey);
          if (!parsed) continue;
          const filePath = confinePath(ownerDir, entry.name);
          const stat = await fsp.stat(filePath).catch(() => null);
          if (!stat?.isFile()) continue;
          const ext = path.extname(parsed.objectName).toLowerCase();
          const fileName = parsed.objectName.replace(/^[a-f0-9-]{36}-/i, '') || parsed.objectName;
          results.push({
            fileKey,
            ownerUid: parsed.ownerUid,
            fileName,
            sizeBytes: stat.size,
            contentType: ALLOWED_EXTENSION_MIME[ext] ?? 'application/octet-stream',
            lastModified: stat.mtime.toISOString(),
          });
          if (results.length >= limit) break;
        }
      }
    } catch {
      return [];
    }

    return results;
  }
}
