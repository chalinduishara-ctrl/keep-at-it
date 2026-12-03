import type { NextFunction, Request, Response } from 'express';
import { SERVER_CONFIG } from '../config.ts';

/**
 * Sets privacy-preserving and security-hardening headers across all responses.
 * Intentionally avoids X-Frame-Options so AI Studio preview iframe embedding remains intact,
 * and allows Google OAuth popups via Cross-Origin-Opener-Policy: same-origin-allow-popups.
 */
export function applySecurityAndPrivacyHeaders(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), payment=(), usb=()'
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
}

function normalizeHostHeader(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').split(',')[0].trim().toLowerCase();
}

/**
 * Blocks unauthorized cross-origin browser requests to /api/* without using wildcard CORS.
 */
export function enforceStrictApiOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('Vary', 'Origin');
  const originHeader = req.headers.origin;
  if (!originHeader) {
    next();
    return;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const originHost = parsedOrigin.host.toLowerCase();
  const normalizedOrigin = parsedOrigin.origin.toLowerCase();
  const forwardedHost = normalizeHostHeader(req.headers['x-forwarded-host']);
  const hostHeader = normalizeHostHeader(req.headers.host);
  const allowedHosts = new Set(
    [forwardedHost, hostHeader, 'localhost:3000', '127.0.0.1:3000'].filter(Boolean)
  );

  if (!allowedHosts.has(originHost) && !SERVER_CONFIG.allowedOrigins.has(normalizedOrigin)) {
    res.status(403).json({ error: 'Cross-origin API access denied.' });
    return;
  }

  res.setHeader('Access-Control-Allow-Origin', parsedOrigin.origin);
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-Apk-Filename, X-Apk-Version, X-Apk-Notes, X-Resource-Filename'
  );
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

/**
 * Prevents shared caches or browser history caches from storing private user responses.
 */
export function enforceNoCacheApi(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('Cache-Control', 'no-store, private, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  next();
}
