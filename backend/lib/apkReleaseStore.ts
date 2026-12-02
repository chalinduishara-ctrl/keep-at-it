import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';

export const MAX_APK_BYTES = 150 * 1024 * 1024; // 150 MB
const DEFAULT_APK_FILENAME = 'Do-at-it-app.apk';
const INTERNAL_APK_FILENAME = 'release.apk';
const INTERNAL_MANIFEST_FILENAME = 'manifest.json';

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

export class ApkReleaseStore {
  private readonly storageDir: string;

  constructor(storageDir?: string) {
    this.storageDir = path.resolve(
      storageDir ?? path.join(process.cwd(), 'backend', 'storage', 'app_releases')
    );
  }

  private get manifestPath(): string {
    return confinePath(this.storageDir, INTERNAL_MANIFEST_FILENAME);
  }

  private get apkPath(): string {
    return confinePath(this.storageDir, INTERNAL_APK_FILENAME);
  }

  private get tempApkPath(): string {
    return confinePath(this.storageDir, `${INTERNAL_APK_FILENAME}.tmp`);
  }

  async ensureDir(): Promise<void> {
    await fsp.mkdir(this.storageDir, { recursive: true });
  }

  async readManifest(): Promise<ApkReleaseManifest | null> {
    try {
      const [raw, stat] = await Promise.all([
        fsp.readFile(this.manifestPath, 'utf-8'),
        fsp.stat(this.apkPath),
      ]);
      if (!stat.isFile() || stat.size < 4) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<ApkReleaseManifest>;
      if (!parsed || typeof parsed.fileName !== 'string' || typeof parsed.version !== 'string') {
        return null;
      }
      return {
        id: typeof parsed.id === 'string' && parsed.id ? parsed.id : 'current',
        fileName: sanitizeApkFileName(parsed.fileName),
        version: sanitizeReleaseVersion(parsed.version),
        releaseNotes: sanitizeReleaseNotes(parsed.releaseNotes),
        sizeBytes: stat.size,
        sha256: typeof parsed.sha256 === 'string' ? parsed.sha256 : '',
        uploadedAt:
          typeof parsed.uploadedAt === 'string' && parsed.uploadedAt
            ? parsed.uploadedAt
            : stat.mtime.toISOString(),
        downloadCount:
          typeof parsed.downloadCount === 'number' && Number.isFinite(parsed.downloadCount)
            ? Math.max(0, Math.floor(parsed.downloadCount))
            : 0,
      };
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

    const previous = await this.readManifest();
    const manifest: ApkReleaseManifest = {
      id: crypto.randomUUID(),
      fileName: safeFileName,
      version: safeVersion,
      releaseNotes: safeNotes,
      sizeBytes: totalBytes,
      sha256: hash.digest('hex'),
      uploadedAt: new Date().toISOString(),
      downloadCount: previous && previous.version === safeVersion ? previous.downloadCount : 0,
    };

    await fsp.rename(tmpPath, this.apkPath);
    await fsp.writeFile(this.manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
    return manifest;
  }

  async getDownloadTarget(): Promise<{ filePath: string; manifest: ApkReleaseManifest } | null> {
    const manifest = await this.readManifest();
    if (!manifest) return null;
    return {
      filePath: this.apkPath,
      manifest,
    };
  }

  async incrementDownloadCount(): Promise<void> {
    const manifest = await this.readManifest();
    if (!manifest) return;
    const next: ApkReleaseManifest = {
      ...manifest,
      downloadCount: manifest.downloadCount + 1,
    };
    await fsp.writeFile(this.manifestPath, JSON.stringify(next, null, 2), 'utf-8').catch(() => undefined);
  }

  async deleteRelease(): Promise<boolean> {
    const existing = await this.readManifest();
    await Promise.all([
      fsp.rm(this.apkPath, { force: true }).catch(() => undefined),
      fsp.rm(this.manifestPath, { force: true }).catch(() => undefined),
      fsp.rm(this.tempApkPath, { force: true }).catch(() => undefined),
    ]);
    return existing !== null;
  }
}
