import { Router, type Response } from 'express';
import { BoundedTtlCache } from '../cache/ttlCache.ts';
import { SERVER_CONFIG } from '../config.ts';
import {
  buildCurriculumCatalog,
  buildDailyAffirmations,
  type CachedPayloadWithEtag,
} from '../data/curriculumCatalog.ts';
import { requireVerifiedAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { enforceNoCacheApi, enforceStrictApiOrigin } from '../middleware/security.ts';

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

export function createApiRouter(): Router {
  const router = Router();

  router.use(enforceStrictApiOrigin);

  // Public lightweight liveness endpoint (zero PII, zero secret exposure)
  router.get('/health', healthRateLimit, enforceNoCacheApi, (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Verified session check (returns minimal auth status, never echoes secrets)
  router.get(
    '/v1/session',
    requireVerifiedAuth,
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

  // Cached & ETag-accelerated O/L & A/L curriculum catalog
  router.get(
    '/v1/catalog',
    requireVerifiedAuth,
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
    requireVerifiedAuth,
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
    requireVerifiedAuth,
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

  // Return clean JSON 404 for unknown API paths
  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
