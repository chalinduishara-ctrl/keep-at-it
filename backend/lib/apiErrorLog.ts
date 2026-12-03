import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseResourceFileKey } from './resourceFileStore.ts';

export const DEFAULT_MAX_LOG_EVENTS = 80;
export const DEFAULT_MAX_LOG_FILE_BYTES = 64 * 1024; // 64 KB hard ceiling for 50 MB server limit
export const DEFAULT_EVENT_TTL_MS = 24 * 60 * 60 * 1000; // Auto-expire logs after 24 hours
export const STALE_TEMP_FILE_TTL_MS = 20 * 60 * 1000; // Delete abandoned upload temp files > 20m

export type ApiErrorSource = 'api' | 'mcp' | 'server';

export interface ApiErrorEvent {
  id: string;
  timestamp: string;
  timestampMs: number;
  method: string;
  path: string;
  statusCode: number;
  error: string;
  userId?: string;
  fileKey?: string;
  source: ApiErrorSource;
}

export interface ApiErrorLogStorageStats {
  eventCount: number;
  notFound404Count: number;
  server5xxCount: number;
  logFileBytes: number;
  maxLogFileBytes: number;
  retentionHours: number;
  lastErrorAt: string | null;
}

export interface StorageCleanupResult {
  clearedEvents: number;
  deletedTempFiles: number;
  freedBytes: number;
}

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'ticket',
  'code',
  'passcode',
  'csrf_token',
  'secret',
  'auth',
  'authorization',
  'signature',
  'sig',
]);

function sanitizeUrlForLog(rawUrl: string): string {
  const trimmed = (rawUrl || '/').trim().slice(0, 320);
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    const cleanParams = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (SENSITIVE_QUERY_KEYS.has(lower)) {
        cleanParams.set(key, '[redacted]');
      } else if (lower === 'key') {
        const resourceKey = parseResourceFileKey(value);
        cleanParams.set(key, resourceKey ? value.trim() : value.slice(0, 80));
      } else {
        cleanParams.set(key, value.slice(0, 80));
      }
    });
    const qs = cleanParams.toString();
    return `${parsed.pathname}${qs ? `?${qs}` : ''}`.slice(0, 260);
  } catch {
    return trimmed.split('?')[0].slice(0, 260) || '/';
  }
}

function sanitizeErrorMessage(raw: unknown): string {
  if (typeof raw !== 'string') return 'Request failed.';
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 240) || 'Request failed.';
}

export class ApiErrorLogStore {
  private readonly logFilePath: string;
  private readonly stagingDirs: string[];
  private readonly maxEvents: number;
  private readonly maxFileBytes: number;
  private readonly eventTtlMs: number;
  private events: ApiErrorEvent[] = [];
  private loadedFromDisk = false;
  private persistTimer: NodeJS.Timeout | null = null;
  private persistQueue: Promise<void> = Promise.resolve();

  constructor(options?: {
    logFilePath?: string;
    stagingDirs?: string[];
    maxEvents?: number;
    maxFileBytes?: number;
    eventTtlMs?: number;
  }) {
    this.logFilePath = path.resolve(
      options?.logFilePath ?? path.join(os.tmpdir(), 'do-at-it-logs', 'api-errors.json')
    );
    this.stagingDirs = options?.stagingDirs ?? [
      path.join(os.tmpdir(), 'do-at-it-resource-staging'),
      path.join(os.tmpdir(), 'do-at-it-apk-staging'),
      path.join(process.cwd(), 'backend', 'storage', 'apk_releases', 'uploads'),
    ];
    this.maxEvents = Math.max(5, Math.min(200, options?.maxEvents ?? DEFAULT_MAX_LOG_EVENTS));
    this.maxFileBytes = Math.max(
      2048,
      Math.min(256 * 1024, options?.maxFileBytes ?? DEFAULT_MAX_LOG_FILE_BYTES)
    );
    this.eventTtlMs = Math.max(60_000, options?.eventTtlMs ?? DEFAULT_EVENT_TTL_MS);
  }

  private ensureLoadedSync(): void {
    if (this.loadedFromDisk) return;
    this.loadedFromDisk = true;
    try {
      if (!fs.existsSync(this.logFilePath)) return;
      const stat = fs.statSync(this.logFilePath);
      if (!stat.isFile() || stat.size > this.maxFileBytes * 2) {
        fs.rmSync(this.logFilePath, { force: true });
        return;
      }
      const raw = fs.readFileSync(this.logFilePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      this.events = parsed
        .filter((item): item is ApiErrorEvent => Boolean(item && typeof item === 'object'))
        .filter((item) => typeof item.timestampMs === 'number' && now - item.timestampMs <= this.eventTtlMs)
        .slice(-this.maxEvents);
    } catch {
      this.events = [];
    }
  }

  private pruneInMemory(now = Date.now()): boolean {
    const before = this.events.length;
    this.events = this.events
      .filter((item) => now - item.timestampMs <= this.eventTtlMs)
      .slice(-this.maxEvents);
    return this.events.length !== before;
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      void this.flushToDisk();
    }, 300);
    this.persistTimer.unref();
  }

  async flushToDisk(): Promise<void> {
    this.persistQueue = this.persistQueue
      .then(async () => {
        this.ensureLoadedSync();
        this.pruneInMemory();

        if (this.events.length === 0) {
          await fsp.rm(this.logFilePath, { force: true }).catch(() => undefined);
          return;
        }

        // Enforce strict byte cap by dropping oldest events until JSON <= maxFileBytes
        while (this.events.length > 0) {
          const serialized = JSON.stringify(this.events);
          if (Buffer.byteLength(serialized, 'utf8') <= this.maxFileBytes) {
            await fsp.mkdir(path.dirname(this.logFilePath), { recursive: true });
            const tmpPath = `${this.logFilePath}.${crypto.randomUUID()}.tmp`;
            await fsp.writeFile(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
            await fsp.rename(tmpPath, this.logFilePath);
            return;
          }
          this.events.shift();
        }

        await fsp.rm(this.logFilePath, { force: true }).catch(() => undefined);
      })
      .catch(() => undefined);

    return this.persistQueue;
  }

  record(input: {
    method: string;
    path: string;
    statusCode: number;
    error: string;
    userId?: string;
    fileKey?: string;
    source?: ApiErrorSource;
    nowMs?: number;
  }): ApiErrorEvent | null {
    if (!Number.isFinite(input.statusCode) || input.statusCode < 400) {
      return null;
    }

    this.ensureLoadedSync();
    const now = input.nowMs ?? Date.now();
    this.pruneInMemory(now);

    const parsedFileKey =
      typeof input.fileKey === 'string' && parseResourceFileKey(input.fileKey)
        ? input.fileKey.trim()
        : undefined;
    const safeUid =
      typeof input.userId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(input.userId.trim())
        ? input.userId.trim()
        : undefined;

    const entry: ApiErrorEvent = {
      id: crypto.randomUUID(),
      timestamp: new Date(now).toISOString(),
      timestampMs: now,
      method: (input.method || 'GET').toUpperCase().slice(0, 12),
      path: sanitizeUrlForLog(input.path),
      statusCode: Math.round(input.statusCode),
      error: sanitizeErrorMessage(input.error),
      ...(safeUid ? { userId: safeUid } : {}),
      ...(parsedFileKey ? { fileKey: parsedFileKey } : {}),
      source: input.source ?? 'api',
    };

    this.events.push(entry);
    if (this.events.length > this.maxEvents) {
      this.events.splice(0, this.events.length - this.maxEvents);
    }

    this.schedulePersist();
    return entry;
  }

  list(options?: {
    statusFilter?: 'all' | '404' | '4xx' | '5xx';
    pathContains?: string;
    limit?: number;
  }): ApiErrorEvent[] {
    this.ensureLoadedSync();
    const removedAny = this.pruneInMemory();
    if (removedAny && this.events.length === 0) {
      this.schedulePersist();
    }

    const filter = options?.statusFilter ?? 'all';
    const query = (options?.pathContains ?? '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(50, Math.floor(options?.limit ?? 20)));

    const filtered = this.events.filter((ev) => {
      if (filter === '404' && ev.statusCode !== 404) return false;
      if (filter === '4xx' && (ev.statusCode < 400 || ev.statusCode >= 500)) return false;
      if (filter === '5xx' && ev.statusCode < 500) return false;
      if (query && !ev.path.toLowerCase().includes(query) && !ev.error.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });

    // Return newest first
    return filtered.slice(-limit).reverse();
  }

  getStats(): ApiErrorLogStorageStats {
    this.ensureLoadedSync();
    this.pruneInMemory();
    let logFileBytes = 0;
    try {
      if (fs.existsSync(this.logFilePath)) {
        logFileBytes = fs.statSync(this.logFilePath).size;
      }
    } catch {
      logFileBytes = 0;
    }

    let notFound404Count = 0;
    let server5xxCount = 0;
    for (const ev of this.events) {
      if (ev.statusCode === 404) notFound404Count += 1;
      if (ev.statusCode >= 500) server5xxCount += 1;
    }

    const latest = this.events.length > 0 ? this.events[this.events.length - 1] : null;
    return {
      eventCount: this.events.length,
      notFound404Count,
      server5xxCount,
      logFileBytes,
      maxLogFileBytes: this.maxFileBytes,
      retentionHours: Math.round(this.eventTtlMs / (60 * 60 * 1000)),
      lastErrorAt: latest ? latest.timestamp : null,
    };
  }

  async cleanupStaleTempFiles(maxAgeMs = STALE_TEMP_FILE_TTL_MS): Promise<{
    deletedTempFiles: number;
    freedBytes: number;
  }> {
    let deletedTempFiles = 0;
    let freedBytes = 0;
    const now = Date.now();

    for (const dir of this.stagingDirs) {
      let entries;
      try {
        entries = await fsp.readdir(dir, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (!entry.isFile()) continue;
        // Clean tmp-* staging files or abandoned .part upload chunks older than maxAgeMs
        if (!entry.name.startsWith('tmp-') && !entry.name.endsWith('.part')) {
          continue;
        }
        const fullPath = path.join(dir, entry.name);
        const stat = await fsp.stat(fullPath).catch(() => null);
        if (!stat || !stat.isFile()) continue;
        if (now - stat.mtimeMs >= maxAgeMs || maxAgeMs === 0) {
          await fsp.rm(fullPath, { force: true }).catch(() => undefined);
          deletedTempFiles += 1;
          freedBytes += stat.size;
        }
      }
    }

    return { deletedTempFiles, freedBytes };
  }

  async clearAndCleanup(): Promise<StorageCleanupResult> {
    this.ensureLoadedSync();
    const clearedEvents = this.events.length;
    this.events = [];
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }

    let logFreed = 0;
    try {
      const stat = await fsp.stat(this.logFilePath);
      if (stat.isFile()) logFreed = stat.size;
    } catch {
      logFreed = 0;
    }
    await fsp.rm(this.logFilePath, { force: true }).catch(() => undefined);

    const tempCleanup = await this.cleanupStaleTempFiles(STALE_TEMP_FILE_TTL_MS);
    return {
      clearedEvents,
      deletedTempFiles: tempCleanup.deletedTempFiles,
      freedBytes: logFreed + tempCleanup.freedBytes,
    };
  }

  startPeriodicMaintenance(): NodeJS.Timeout {
    // Immediate startup sweep + periodic 15-min cleanup to guard 50 MB server disk
    void this.flushToDisk();
    void this.cleanupStaleTempFiles(STALE_TEMP_FILE_TTL_MS);
    const timer = setInterval(() => {
      this.ensureLoadedSync();
      this.pruneInMemory();
      void this.flushToDisk();
      void this.cleanupStaleTempFiles(STALE_TEMP_FILE_TTL_MS);
    }, 15 * 60 * 1000);
    timer.unref();
    return timer;
  }
}

export const sharedApiErrorLog = new ApiErrorLogStore();
