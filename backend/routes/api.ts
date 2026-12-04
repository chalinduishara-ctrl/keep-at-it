import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router, type NextFunction, type RequestHandler, type Response } from 'express';
import { BoundedTtlCache } from '../cache/ttlCache.ts';
import { SERVER_CONFIG } from '../config.ts';
import {
  buildCurriculumCatalog,
  buildDailyAffirmations,
  type CachedPayloadWithEtag,
} from '../data/curriculumCatalog.ts';
import { ApkReleaseStore, ApkUploadError } from '../lib/apkReleaseStore.ts';
import { ApiErrorLogStore, sharedApiErrorLog } from '../lib/apiErrorLog.ts';
import {
  describeR2Failure,
  isR2NotFoundError,
  parseResourceFileKey,
  ResourceFileStore,
  ResourceUploadError,
} from '../lib/resourceFileStore.ts';
import { requireVerifiedAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { enforceNoCacheApi, enforceStrictApiOrigin } from '../middleware/security.ts';

const defaultApkReleaseStore = new ApkReleaseStore({ r2Config: SERVER_CONFIG.r2 });
const defaultResourceFileStore = new ResourceFileStore({ r2Config: SERVER_CONFIG.r2 });
const DOWNLOAD_TICKET_SECRET =
  SERVER_CONFIG.dataEncryptionKey || crypto.randomBytes(32).toString('hex');
const DOWNLOAD_TICKET_TTL_MS = 90_000;

function signResourceDownloadTicket(fileKey: string, uid: string): string {
  const exp = Date.now() + DOWNLOAD_TICKET_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ k: fileKey, u: uid, e: exp }), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', DOWNLOAD_TICKET_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyResourceDownloadTicket(fileKey: string, ticket: string): boolean {
  if (!ticket || ticket.length > 1024) return false;
  const dotIdx = ticket.indexOf('.');
  if (dotIdx <= 0) return false;
  const payload = ticket.slice(0, dotIdx);
  const sig = ticket.slice(dotIdx + 1);
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', DOWNLOAD_TICKET_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      k?: string;
      u?: string;
      e?: number;
    };
    return (
      typeof parsed.k === 'string' &&
      parsed.k === fileKey &&
      typeof parsed.u === 'string' &&
      parsed.u.length > 0 &&
      typeof parsed.e === 'number' &&
      Number.isFinite(parsed.e) &&
      parsed.e >= Date.now()
    );
  } catch {
    return false;
  }
}

function decodeHeaderValue(raw: string | string[] | undefined): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (!first) return '';
  try {
    return decodeURIComponent(first);
  } catch {
    return first;
  }
}

const apiCache = new BoundedTtlCache<CachedPayloadWithEtag<unknown>>(
  SERVER_CONFIG.cache.maxEntries,
  SERVER_CONFIG.cache.catalogTtlMs
);

const healthRateLimit = createRateLimiter({
  windowMs: SERVER_CONFIG.rateLimit.healthWindowMs,
  maxRequests: SERVER_CONFIG.rateLimit.healthMaxRequests,
  maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
  keyPrefix: 'health',
});

const readRateLimit = createRateLimiter({
  windowMs: SERVER_CONFIG.rateLimit.readWindowMs,
  maxRequests: SERVER_CONFIG.rateLimit.readMaxRequests,
  maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
  keyPrefix: 'read',
});

const writeRateLimit = createRateLimiter({
  windowMs: SERVER_CONFIG.rateLimit.writeWindowMs,
  maxRequests: SERVER_CONFIG.rateLimit.writeMaxRequests,
  maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
  keyPrefix: 'write',
});

const apkChunkRateLimit = createRateLimiter({
  windowMs: SERVER_CONFIG.rateLimit.writeWindowMs,
  maxRequests: 120,
  maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
  keyPrefix: 'apk-chunk',
});

// Per-UID anti-abuse cooldown tracking for focus check-ins (bounded)
const focusCooldownMap = new Map<string, number>();
const MAX_FOCUS_TRACKED_USERS = 10_000;

function sendWithEtag<T>(
  req: AuthenticatedRequest,
  res: Response,
  cached: CachedPayloadWithEtag<T>,
  maxAgeSeconds: number
): void {
  res.setHeader('ETag', cached.etag);
  res.setHeader('Cache-Control', `private, max-age=${maxAgeSeconds}, must-revalidate`);
  if (req.headers['if-none-match'] === cached.etag) {
    res.status(304).end();
    return;
  }
  res.status(200).json(cached.payload);
}

export interface CreateApiRouterOptions {
  errorLog?: ApiErrorLogStore;
  resourceFileStore?: ResourceFileStore;
  apkReleaseStore?: ApkReleaseStore;
  authMiddleware?: RequestHandler;
  requirePersistentR2?: boolean;
}

export function createApiRouter(options?: CreateApiRouterOptions): Router {
  const router = Router();
  const errorLog = options?.errorLog ?? sharedApiErrorLog;
  const resourceFileStore = options?.resourceFileStore ?? defaultResourceFileStore;
  const apkReleaseStore = options?.apkReleaseStore ?? defaultApkReleaseStore;
  const authMiddleware = options?.authMiddleware ?? requireVerifiedAuth;
  const requirePersistentR2 =
    options?.requirePersistentR2 ??
    Boolean(process.env.RENDER === 'true' || (SERVER_CONFIG.isProduction && SERVER_CONFIG.apiOnly));

  router.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const origJson = res.json.bind(res);
    let logged = false;
    res.json = ((body?: unknown) => {
      if (!logged && res.statusCode >= 400) {
        logged = true;
        const msg =
          body &&
          typeof body === 'object' &&
          'error' in body &&
          typeof (body as { error?: unknown }).error === 'string'
            ? String((body as { error: string }).error)
            : `HTTP ${res.statusCode}`;
        const queryKey = typeof req.query.key === 'string' ? req.query.key : undefined;
        const bodyKey =
          req.body &&
          typeof req.body === 'object' &&
          !Array.isArray(req.body) &&
          typeof (req.body as { key?: unknown }).key === 'string'
            ? String((req.body as { key: string }).key)
            : undefined;
        errorLog.record({
          method: req.method,
          path: req.originalUrl || req.url,
          statusCode: res.statusCode,
          error: msg,
          userId: req.authUser?.uid,
          fileKey: queryKey ?? bodyKey,
          source: 'api',
        });
      }
      return origJson(body);
    }) as Response['json'];
    next();
  });

  router.use(enforceStrictApiOrigin);

  // Public lightweight liveness endpoint (zero PII, zero secret exposure)
  router.get('/health', healthRateLimit, enforceNoCacheApi, (_req, res) => {
    res.status(200).json({
      status: 'ok',
      storage: resourceFileStore.isR2Enabled ? 'r2' : 'local',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Verified session check (returns minimal auth status, never echoes secrets)
  router.get(
    '/v1/session',
    authMiddleware,
    readRateLimit,
    enforceNoCacheApi,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      res.status(200).json({
        uid: user.uid,
        isAdmin: user.isAdmin,
        emailVerified: user.emailVerified,
        privacyPolicy: 'strict-isolated',
        serverTime: new Date().toISOString(),
      });
    }
  );

  // Scoped AES-256 key derivation for private user workspace & tasks (never cached, zero secret exposure)
  router.get(
    '/v1/security/vault-keys',
    authMiddleware,
    readRateLimit,
    enforceNoCacheApi,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const masterKey = SERVER_CONFIG.dataEncryptionKey;
      if (!masterKey) {
        res.status(200).json({ encryptionEnabled: false, userKey: null });
        return;
      }
      const userKey = crypto
        .createHmac('sha256', masterKey)
        .update(`user:${user.uid}`)
        .digest('base64url');
      res.status(200).json({ encryptionEnabled: true, userKey });
    }
  );

  // Scoped AES-256 key derivation for 1:1 private scholar chat (verified participant-derived only)
  router.post(
    '/v1/security/chat-key',
    authMiddleware,
    readRateLimit,
    enforceNoCacheApi,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const body = req.body as Record<string, unknown> | null;
      const peerUid = typeof body?.peerUid === 'string' ? body.peerUid.trim() : '';
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(peerUid) || peerUid === user.uid) {
        res.status(400).json({ error: 'Valid peer identifier is required.' });
        return;
      }

      const masterKey = SERVER_CONFIG.dataEncryptionKey;
      const chatId = [user.uid, peerUid].sort().join('_').slice(0, 128);
      if (!masterKey) {
        res.status(200).json({ encryptionEnabled: false, chatId, chatKey: null });
        return;
      }

      const chatKey = crypto
        .createHmac('sha256', masterKey)
        .update(`chat:${chatId}`)
        .digest('base64url');
      res.status(200).json({ encryptionEnabled: true, chatId, chatKey });
    }
  );

  // Public Study Notes & Past Papers R2 upload (authenticated users; readable/downloadable by all verified users)
  router.post(
    '/v1/resources/upload',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      if (requirePersistentR2 && !resourceFileStore.isR2Enabled) {
        req.resume();
        const missing = SERVER_CONFIG.r2.missingFields?.join(', ') || 'R2 credentials';
        res.status(503).json({
          error: `Cloudflare R2 storage is not configured on the backend (${missing}). Please configure R2 environment variables on Render.`,
        });
        return;
      }

      const rawFileName = decodeHeaderValue(req.headers['x-resource-filename']);
      const contentLengthHeader = req.headers['content-length'];
      const contentLength =
        typeof contentLengthHeader === 'string' && contentLengthHeader.trim() !== ''
          ? Number(contentLengthHeader)
          : undefined;

      try {
        const stored = await resourceFileStore.saveResourceStream(req, {
          ownerUid: user.uid,
          rawFileName,
          contentLength,
        });
        res.status(201).json(stored);
      } catch (err) {
        req.resume();
        if (err instanceof ResourceUploadError) {
          res.status(err.status === 499 ? 400 : err.status).json({ error: err.message });
          return;
        }
        const reason = describeR2Failure(err);
        console.error('[R2 resource upload failed]', reason);
        res.status(502).json({ error: reason });
      }
    }
  );

  // Issues a short-lived signed download link for native mobile/external browsers
  router.post(
    '/v1/resources/download-ticket',
    authMiddleware,
    readRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const body = req.body as Record<string, unknown> | null;
      const rawKey = typeof body?.key === 'string' ? body.key.trim() : '';
      if (!parseResourceFileKey(rawKey)) {
        res.status(400).json({ error: 'Invalid study file key.' });
        return;
      }
      const target = await resourceFileStore.getDownloadTarget(rawKey, { forceStream: true });
      if (!target) {
        res.status(404).json({ error: 'Study file not found.' });
        return;
      }
      const ticket = signResourceDownloadTicket(rawKey, user.uid);
      res.status(200).json({
        downloadPath: `/api/v1/resources/file?key=${encodeURIComponent(rawKey)}&download=1&ticket=${encodeURIComponent(ticket)}`,
        fileName: target.fileName,
      });
    }
  );

  const resourceTicketOrAuth: RequestHandler = (req: AuthenticatedRequest, res, next) => {
    const rawKey = typeof req.query.key === 'string' ? req.query.key : '';
    const rawTicket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    if (rawTicket && verifyResourceDownloadTicket(rawKey, rawTicket)) {
      next();
      return;
    }
    void authMiddleware(req, res, next);
  };

  const handleResourceDownload =
    (defaultForceDownload: boolean): RequestHandler =>
    async (req: AuthenticatedRequest, res) => {
      const rawKey = typeof req.query.key === 'string' ? req.query.key : '';
      const explicitDownload = req.query.download;
      const wantsDownload =
        explicitDownload === '1' || explicitDownload === 'true'
          ? true
          : explicitDownload === '0' || explicitDownload === 'false'
            ? false
            : defaultForceDownload;
      const wantsStream =
        wantsDownload || req.query.stream === '1' || req.query.stream === 'true';
      const target = await resourceFileStore.getDownloadTarget(rawKey, {
        forceStream: wantsStream,
      });
      if (!target) {
        res.status(404).json({
          error: resourceFileStore.isR2Enabled
            ? 'Study file not found in R2 cloud storage. If it was uploaded from a local preview before R2 sync was active, please re-upload it from the live app.'
            : 'Study file not found.',
        });
        return;
      }

      if (target.kind === 'redirect') {
        res.status(200).json({ redirectUrl: target.redirectUrl, fileName: target.fileName });
        return;
      }

      let stream;
      let resolvedSizeBytes = target.sizeBytes;
      let resolvedContentType = target.contentType;
      try {
        if (target.kind === 'r2-stream') {
          const opened = await target.openStream();
          stream = opened.stream;
          if (opened.contentLength !== undefined) {
            resolvedSizeBytes = opened.contentLength;
          }
        } else {
          stream = fs.createReadStream(target.filePath);
        }
      } catch (err) {
        if (!res.headersSent) {
          if (err instanceof ResourceUploadError) {
            res.status(err.status).json({ error: err.message });
          } else if (isR2NotFoundError(err)) {
            res.status(404).json({
              error:
                'Study file not found in R2 cloud storage. If it was uploaded from a local preview before R2 sync was active, please re-upload it from the live app.',
            });
          } else {
            const reason = describeR2Failure(err);
            console.error('[R2 resource download failed]', reason);
            res.status(502).json({ error: reason });
          }
        }
        return;
      }

      res.setHeader('Content-Type', resolvedContentType);
      res.setHeader(
        'Content-Disposition',
        `${wantsDownload ? 'attachment' : 'inline'}; filename="${target.fileName}"`
      );
      if (resolvedSizeBytes !== undefined) {
        res.setHeader('Content-Length', String(resolvedSizeBytes));
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');

      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Unable to read study file.' });
        } else {
          res.destroy();
        }
      });

      req.on('close', () => {
        if (!stream.destroyed) stream.destroy();
      });

      stream.pipe(res);
    };

  // Authenticated download / preview for uploaded study PDFs & notes (accessible to any verified user)
  router.get(
    '/v1/resources/file',
    readRateLimit,
    enforceNoCacheApi,
    resourceTicketOrAuth,
    handleResourceDownload(false)
  );

  // Direct download alias for clients expecting /v1/resources/download
  router.get(
    '/v1/resources/download',
    readRateLimit,
    enforceNoCacheApi,
    resourceTicketOrAuth,
    handleResourceDownload(true)
  );

  // Owner or admin deletion of uploaded study file from R2 / local storage
  router.delete(
    '/v1/resources/file',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const rawKey = typeof req.query.key === 'string' ? req.query.key : '';
      const parsed = parseResourceFileKey(rawKey);
      if (!parsed) {
        res.status(400).json({ error: 'Invalid study file key.' });
        return;
      }
      if (parsed.ownerUid !== user.uid && !user.isAdmin) {
        res.status(403).json({ error: 'Only the uploader or administrator can delete this file.' });
        return;
      }
      await resourceFileStore.deleteResourceFile(rawKey);
      res.status(200).json({ deleted: true });
    }
  );

  // Cached & ETag-accelerated O/L & A/L curriculum catalog
  router.get(
    '/v1/catalog',
    authMiddleware,
    readRateLimit,
    async (req: AuthenticatedRequest, res) => {
      const cached = await apiCache.getOrSet(
        'catalog:v1',
        () => buildCurriculumCatalog(),
        SERVER_CONFIG.cache.catalogTtlMs
      );
      sendWithEtag(req, res, cached, 300);
    }
  );

  // Cached & ETag-accelerated daily study affirmations
  router.get(
    '/v1/affirmations',
    authMiddleware,
    readRateLimit,
    async (req: AuthenticatedRequest, res) => {
      const todayKey = new Date().toISOString().slice(0, 10);
      const cached = await apiCache.getOrSet(
        `affirmations:${todayKey}`,
        () => buildDailyAffirmations(new Date()),
        SERVER_CONFIG.cache.affirmationsTtlMs
      );
      sendWithEtag(req, res, cached, 60);
    }
  );

  // Server-validated focus session bounds & anti-abuse rate check
  router.post(
    '/v1/focus/validate',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const body = req.body as Record<string, unknown> | null;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

      const rawMinutes = body.minutes;
      const rawComplete = body.completeSession;
      if (rawComplete !== undefined && typeof rawComplete !== 'boolean') {
        res.status(400).json({ error: 'Invalid session completion flag.' });
        return;
      }

      const completeSession = Boolean(rawComplete);
      if (
        typeof rawMinutes !== 'number' ||
        !Number.isFinite(rawMinutes) ||
        rawMinutes < 0 ||
        rawMinutes > 180 ||
        (!completeSession && rawMinutes < 1)
      ) {
        res.status(400).json({ error: 'Focus minutes must be between 1 and 180.' });
        return;
      }

      const now = Date.now();
      const cooldownKey = `${user.uid}:${completeSession ? 'complete' : 'tick'}`;
      const lastLoggedAt = focusCooldownMap.get(cooldownKey) ?? 0;
      if (now - lastLoggedAt < 5_000) {
        res.status(429).json({
          error: 'Please wait a few seconds before logging another focus block.',
        });
        return;
      }

      if (focusCooldownMap.size >= MAX_FOCUS_TRACKED_USERS) {
        const oldest = focusCooldownMap.keys().next().value;
        if (oldest !== undefined) focusCooldownMap.delete(oldest);
      }
      focusCooldownMap.delete(cooldownKey);
      focusCooldownMap.set(cooldownKey, now);

      const acceptedMinutes = Math.max(0, Math.min(180, Math.round(rawMinutes)));
      res.status(200).json({
        acceptedMinutes,
        completeSession,
        validatedAt: new Date(now).toISOString(),
      });
    }
  );

  // Public Android APK release metadata (zero PII)
  router.get('/v1/app-release', readRateLimit, enforceNoCacheApi, async (_req, res) => {
    const release = await apkReleaseStore.readManifest();
    res.status(200).json({
      available: Boolean(release),
      release,
    });
  });

  // Public Android APK binary download (R2 public redirect, R2 stream, or local stream)
  router.get('/v1/app-release/download', readRateLimit, enforceNoCacheApi, async (req, res) => {
    const target = await apkReleaseStore.getDownloadTarget();
    if (!target) {
      res.status(404).json({ error: 'No Android APK release is currently available.' });
      return;
    }

    if (target.kind === 'redirect') {
      void apkReleaseStore.incrementDownloadCount();
      res.redirect(302, target.redirectUrl);
      return;
    }

    const { manifest } = target;
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${manifest.fileName}"`);
    res.setHeader('Content-Length', String(manifest.sizeBytes));
    res.setHeader('X-Content-Type-Options', 'nosniff');

    let stream;
    try {
      stream =
        target.kind === 'r2-stream'
          ? await target.openStream()
          : fs.createReadStream(target.filePath);
    } catch {
      if (!res.headersSent) {
        res.status(404).json({ error: 'Unable to open APK release stream.' });
      }
      return;
    }

    let counted = false;

    const markCounted = () => {
      if (!counted) {
        counted = true;
        void apkReleaseStore.incrementDownloadCount();
      }
    };

    if (target.kind === 'r2-stream') {
      markCounted();
    } else {
      stream.on('open', markCounted);
    }

    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Unable to read APK release file.' });
      } else {
        res.destroy();
      }
    });

    req.on('close', () => {
      if (!stream.destroyed) {
        stream.destroy();
      }
    });

    stream.pipe(res);
  });

  // Admin-only chunked APK upload lifecycle (safe under 32 MB Cloud Run / proxy limits)
  router.post(
    '/v1/app-release/upload/init',
    requireVerifiedAuth,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can upload APK releases.' });
        return;
      }

      const body = req.body as Record<string, unknown> | null;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Invalid upload initialization payload.' });
        return;
      }

      const fileName = typeof body.fileName === 'string' ? body.fileName : '';
      const version = typeof body.version === 'string' ? body.version : '';
      const releaseNotes = typeof body.releaseNotes === 'string' ? body.releaseNotes : '';
      const totalBytes = typeof body.totalBytes === 'number' ? body.totalBytes : Number.NaN;
      const totalChunks = typeof body.totalChunks === 'number' ? body.totalChunks : Number.NaN;

      try {
        const session = await apkReleaseStore.initChunkUpload({
          ownerUid: req.authUser.uid,
          rawFileName: fileName,
          rawVersion: version,
          rawNotes: releaseNotes,
          totalBytes,
          totalChunks,
        });
        res.status(201).json(session);
      } catch (err) {
        if (err instanceof ApkUploadError) {
          res.status(err.status === 499 ? 400 : err.status).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: 'Failed to initialize APK upload.' });
      }
    }
  );

  router.post(
    '/v1/app-release/upload/:uploadId/chunk/:index',
    requireVerifiedAuth,
    apkChunkRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        req.resume();
        res.status(403).json({ error: 'Only the workspace administrator can upload APK releases.' });
        return;
      }

      const uploadId = String(req.params.uploadId ?? '');
      const chunkIndex = Number(req.params.index);
      if (!Number.isInteger(chunkIndex) || chunkIndex < 0) {
        req.resume();
        res.status(400).json({ error: 'Invalid APK upload chunk index.' });
        return;
      }

      try {
        const progress = await apkReleaseStore.appendChunkStream(
          uploadId,
          req.authUser.uid,
          chunkIndex,
          req
        );
        res.status(200).json(progress);
      } catch (err) {
        req.resume();
        if (err instanceof ApkUploadError) {
          res.status(err.status === 499 ? 400 : err.status).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: 'Failed to store APK upload chunk.' });
      }
    }
  );

  router.post(
    '/v1/app-release/upload/:uploadId/complete',
    requireVerifiedAuth,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can upload APK releases.' });
        return;
      }

      const uploadId = String(req.params.uploadId ?? '');
      try {
        const manifest = await apkReleaseStore.completeChunkUpload(uploadId, req.authUser.uid);
        res.status(201).json({
          available: true,
          release: manifest,
        });
      } catch (err) {
        if (err instanceof ApkUploadError) {
          res.status(err.status === 499 ? 400 : err.status).json({ error: err.message });
          return;
        }
        const reason = describeR2Failure(err);
        console.error('[R2 APK upload complete failed]', reason);
        res.status(502).json({ error: reason });
      }
    }
  );

  router.delete(
    '/v1/app-release/upload/:uploadId',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can manage APK uploads.' });
        return;
      }

      const uploadId = String(req.params.uploadId ?? '');
      await apkReleaseStore.abortChunkUpload(uploadId, req.authUser.uid);
      res.status(200).json({ aborted: true });
    }
  );

  // Admin-only single-stream APK upload / replace (kept for small APKs or direct API uploads)
  router.post(
    '/v1/app-release',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        req.resume();
        res.status(403).json({ error: 'Only the workspace administrator can upload APK releases.' });
        return;
      }

      const rawFileName = decodeHeaderValue(req.headers['x-apk-filename']);
      const rawVersion = decodeHeaderValue(req.headers['x-apk-version']);
      const rawNotes = decodeHeaderValue(req.headers['x-apk-notes']);
      const contentLengthHeader = req.headers['content-length'];
      const contentLength =
        typeof contentLengthHeader === 'string' && contentLengthHeader.trim() !== ''
          ? Number(contentLengthHeader)
          : undefined;

      try {
        const manifest = await apkReleaseStore.saveUploadedStream(req, {
          rawFileName,
          rawVersion,
          rawNotes,
          contentLength,
        });
        res.status(201).json({
          available: true,
          release: manifest,
        });
      } catch (err) {
        if (err instanceof ApkUploadError) {
          res.status(err.status === 499 ? 400 : err.status).json({ error: err.message });
          return;
        }
        const reason = describeR2Failure(err);
        console.error('[R2 APK upload failed]', reason);
        res.status(502).json({ error: reason });
      }
    }
  );

  // Admin-only APK deletion (verified Firebase Auth token + admin email required)
  router.delete(
    '/v1/app-release',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can delete APK releases.' });
        return;
      }

      const deleted = await apkReleaseStore.deleteRelease();
      res.status(200).json({
        deleted,
        available: false,
        release: null,
      });
    }
  );

  // Admin-only bounded error/404 diagnostics & storage cleanup
  router.get(
    '/v1/admin/error-events',
    authMiddleware,
    readRateLimit,
    enforceNoCacheApi,
    (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can inspect API error logs.' });
        return;
      }
      const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
      const statusFilter =
        statusParam === '404' || statusParam === '4xx' || statusParam === '5xx'
          ? statusParam
          : 'all';
      const limitRaw = Number(req.query.limit);
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(50, Math.floor(limitRaw))) : 25;
      const events = errorLog.list({ statusFilter, limit });
      res.status(200).json({
        summary: errorLog.getStats(),
        events,
      });
    }
  );

  router.delete(
    '/v1/admin/error-events',
    authMiddleware,
    writeRateLimit,
    enforceNoCacheApi,
    async (req: AuthenticatedRequest, res) => {
      if (!req.authUser?.isAdmin) {
        res.status(403).json({ error: 'Only the workspace administrator can clear API error logs.' });
        return;
      }
      const cleaned = await errorLog.clearAndCleanup();
      res.status(200).json(cleaned);
    }
  );

  // Return clean JSON 404 for unknown API paths
  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
