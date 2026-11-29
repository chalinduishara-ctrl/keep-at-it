import type { NextFunction, Request, Response } from 'express';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys: number;
  keyPrefix: string;
}

function getClientIp(req: Request): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return ip.slice(0, 64);
}

/**
 * Bounded sliding-window rate limiter keyed by authenticated UID (when present)
 * and client IP to protect backend endpoints under heavy traffic or bursts.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateLimitBucket>();
  let lastSweep = Date.now();

  const sweepExpired = (now: number) => {
    if (now - lastSweep < options.windowMs && buckets.size < options.maxTrackedKeys) {
      return;
    }
    lastSweep = now;
    for (const [key, bucket] of buckets.entries()) {
      if (now >= bucket.resetAt) {
        buckets.delete(key);
      }
    }
    // Enforce hard memory cap even under IP-spray floods
    while (buckets.size >= options.maxTrackedKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    sweepExpired(now);

    const authUid = (req as Request & { authUser?: { uid: string } }).authUser?.uid;
    const identity = authUid ? `uid:${authUid}` : `ip:${getClientIp(req)}`;
    const bucketKey = `${options.keyPrefix}:${identity}`;

    let bucket = buckets.get(bucketKey);
    if (!bucket || now >= bucket.resetAt) {
      bucket = {
        count: 0,
        resetAt: now + options.windowMs,
      };
    }

    bucket.count += 1;
    // Refresh insertion order for LRU eviction safety
    buckets.delete(bucketKey);
    buckets.set(bucketKey, bucket);

    const remaining = Math.max(0, options.maxRequests - bucket.count);
    const resetSeconds = Math.ceil((bucket.resetAt - now) / 1000);

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetSeconds));

    if (bucket.count > options.maxRequests) {
      res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
      res.status(429).json({
        error: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSeconds: Math.max(1, resetSeconds),
      });
      return;
    }

    next();
  };
}
