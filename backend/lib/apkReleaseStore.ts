import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { R2StorageConfig } from '../config.ts';

export const MAX_APK_BYTES = 150 * 1024 * 1024; // 150 MB
export const MAX_CHUNK_BYTES = 16 * 1024 * 1024; // 16 MB max per chunk
export const RECOMMENDED_CHUNK_BYTES = 8 * 1024 * 1024; // 8 MB safe under 32 MB Cloud Run cap
const DEFAULT_APK_FILENAME = 'Do-at-it-app.apk';
const INTERNAL_APK_FILENAME = 'release.apk';
const INTERNAL_MANIFEST_FILENAME = 'manifest.json';
const R2_APK_OBJECT_KEY = 'app-releases/release.apk';
const R2_MANIFEST_OBJECT_KEY = 'app-releases/manifest.json';
const UPLOAD_SESSION_TTL_MS = 30 * 60 * 1000;
const UPLOAD_ID_PATTERN = /^[a-f0-9-]{8,64}$/i;

export interface ApkReleaseManifest {
  id: string;
  fileName: string;
  version: string;
  releaseNotes: string;
  sizeBytes: number;
  sha256: string;
  uploadedAt: string;
  downloadCount: number;
}

export type ApkDownloadTarget =
  | {
      kind: 'local-file';
      filePath: string;
      manifest: ApkReleaseManifest;
    }
  | {
      kind: 'redirect';
      redirectUrl: string;
      manifest: ApkReleaseManifest;
    }
  | {
      kind: 'r2-stream';
      manifest: ApkReleaseManifest;
      openStream: () => Promise<Readable>;
    };

export interface R2ObjectClient {
  send(command: unknown): Promise<unknown>;
}

export interface ApkReleaseStoreOptions {
  storageDir?: string;
  r2Config?: R2StorageConfig;
  r2Client?: R2ObjectClient;
}

interface ChunkUploadSession {
  uploadId: string;
  ownerUid: string;
  tempPath: string;
  safeFileName: string;
  safeVersion: string;
  safeNotes: string;
  expectedBytes: number;
  expectedChunks: number;
  nextChunkIndex: number;
  receivedBytes: number;
  headerChecked: boolean;
  headerBuffer: Buffer;
  hash: crypto.Hash;
  createdAtMs: number;
  updatedAtMs: number;
}

export class ApkUploadError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApkUploadError';
    this.status = status;
  }
}

export function isApkFilenameValid(rawName: string | undefined): boolean {
  if (!rawName || typeof rawName !== 'string') return false;
  const base = path.basename(rawName.trim());
  return base.length >= 5 && base.toLowerCase().endsWith('.apk');
}

export function sanitizeApkFileName(rawName: string | undefined): string {
  if (!rawName || typeof rawName !== 'string') {
    return DEFAULT_APK_FILENAME;
  }
  const base = path.basename(rawName.trim());
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned || cleaned === '.apk') {
    return DEFAULT_APK_FILENAME;
  }
  const withExt = cleaned.toLowerCase().endsWith('.apk') ? cleaned : `${cleaned}.apk`;
  if (withExt.length <= 96) {
    return withExt;
  }
  const stem = withExt.slice(0, withExt.length - 4).slice(0, 92);
  return `${stem}.apk`;
}

export function sanitizeReleaseVersion(rawVersion: string | undefined): string {
  if (!rawVersion || typeof rawVersion !== 'string') {
    return '1.0.0';
  }
  const cleaned = rawVersion
    .trim()
    .replace(/^v/i, '')
    .replace(/[^a-zA-Z0-9._+-]/g, '')
    .slice(0, 32);
  return cleaned || '1.0.0';
}

export function sanitizeReleaseNotes(rawNotes: string | undefined): string {
  if (!rawNotes || typeof rawNotes !== 'string') {
    return '';
  }
  return rawNotes
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 400);
}

export function hasApkZipMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  return (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

function confinePath(baseDir: string, fileName: string): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, fileName);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new ApkUploadError(400, 'Invalid storage file path.');
  }
  return resolved;
}

function isS3NotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e.name === 'NoSuchKey' ||
    e.name === 'NotFound' ||
    e.Code === 'NoSuchKey' ||
    e.$metadata?.httpStatusCode === 404
  );
}

async function readS3BodyText(body: unknown): Promise<string> {
  if (!body || typeof body !== 'object') return '';
  if (
    'transformToString' in body &&
    typeof (body as { transformToString?: () => Promise<string> }).transformToString === 'function'
  ) {
    return (body as { transformToString: (encoding?: string) => Promise<string> }).transformToString(
      'utf-8'
    );
  }
  const chunks: Buffer[] = [];
  for await (const chunk of body as AsyncIterable<Buffer | Uint8Array | string>) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf-8');
}

function normalizeManifest(
  raw: Partial<ApkReleaseManifest> | null | undefined,
  fallbackSizeBytes?: number,
  fallbackUploadedAt?: string
): ApkReleaseManifest | null {
  if (!raw || typeof raw.fileName !== 'string' || typeof raw.version !== 'string') {
    return null;
  }
  const sizeBytes =
    typeof fallbackSizeBytes === 'number' && Number.isFinite(fallbackSizeBytes)
      ? fallbackSizeBytes
      : typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes)
        ? Math.floor(raw.sizeBytes)
        : 0;
  if (sizeBytes < 4) {
    return null;
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : 'current',
    fileName: sanitizeApkFileName(raw.fileName),
    version: sanitizeReleaseVersion(raw.version),
    releaseNotes: sanitizeReleaseNotes(raw.releaseNotes),
    sizeBytes,
    sha256: typeof raw.sha256 === 'string' ? raw.sha256 : '',
    uploadedAt:
      typeof raw.uploadedAt === 'string' && raw.uploadedAt
        ? raw.uploadedAt
        : (fallbackUploadedAt ?? new Date().toISOString()),
    downloadCount:
      typeof raw.downloadCount === 'number' && Number.isFinite(raw.downloadCount)
        ? Math.max(0, Math.floor(raw.downloadCount))
        : 0,
  };
}

export class ApkReleaseStore {
  private readonly storageDir: string;
  private readonly r2Config: R2StorageConfig | null;
  private readonly r2Client: R2ObjectClient | null;
  private mutationQueue: Promise<void> = Promise.resolve();
  private readonly uploadSessions = new Map<string, ChunkUploadSession>();

  constructor(storageOrOptions?: string | ApkReleaseStoreOptions) {
    const options: ApkReleaseStoreOptions =
      typeof storageOrOptions === 'string'
        ? { storageDir: storageOrOptions }
        : (storageOrOptions ?? {});

    const r2Cfg = options.r2Config?.enabled ? options.r2Config : null;
    this.r2Config = r2Cfg;

    if (r2Cfg) {
      const endpoint =
        r2Cfg.endpoint?.trim() || `https://${r2Cfg.accountId}.r2.cloudflarestorage.com`;
      this.r2Client =
        options.r2Client ??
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
        options.storageDir ?? path.join(os.tmpdir(), 'do-at-it-apk-staging')
      );
    } else {
      this.r2Client = null;
      this.storageDir = path.resolve(
        options.storageDir ?? path.join(process.cwd(), 'backend', 'storage', 'app_releases')
      );
    }
  }

  get isR2Enabled(): boolean {
    return Boolean(this.r2Config && this.r2Client);
  }

  private get manifestPath(): string {
    return confinePath(this.storageDir, INTERNAL_MANIFEST_FILENAME);
  }

  private get tempManifestPath(): string {
    return confinePath(this.storageDir, `${INTERNAL_MANIFEST_FILENAME}.tmp`);
  }

  private get apkPath(): string {
    return confinePath(this.storageDir, INTERNAL_APK_FILENAME);
  }

  private get tempApkPath(): string {
    return confinePath(this.storageDir, `${INTERNAL_APK_FILENAME}.tmp`);
  }

  private async cleanupExpiredSessions(): Promise<void> {
    const now = Date.now();
    for (const [id, sess] of this.uploadSessions.entries()) {
      if (now - sess.updatedAtMs > UPLOAD_SESSION_TTL_MS) {
        this.uploadSessions.delete(id);
        await fsp.rm(sess.tempPath, { force: true }).catch(() => undefined);
      }
    }
  }

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(fn, fn);
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }

  private async writeManifestAtomic(manifest: ApkReleaseManifest): Promise<void> {
    if (this.r2Config && this.r2Client) {
      await this.r2Client.send(
        new PutObjectCommand({
          Bucket: this.r2Config.bucketName,
          Key: R2_MANIFEST_OBJECT_KEY,
          Body: Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8'),
          ContentType: 'application/json',
          CacheControl: 'no-store',
        })
      );
      return;
    }

    const tmpManifest = this.tempManifestPath;
    await fsp.writeFile(tmpManifest, JSON.stringify(manifest, null, 2), 'utf-8');
    await fsp.rename(tmpManifest, this.manifestPath);
  }

  private async publishApkFromTempFile(
    tempPath: string,
    manifest: ApkReleaseManifest
  ): Promise<void> {
    if (this.r2Config && this.r2Client) {
      const bodyStream = fs.createReadStream(tempPath);
      try {
        await this.r2Client.send(
          new PutObjectCommand({
            Bucket: this.r2Config.bucketName,
            Key: R2_APK_OBJECT_KEY,
            Body: bodyStream,
            ContentLength: manifest.sizeBytes,
            ContentType: 'application/vnd.android.package-archive',
            ContentDisposition: `attachment; filename="${manifest.fileName}"`,
            CacheControl: 'no-cache, must-revalidate',
          })
        );
        await this.writeManifestAtomic(manifest);
      } finally {
        bodyStream.destroy();
        await fsp.rm(tempPath, { force: true }).catch(() => undefined);
      }
      return;
    }

    await fsp.rename(tempPath, this.apkPath);
    await this.writeManifestAtomic(manifest);
  }

  async ensureDir(): Promise<void> {
    await fsp.mkdir(this.storageDir, { recursive: true });
  }

  async readManifest(): Promise<ApkReleaseManifest | null> {
    if (this.r2Config && this.r2Client) {
      try {
        const res = (await this.r2Client.send(
          new GetObjectCommand({
            Bucket: this.r2Config.bucketName,
            Key: R2_MANIFEST_OBJECT_KEY,
          })
        )) as { Body?: unknown };
        const raw = await readS3BodyText(res?.Body);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<ApkReleaseManifest>;
        return normalizeManifest(parsed);
      } catch (err) {
        if (isS3NotFoundError(err)) {
          return null;
        }
        return null;
      }
    }

    try {
      const [raw, stat] = await Promise.all([
        fsp.readFile(this.manifestPath, 'utf-8'),
        fsp.stat(this.apkPath),
      ]);
      if (!stat.isFile() || stat.size < 4) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<ApkReleaseManifest>;
      return normalizeManifest(parsed, stat.size, stat.mtime.toISOString());
    } catch {
      return null;
    }
  }

  async saveUploadedStream(
    source: Readable,
    options: {
      rawFileName?: string;
      rawVersion?: string;
      rawNotes?: string;
      contentLength?: number;
    }
  ): Promise<ApkReleaseManifest> {
    if (!isApkFilenameValid(options.rawFileName)) {
      source.resume();
      throw new ApkUploadError(400, 'Only .apk Android package files are allowed.');
    }

    if (
      options.contentLength !== undefined &&
      (!Number.isFinite(options.contentLength) ||
        options.contentLength < 4 ||
        options.contentLength > MAX_APK_BYTES)
    ) {
      source.resume();
      throw new ApkUploadError(
        options.contentLength > MAX_APK_BYTES ? 413 : 400,
        options.contentLength > MAX_APK_BYTES
          ? 'APK file exceeds the 150 MB upload limit.'
          : 'Uploaded APK file is empty or invalid.'
      );
    }

    await this.ensureDir();
    const tmpPath = this.tempApkPath;
    await fsp.rm(tmpPath, { force: true });

    const safeFileName = sanitizeApkFileName(options.rawFileName);
    const safeVersion = sanitizeReleaseVersion(options.rawVersion);
    const safeNotes = sanitizeReleaseNotes(options.rawNotes);

    const hash = crypto.createHash('sha256');
    const writeStream = fs.createWriteStream(tmpPath, { flags: 'w', mode: 0o640 });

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
      await fsp.rm(tmpPath, { force: true }).catch(() => undefined);
    };

    try {
      await new Promise<void>((resolve, reject) => {
        const fail = (err: Error) => {
          if (aborted) return;
          aborted = true;
          reject(err);
        };

        source.on('aborted', () => {
          fail(new ApkUploadError(499, 'APK upload was cancelled before finishing.'));
        });

        source.on('error', (err) => {
          fail(err instanceof Error ? err : new ApkUploadError(400, 'Upload stream failed.'));
        });

        writeStream.on('error', (err) => {
          fail(err instanceof Error ? err : new ApkUploadError(500, 'Disk write failed.'));
        });

        writeStream.on('finish', () => {
          if (!aborted) resolve();
        });

        source.on('data', (chunk: Buffer | string) => {
          if (aborted) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (buf.length === 0) return;

          totalBytes += buf.length;
          if (totalBytes > MAX_APK_BYTES) {
            source.destroy();
            fail(new ApkUploadError(413, 'APK file exceeds the 150 MB upload limit.'));
            return;
          }

          if (!headerChecked) {
            headerChunks.push(buf);
            headerBytes += buf.length;
            if (headerBytes >= 4) {
              const combined = Buffer.concat(headerChunks);
              headerChecked = true;
              if (!hasApkZipMagicBytes(combined)) {
                source.destroy();
                fail(
                  new ApkUploadError(
                    400,
                    'Invalid APK package signature. Please upload a valid Android .apk file.'
                  )
                );
                return;
              }
            }
          }

          hash.update(buf);
          const canContinue = writeStream.write(buf);
          if (!canContinue) {
            source.pause();
            writeStream.once('drain', () => {
              if (!aborted) source.resume();
            });
          }
        });

        source.on('end', () => {
          if (aborted) return;
          if (totalBytes < 4 || !headerChecked) {
            fail(new ApkUploadError(400, 'Uploaded file is empty or too small to be an APK.'));
            return;
          }
          writeStream.end();
        });
      });
    } catch (err) {
      await cleanupTemp();
      throw err;
    }

    const sha256Digest = hash.digest('hex');
    try {
      return await this.runSerialized(async () => {
        const previous = await this.readManifest();
        const manifest: ApkReleaseManifest = {
          id: crypto.randomUUID(),
          fileName: safeFileName,
          version: safeVersion,
          releaseNotes: safeNotes,
          sizeBytes: totalBytes,
          sha256: sha256Digest,
          uploadedAt: new Date().toISOString(),
          downloadCount: previous && previous.version === safeVersion ? previous.downloadCount : 0,
        };

        await this.publishApkFromTempFile(tmpPath, manifest);
        return manifest;
      });
    } catch (err) {
      await cleanupTemp();
      throw err;
    }
  }

  async initChunkUpload(options: {
    ownerUid: string;
    rawFileName?: string;
    rawVersion?: string;
    rawNotes?: string;
    totalBytes: number;
    totalChunks: number;
  }): Promise<{ uploadId: string; chunkSizeBytes: number }> {
    await this.cleanupExpiredSessions();

    if (!isApkFilenameValid(options.rawFileName)) {
      throw new ApkUploadError(400, 'Only .apk Android package files are allowed.');
    }
    if (
      !Number.isFinite(options.totalBytes) ||
      options.totalBytes < 4 ||
      options.totalBytes > MAX_APK_BYTES
    ) {
      throw new ApkUploadError(
        options.totalBytes > MAX_APK_BYTES ? 413 : 400,
        options.totalBytes > MAX_APK_BYTES
          ? 'APK file exceeds the 150 MB upload limit.'
          : 'Uploaded APK file is empty or invalid.'
      );
    }
    if (
      !Number.isInteger(options.totalChunks) ||
      options.totalChunks < 1 ||
      options.totalChunks > 64
    ) {
      throw new ApkUploadError(400, 'Invalid chunk count for APK upload.');
    }
    if (this.uploadSessions.size >= 8) {
      throw new ApkUploadError(429, 'Too many concurrent APK uploads in progress. Please retry.');
    }

    await this.ensureDir();
    const uploadId = crypto.randomUUID();
    const tempPath = confinePath(this.storageDir, `chunk-${uploadId}.tmp`);
    await fsp.writeFile(tempPath, Buffer.alloc(0), { mode: 0o640 });

    const now = Date.now();
    this.uploadSessions.set(uploadId, {
      uploadId,
      ownerUid: options.ownerUid,
      tempPath,
      safeFileName: sanitizeApkFileName(options.rawFileName),
      safeVersion: sanitizeReleaseVersion(options.rawVersion),
      safeNotes: sanitizeReleaseNotes(options.rawNotes),
      expectedBytes: Math.floor(options.totalBytes),
      expectedChunks: options.totalChunks,
      nextChunkIndex: 0,
      receivedBytes: 0,
      headerChecked: false,
      headerBuffer: Buffer.alloc(0),
      hash: crypto.createHash('sha256'),
      createdAtMs: now,
      updatedAtMs: now,
    });

    return { uploadId, chunkSizeBytes: RECOMMENDED_CHUNK_BYTES };
  }

  private getAuthorizedSession(uploadId: string, ownerUid: string): ChunkUploadSession {
    if (!UPLOAD_ID_PATTERN.test(uploadId)) {
      throw new ApkUploadError(400, 'Invalid upload session identifier.');
    }
    const session = this.uploadSessions.get(uploadId);
    if (!session || session.ownerUid !== ownerUid) {
      throw new ApkUploadError(404, 'Upload session expired or not found.');
    }
    return session;
  }

  async appendChunkStream(
    uploadId: string,
    ownerUid: string,
    chunkIndex: number,
    source: Readable
  ): Promise<{ receivedBytes: number; nextChunkIndex: number }> {
    const session = this.getAuthorizedSession(uploadId, ownerUid);
    if (!Number.isInteger(chunkIndex) || chunkIndex !== session.nextChunkIndex) {
      source.resume();
      throw new ApkUploadError(409, 'Unexpected APK chunk index.');
    }

    const chunks: Buffer[] = [];
    let chunkSize = 0;

    await new Promise<void>((resolve, reject) => {
      let failed = false;
      const fail = (err: Error) => {
        if (failed) return;
        failed = true;
        reject(err);
      };

      source.on('aborted', () =>
        fail(new ApkUploadError(499, 'Chunk upload was cancelled before finishing.'))
      );
      source.on('error', (err) =>
        fail(err instanceof Error ? err : new ApkUploadError(400, 'Chunk stream failed.'))
      );
      source.on('data', (part: Buffer | string) => {
        if (failed) return;
        const buf = Buffer.isBuffer(part) ? part : Buffer.from(part);
        if (buf.length === 0) return;
        chunkSize += buf.length;
        if (chunkSize > MAX_CHUNK_BYTES || session.receivedBytes + chunkSize > session.expectedBytes) {
          source.destroy();
          fail(new ApkUploadError(413, 'APK chunk exceeds declared package size.'));
          return;
        }
        chunks.push(buf);
      });
      source.on('end', () => {
        if (!failed) resolve();
      });
    });

    if (chunkSize === 0) {
      throw new ApkUploadError(400, 'Empty APK upload chunk received.');
    }

    const combined = Buffer.concat(chunks);
    if (!session.headerChecked) {
      const mergedHeader = Buffer.concat([session.headerBuffer, combined]);
      if (mergedHeader.length >= 4) {
        session.headerChecked = true;
        session.headerBuffer = Buffer.alloc(0);
        if (!hasApkZipMagicBytes(mergedHeader)) {
          await this.abortChunkUpload(uploadId, ownerUid);
          throw new ApkUploadError(
            400,
            'Invalid APK package signature. Please upload a valid Android .apk file.'
          );
        }
      } else {
        session.headerBuffer = mergedHeader;
      }
    }

    await fsp.appendFile(session.tempPath, combined);
    session.hash.update(combined);
    session.receivedBytes += combined.length;
    session.nextChunkIndex += 1;
    session.updatedAtMs = Date.now();

    return {
      receivedBytes: session.receivedBytes,
      nextChunkIndex: session.nextChunkIndex,
    };
  }

  async completeChunkUpload(uploadId: string, ownerUid: string): Promise<ApkReleaseManifest> {
    const session = this.getAuthorizedSession(uploadId, ownerUid);
    if (
      !session.headerChecked ||
      session.nextChunkIndex !== session.expectedChunks ||
      session.receivedBytes !== session.expectedBytes
    ) {
      await this.abortChunkUpload(uploadId, ownerUid);
      throw new ApkUploadError(400, 'APK upload is incomplete or corrupted. Please retry.');
    }

    this.uploadSessions.delete(uploadId);
    const sha256Digest = session.hash.digest('hex');

    try {
      return await this.runSerialized(async () => {
        const previous = await this.readManifest();
        const manifest: ApkReleaseManifest = {
          id: crypto.randomUUID(),
          fileName: session.safeFileName,
          version: session.safeVersion,
          releaseNotes: session.safeNotes,
          sizeBytes: session.receivedBytes,
          sha256: sha256Digest,
          uploadedAt: new Date().toISOString(),
          downloadCount:
            previous && previous.version === session.safeVersion ? previous.downloadCount : 0,
        };

        await this.publishApkFromTempFile(session.tempPath, manifest);
        return manifest;
      });
    } catch (err) {
      await fsp.rm(session.tempPath, { force: true }).catch(() => undefined);
      throw err;
    }
  }

  async abortChunkUpload(uploadId: string, ownerUid: string): Promise<void> {
    if (!UPLOAD_ID_PATTERN.test(uploadId)) return;
    const session = this.uploadSessions.get(uploadId);
    if (!session || session.ownerUid !== ownerUid) return;
    this.uploadSessions.delete(uploadId);
    await fsp.rm(session.tempPath, { force: true }).catch(() => undefined);
  }

  async getDownloadTarget(): Promise<ApkDownloadTarget | null> {
    const manifest = await this.readManifest();
    if (!manifest) return null;

    if (this.r2Config && this.r2Client) {
      if (this.r2Config.publicBaseUrl) {
        return {
          kind: 'redirect',
          redirectUrl: `${this.r2Config.publicBaseUrl}/${R2_APK_OBJECT_KEY}`,
          manifest,
        };
      }
      const bucketName = this.r2Config.bucketName;
      const client = this.r2Client;
      return {
        kind: 'r2-stream',
        manifest,
        openStream: async () => {
          const res = (await client.send(
            new GetObjectCommand({
              Bucket: bucketName,
              Key: R2_APK_OBJECT_KEY,
            })
          )) as { Body?: Readable };
          if (!res?.Body) {
            throw new ApkUploadError(404, 'APK binary not found in R2 storage.');
          }
          return res.Body;
        },
      };
    }

    return {
      kind: 'local-file',
      filePath: this.apkPath,
      manifest,
    };
  }

  async incrementDownloadCount(): Promise<void> {
    await this.runSerialized(async () => {
      const manifest = await this.readManifest();
      if (!manifest) return;
      const next: ApkReleaseManifest = {
        ...manifest,
        downloadCount: manifest.downloadCount + 1,
      };
      await this.writeManifestAtomic(next).catch(() => undefined);
    });
  }

  async deleteRelease(): Promise<boolean> {
    return this.runSerialized(async () => {
      const existing = await this.readManifest();

      if (this.r2Config && this.r2Client) {
        const bucket = this.r2Config.bucketName;
        // Delete manifest first so readers never observe a dangling manifest without an APK
        await this.r2Client
          .send(new DeleteObjectCommand({ Bucket: bucket, Key: R2_MANIFEST_OBJECT_KEY }))
          .catch(() => undefined);
        await this.r2Client
          .send(new DeleteObjectCommand({ Bucket: bucket, Key: R2_APK_OBJECT_KEY }))
          .catch(() => undefined);
        return existing !== null;
      }

      await Promise.all([
        fsp.rm(this.apkPath, { force: true }).catch(() => undefined),
        fsp.rm(this.manifestPath, { force: true }).catch(() => undefined),
        fsp.rm(this.tempManifestPath, { force: true }).catch(() => undefined),
        fsp.rm(this.tempApkPath, { force: true }).catch(() => undefined),
      ]);
      return existing !== null;
    });
  }
}
