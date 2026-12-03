import crypto from 'node:crypto';
import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { SERVER_CONFIG, type McpAuthConfig } from '../config.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';

const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600; // 30 days
const AUTH_CODE_TTL_SECONDS = 300; // 5 minutes
const CONSENT_NONCE_TTL_SECONDS = 600; // 10 minutes
const CLIENT_REG_TTL_SECONDS = 365 * 24 * 3600;
const MAX_REPLAY_CACHE_ENTRIES = 10_000;

const ALLOWED_REDIRECT_HOSTS = new Set<string>([
  'gemini.google.com',
  'aistudio.google.com',
  'keep-atit.web.app',
  'keep-atit.firebaseapp.com',
  'keep-at-it.onrender.com',
]);

export interface OAuthRouterOptions {
  getMcpAuth?: () => McpAuthConfig;
  allowedOrigins?: Set<string>;
}

interface SignedEnvelope {
  typ: 'client' | 'consent' | 'code' | 'access' | 'refresh';
  iat: number;
  exp: number;
  jti?: string;
  cid?: string;
  csecHash?: string;
  redirectUri?: string;
  redirectUris?: string[];
  codeChallenge?: string;
  scope?: string;
  aud?: string;
  clientName?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function constantTimeDigestMatch(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function deriveOAuthSigningKey(masterSecret: string): Buffer {
  return crypto
    .createHmac('sha256', masterSecret)
    .update('do-at-it:mcp-oauth-2.1:signing-key:v1')
    .digest();
}

function signEnvelope(payload: SignedEnvelope, masterSecret: string): string {
  const key = deriveOAuthSigningKey(masterSecret);
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyEnvelope(
  token: string,
  expectedType: SignedEnvelope['typ'],
  masterSecret: string
): SignedEnvelope | null {
  if (!token || typeof token !== 'string' || token.length > 4096) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf('.')) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const key = deriveOAuthSigningKey(masterSecret);
  const expectedSig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let parsed: SignedEnvelope;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedEnvelope;
  } catch {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.typ !== expectedType ||
    typeof parsed.exp !== 'number' ||
    parsed.exp <= nowSec
  ) {
    return null;
  }
  return parsed;
}

export function resolvePublicOrigin(req: Request): string {
  const rawProto = Array.isArray(req.headers['x-forwarded-proto'])
    ? req.headers['x-forwarded-proto'][0]
    : req.headers['x-forwarded-proto'];
  const protoCandidate = (rawProto ?? req.protocol ?? 'https').split(',')[0].trim().toLowerCase();
  const proto = protoCandidate === 'http' ? 'http' : 'https';

  const rawHost = Array.isArray(req.headers['x-forwarded-host'])
    ? req.headers['x-forwarded-host'][0]
    : req.headers['x-forwarded-host'] || req.headers.host;
  const host = (rawHost ?? 'localhost:3000').split(',')[0].trim();

  // Strip unsafe host characters to prevent Host header injection
  const cleanHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host) ? host : 'localhost:3000';
  const effectiveProto =
    cleanHost.startsWith('localhost') || cleanHost.startsWith('127.0.0.1') ? proto : 'https';
  return `${effectiveProto}://${cleanHost}`;
}

export function isAllowedOAuthRedirectUri(rawUri: string): boolean {
  if (!rawUri || typeof rawUri !== 'string' || rawUri.length > 512) return false;
  let url: URL;
  try {
    url = new URL(rawUri);
  } catch {
    return false;
  }

  if (url.username || url.password || url.hash) return false;

  const host = url.hostname.toLowerCase();
  if (url.protocol === 'http:') {
    return host === 'localhost' || host === '127.0.0.1';
  }
  if (url.protocol !== 'https:') return false;

  if (ALLOWED_REDIRECT_HOSTS.has(host)) return true;
  // Standard Google / Gemini OAuth redirect handlers
  if (/^oauth-redirect(?:-[a-z0-9-]+)?\.googleusercontent\.com$/.test(host)) {
    return true;
  }
  return false;
}

function verifyPkceS256(codeVerifier: string, expectedChallenge: string): boolean {
  if (
    !codeVerifier ||
    typeof codeVerifier !== 'string' ||
    codeVerifier.length < 43 ||
    codeVerifier.length > 128 ||
    !/^[A-Za-z0-9\-._~]+$/.test(codeVerifier)
  ) {
    return false;
  }
  const computed = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(expectedChallenge, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verifies either an OAuth 2.1 access token issued by /oauth/token OR the configured
 * server MCP_AUTH_TOKEN (for CLI/automated callers). Always constant-time and fail-closed.
 */
export function verifyMcpBearerToken(
  providedToken: string,
  authConfig: McpAuthConfig
): { valid: boolean; subject: string; scope: string } {
  if (!authConfig.enabled || !authConfig.token) {
    return { valid: false, subject: '', scope: '' };
  }

  if (constantTimeDigestMatch(providedToken, authConfig.token)) {
    return { valid: true, subject: 'mcp-admin-bearer', scope: 'mcp:tools' };
  }

  const envelope = verifyEnvelope(providedToken, 'access', authConfig.token);
  if (envelope) {
    return {
      valid: true,
      subject: envelope.cid || 'oauth-client',
      scope: envelope.scope || 'mcp:tools',
    };
  }

  return { valid: false, subject: '', scope: '' };
}

export function buildProtectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    bearer_methods_supported: ['header'],
    scopes_supported: ['mcp:tools'],
    resource_name: 'Do at it MCP Automation Server',
  };
}

export function buildAuthorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    scopes_supported: ['mcp:tools'],
    service_documentation: `${origin}/`,
  };
}

export function createWellKnownRouter(): Router {
  const router = Router();
  const discoveryRateLimit = createRateLimiter({
    windowMs: SERVER_CONFIG.rateLimit.readWindowMs,
    maxRequests: SERVER_CONFIG.rateLimit.readMaxRequests,
    maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
    keyPrefix: 'wellknown-oauth',
  });

  router.use(discoveryRateLimit, (req: Request, res: Response, next: NextFunction) => {
    // Discovery documents contain zero PII or secrets and must be readable by OAuth clients
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, MCP-Protocol-Version');
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const sendProtectedResource = (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    res.status(200).json(buildProtectedResourceMetadata(origin));
  };

  const sendAuthServer = (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    res.status(200).json(buildAuthorizationServerMetadata(origin));
  };

  router.get('/oauth-protected-resource', sendProtectedResource);
  router.get('/oauth-protected-resource/mcp', sendProtectedResource);
  router.get('/oauth-authorization-server', sendAuthServer);
  router.get('/oauth-authorization-server/mcp', sendAuthServer);
  router.get('/openid-configuration', sendAuthServer);

  return router;
}

export function createOAuthRouter(options?: OAuthRouterOptions): Router {
  const router = Router();
  const getMcpAuth = options?.getMcpAuth ?? (() => SERVER_CONFIG.mcp);
  const allowedOrigins =
    options?.allowedOrigins ??
    new Set<string>([...SERVER_CONFIG.allowedOrigins, ...SERVER_CONFIG.mcpAllowedOrigins]);

  const oauthRateLimit = createRateLimiter({
    windowMs: SERVER_CONFIG.rateLimit.writeWindowMs,
    maxRequests: 60,
    maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
    keyPrefix: 'oauth',
  });

  // Bounded single-use authorization code replay guard
  const usedAuthCodeIds = new Map<string, number>();
  const recordAndCheckUnusedCode = (jti: string, expSec: number): boolean => {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [id, exp] of usedAuthCodeIds.entries()) {
      if (exp <= nowSec) usedAuthCodeIds.delete(id);
    }
    if (usedAuthCodeIds.has(jti)) return false;
    while (usedAuthCodeIds.size >= MAX_REPLAY_CACHE_ENTRIES) {
      const oldest = usedAuthCodeIds.keys().next().value;
      if (oldest === undefined) break;
      usedAuthCodeIds.delete(oldest);
    }
    usedAuthCodeIds.set(jti, expSec);
    return true;
  };

  router.use(express.urlencoded({ extended: false, limit: '32kb' }));
  router.use(oauthRateLimit);

  // Strict origin allowlist on API-style OAuth endpoints (/register, /token), never wildcard '*'
  router.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');

    if (req.path === '/authorize') {
      res.setHeader('Referrer-Policy', 'same-origin');
    }

    const originHeader = req.headers.origin;
    if (!originHeader || (req.path === '/authorize' && originHeader === 'null')) {
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(originHeader);
    } catch {
      res.status(403).json({ error: 'invalid_origin' });
      return;
    }

    const originHost = parsedOrigin.host.toLowerCase();
    const normalizedOrigin = parsedOrigin.origin.toLowerCase();
    const rawForwardedHost = Array.isArray(req.headers['x-forwarded-host'])
      ? req.headers['x-forwarded-host'][0]
      : req.headers['x-forwarded-host'];
    const rawHost = Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host;
    const sameHosts = new Set(
      [
        (rawForwardedHost ?? '').split(',')[0].trim().toLowerCase(),
        (rawHost ?? '').split(',')[0].trim().toLowerCase(),
        'localhost:3000',
        '127.0.0.1:3000',
      ].filter(Boolean)
    );

    if (!sameHosts.has(originHost) && !allowedOrigins.has(normalizedOrigin)) {
      res.status(403).json({ error: 'origin_not_allowed' });
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', parsedOrigin.origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Fail closed until MCP_AUTH_TOKEN (24+ chars) is set on the server
  router.use((_req: Request, res: Response, next: NextFunction) => {
    const authConfig = getMcpAuth();
    if (!authConfig.enabled || !authConfig.token) {
      res.status(503).json({
        error: 'server_not_configured',
        error_description: 'MCP_AUTH_TOKEN (24+ characters) must be configured on the server.',
      });
      return;
    }
    next();
  });

  // RFC 7591 Dynamic Client Registration (stateless signed client_id so Render restarts stay seamless)
  router.post('/register', (req: Request, res: Response) => {
    const authConfig = getMcpAuth();
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'invalid_client_metadata' });
      return;
    }

    const rawRedirects = body.redirect_uris;
    if (!Array.isArray(rawRedirects) || rawRedirects.length === 0 || rawRedirects.length > 8) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'redirect_uris must be a non-empty array of 1..8 valid URIs.',
      });
      return;
    }

    const redirectUris: string[] = [];
    for (const item of rawRedirects) {
      if (typeof item !== 'string' || !isAllowedOAuthRedirectUri(item)) {
        res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: 'Redirect URI host or scheme is not in the trusted allowlist.',
        });
        return;
      }
      redirectUris.push(item);
    }

    const rawName = typeof body.client_name === 'string' ? body.client_name.trim() : 'Gemini MCP Client';
    const clientName = rawName.slice(0, 80) || 'Gemini MCP Client';
    const authMethod =
      typeof body.token_endpoint_auth_method === 'string'
        ? body.token_endpoint_auth_method
        : 'none';
    const isConfidential = authMethod === 'client_secret_post' || authMethod === 'client_secret_basic';

    const clientSecret = isConfidential ? crypto.randomBytes(24).toString('base64url') : undefined;
    const csecHash = clientSecret
      ? crypto.createHash('sha256').update(clientSecret).digest('hex')
      : undefined;

    const nowSec = Math.floor(Date.now() / 1000);
    const clientId = signEnvelope(
      {
        typ: 'client',
        iat: nowSec,
        exp: nowSec + CLIENT_REG_TTL_SECONDS,
        jti: crypto.randomUUID(),
        redirectUris,
        clientName,
        csecHash,
      },
      authConfig.token
    );

    res.status(201).json({
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret, client_secret_expires_at: 0 } : {}),
      client_id_issued_at: nowSec,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: isConfidential ? authMethod : 'none',
    });
  });

  function renderConsentHtml(params: {
    clientName: string;
    redirectOrigin: string;
    scope: string;
    csrfToken: string;
    errorMessage?: string;
  }): string {
    const safeClient = escapeHtml(params.clientName);
    const safeOrigin = escapeHtml(params.redirectOrigin);
    const safeScope = escapeHtml(params.scope);
    const safeCsrf = escapeHtml(params.csrfToken);
    const errorBanner = params.errorMessage
      ? `<div class="err">${escapeHtml(params.errorMessage)}</div>`
      : '';

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Authorize MCP Access — Do at it</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#ffffff;background-image:radial-gradient(#38bdf8 1.3px,transparent 1.3px);background-size:28px 28px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#0f172a}
  .card{width:100%;max-width:440px;background:rgba(224,242,254,0.92);border:1px solid rgba(56,189,248,0.55);border-radius:20px;padding:28px;box-shadow:0 20px 50px rgba(2,132,199,0.16)}
  h1{margin:0 0 8px;font-size:20px;font-weight:700;color:#0369a1}
  p{margin:0 0 18px;font-size:14px;line-height:1.5;color:#334155}
  .meta{background:rgba(255,255,255,0.8);border:1px solid #bae6fd;border-radius:12px;padding:12px 14px;font-size:13px;margin-bottom:18px}
  .meta div{margin:4px 0}
  label{display:block;font-size:13px;font-weight:600;margin-bottom:6px;color:#0f172a}
  input[type=password]{width:100%;padding:11px 13px;border:1px solid #7dd3fc;border-radius:10px;font-size:14px;background:#fff;margin-bottom:14px}
  .err{background:#fee2e2;border:1px solid #fca5a5;color:#991b1b;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:14px}
  .actions{display:flex;gap:10px}
  button{flex:1;padding:11px 16px;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;border:1px solid transparent}
  .approve{background:#0284c7;color:#fff}
  .deny{background:#fff;color:#334155;border-color:#cbd5e1}
</style>
</head>
<body>
  <div class="card">
    <h1>Authorize Do at it MCP</h1>
    <p><strong>${safeClient}</strong> is requesting permission to run Do at it backend automation tools via MCP.</p>
    <div class="meta">
      <div><strong>Redirect target:</strong> ${safeOrigin}</div>
      <div><strong>Requested scope:</strong> ${safeScope}</div>
    </div>
    ${errorBanner}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="csrf_token" value="${safeCsrf}" />
      <label for="passcode">Server MCP Auth Passcode</label>
      <input id="passcode" name="passcode" type="password" required autocomplete="off" placeholder="Enter your server MCP_AUTH_TOKEN" />
      <div class="actions">
        <button type="submit" name="decision" value="deny" class="deny" formnovalidate>Deny</button>
        <button type="submit" name="decision" value="approve" class="approve">Approve Connection</button>
      </div>
    </form>
  </div>
</body>
</html>`;
  }

  function buildConsentCsp(redirectOrigin: string): string {
    const safeOriginToken = /^https?:\/\/[^\s;,'"]+$/.test(redirectOrigin) ? redirectOrigin : '';
    const formTargets = Array.from(
      new Set(
        [
          "'self'",
          safeOriginToken,
          'https://gemini.google.com',
          'https://aistudio.google.com',
          'https://accounts.google.com',
        ].filter(Boolean)
      )
    ).join(' ');
    return `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action ${formTargets}`;
  }

  // OAuth 2.1 Authorization Endpoint (PKCE S256 required)
  router.get('/authorize', (req: Request, res: Response) => {
    const authConfig = getMcpAuth();
    const responseType = typeof req.query.response_type === 'string' ? req.query.response_type : '';
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id.trim() : '';
    const redirectUri = typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri.trim() : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const codeChallenge =
      typeof req.query.code_challenge === 'string' ? req.query.code_challenge.trim() : '';
    const codeChallengeMethod =
      typeof req.query.code_challenge_method === 'string' ? req.query.code_challenge_method : '';
    const scope = typeof req.query.scope === 'string' && req.query.scope.trim()
      ? req.query.scope.trim().slice(0, 120)
      : 'mcp:tools';

    if (responseType !== 'code') {
      res.status(400).send('Unsupported response_type; expected "code".');
      return;
    }

    const clientEnv = verifyEnvelope(clientId, 'client', authConfig.token);
    if (!clientEnv || !Array.isArray(clientEnv.redirectUris)) {
      res.status(400).send('Invalid or expired client_id.');
      return;
    }

    if (!isAllowedOAuthRedirectUri(redirectUri) || !clientEnv.redirectUris.includes(redirectUri)) {
      res.status(400).send('redirect_uri does not match registered client allowlist.');
      return;
    }

    if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9\-_]{43,128}$/.test(codeChallenge)) {
      res.status(400).send('OAuth 2.1 requires a valid PKCE S256 code_challenge.');
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const csrfToken = signEnvelope(
      {
        typ: 'consent',
        iat: nowSec,
        exp: nowSec + CONSENT_NONCE_TTL_SECONDS,
        cid: clientId,
        redirectUri,
        codeChallenge,
        scope,
        clientName: clientEnv.clientName || 'Gemini MCP Client',
        // Reuse aud temporarily to bind optional state safely inside signed CSRF envelope
        aud: state.slice(0, 512),
      },
      authConfig.token
    );

    const redirectOrigin = new URL(redirectUri).origin;
    res.setHeader('Content-Security-Policy', buildConsentCsp(redirectOrigin));
    res.status(200).type('html').send(
      renderConsentHtml({
        clientName: clientEnv.clientName || 'Gemini MCP Client',
        redirectOrigin,
        scope,
        csrfToken,
      })
    );
  });

  // Consent decision handler (verifies signed CSRF envelope + constant-time MCP_AUTH_TOKEN passcode)
  router.post('/authorize', (req: Request, res: Response) => {
    const authConfig = getMcpAuth();
    const body = req.body as Record<string, unknown> | null;
    const csrfToken = typeof body?.csrf_token === 'string' ? body.csrf_token : '';
    const decision = typeof body?.decision === 'string' ? body.decision : '';
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';

    const consent = verifyEnvelope(csrfToken, 'consent', authConfig.token);
    if (!consent || !consent.redirectUri || !consent.cid || !consent.codeChallenge) {
      res.status(400).send('Authorization session expired. Please retry connecting from Gemini.');
      return;
    }

    if (!isAllowedOAuthRedirectUri(consent.redirectUri)) {
      res.status(400).send('Invalid redirect target.');
      return;
    }

    const targetUrl = new URL(consent.redirectUri);
    const originalState = consent.aud ?? '';

    if (decision === 'deny') {
      targetUrl.searchParams.set('error', 'access_denied');
      if (originalState) targetUrl.searchParams.set('state', originalState);
      res.redirect(302, targetUrl.toString());
      return;
    }

    if (!passcode || !constantTimeDigestMatch(passcode, authConfig.token)) {
      res.setHeader('Content-Security-Policy', buildConsentCsp(targetUrl.origin));
      res.status(401).type('html').send(
        renderConsentHtml({
          clientName: consent.clientName || 'Gemini MCP Client',
          redirectOrigin: targetUrl.origin,
          scope: consent.scope || 'mcp:tools',
          csrfToken,
          errorMessage: 'Incorrect server passcode. Enter the MCP_AUTH_TOKEN configured on Render.',
        })
      );
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const authCode = signEnvelope(
      {
        typ: 'code',
        iat: nowSec,
        exp: nowSec + AUTH_CODE_TTL_SECONDS,
        jti: crypto.randomUUID(),
        cid: consent.cid,
        redirectUri: consent.redirectUri,
        codeChallenge: consent.codeChallenge,
        scope: consent.scope || 'mcp:tools',
      },
      authConfig.token
    );

    targetUrl.searchParams.set('code', authCode);
    if (originalState) targetUrl.searchParams.set('state', originalState);
    res.redirect(302, targetUrl.toString());
  });

  // OAuth 2.1 Token Endpoint (supports authorization_code + PKCE S256 and refresh_token)
  router.post('/token', (req: Request, res: Response) => {
    const authConfig = getMcpAuth();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const grantType = typeof body.grant_type === 'string' ? body.grant_type : '';

    // Support both HTTP Basic and client_secret_post client credentials
    let clientId = typeof body.client_id === 'string' ? body.client_id.trim() : '';
    let clientSecret = typeof body.client_secret === 'string' ? body.client_secret : '';
    const basicHeader = req.headers.authorization;
    if (basicHeader && basicHeader.startsWith('Basic ')) {
      try {
        const decoded = Buffer.from(basicHeader.slice(6).trim(), 'base64').toString('utf8');
        const colon = decoded.indexOf(':');
        if (colon > 0) {
          clientId = clientId || decodeURIComponent(decoded.slice(0, colon));
          clientSecret = clientSecret || decodeURIComponent(decoded.slice(colon + 1));
        }
      } catch {
        res.status(400).json({ error: 'invalid_client' });
        return;
      }
    }

    if (grantType === 'authorization_code') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
      const codeVerifier = typeof body.code_verifier === 'string' ? body.code_verifier.trim() : '';

      const codeEnv = verifyEnvelope(code, 'code', authConfig.token);
      if (!codeEnv || !codeEnv.jti || !codeEnv.cid || !codeEnv.codeChallenge) {
        res.status(400).json({ error: 'invalid_grant' });
        return;
      }

      if (!recordAndCheckUnusedCode(codeEnv.jti, codeEnv.exp)) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Code already used.' });
        return;
      }

      if (clientId && clientId !== codeEnv.cid) {
        res.status(400).json({ error: 'invalid_client' });
        return;
      }

      const clientEnv = verifyEnvelope(codeEnv.cid, 'client', authConfig.token);
      if (!clientEnv) {
        res.status(400).json({ error: 'invalid_client' });
        return;
      }

      if (clientEnv.csecHash) {
        const providedHash = crypto.createHash('sha256').update(clientSecret).digest('hex');
        const a = Buffer.from(providedHash, 'utf8');
        const b = Buffer.from(clientEnv.csecHash, 'utf8');
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          res.status(401).json({ error: 'invalid_client' });
          return;
        }
      }

      if (codeEnv.redirectUri && redirectUri !== codeEnv.redirectUri) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'redirect_uri mismatch.' });
        return;
      }

      if (!verifyPkceS256(codeVerifier, codeEnv.codeChallenge)) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE verification failed.' });
        return;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const origin = resolvePublicOrigin(req);
      const scope = codeEnv.scope || 'mcp:tools';

      const accessToken = signEnvelope(
        {
          typ: 'access',
          iat: nowSec,
          exp: nowSec + ACCESS_TOKEN_TTL_SECONDS,
          jti: crypto.randomUUID(),
          cid: codeEnv.cid,
          scope,
          aud: `${origin}/mcp`,
        },
        authConfig.token
      );

      const refreshToken = signEnvelope(
        {
          typ: 'refresh',
          iat: nowSec,
          exp: nowSec + REFRESH_TOKEN_TTL_SECONDS,
          jti: crypto.randomUUID(),
          cid: codeEnv.cid,
          scope,
          aud: `${origin}/mcp`,
        },
        authConfig.token
      );

      res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: refreshToken,
        scope,
      });
      return;
    }

    if (grantType === 'refresh_token') {
      const refreshRaw =
        typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
      const refreshEnv = verifyEnvelope(refreshRaw, 'refresh', authConfig.token);
      if (!refreshEnv || !refreshEnv.cid) {
        res.status(400).json({ error: 'invalid_grant' });
        return;
      }
      if (clientId && clientId !== refreshEnv.cid) {
        res.status(400).json({ error: 'invalid_client' });
        return;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const origin = resolvePublicOrigin(req);
      const scope = refreshEnv.scope || 'mcp:tools';

      const accessToken = signEnvelope(
        {
          typ: 'access',
          iat: nowSec,
          exp: nowSec + ACCESS_TOKEN_TTL_SECONDS,
          jti: crypto.randomUUID(),
          cid: refreshEnv.cid,
          scope,
          aud: `${origin}/mcp`,
        },
        authConfig.token
      );

      const nextRefreshToken = signEnvelope(
        {
          typ: 'refresh',
          iat: nowSec,
          exp: nowSec + REFRESH_TOKEN_TTL_SECONDS,
          jti: crypto.randomUUID(),
          cid: refreshEnv.cid,
          scope,
          aud: `${origin}/mcp`,
        },
        authConfig.token
      );

      res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: nextRefreshToken,
        scope,
      });
      return;
    }

    res.status(400).json({ error: 'unsupported_grant_type' });
  });

  return router;
}
