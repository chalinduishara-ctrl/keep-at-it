import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

export interface R2StorageConfig {
  enabled: boolean;
  accountId: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

function loadFirebaseProjectConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
    if (!parsed.projectId || typeof parsed.projectId !== 'string') {
      throw new Error('Missing projectId in firebase-applet-config.json');
    }
    return {
      projectId: parsed.projectId,
      firestoreDatabaseId: parsed.firestoreDatabaseId,
    };
  } catch (err) {
    console.error('Failed to read Firebase project config:', err instanceof Error ? err.message : err);
    return { projectId: '' };
  }
}

function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const defaults = [
    'https://keep-atit.web.app',
    'https://keep-atit.firebaseapp.com',
    'https://keep-at-it.onrender.com',
  ];
  const entries = (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origins = new Set<string>();
  for (const item of [...defaults, ...entries]) {
    try {
      origins.add(new URL(item).origin.toLowerCase());
    } catch {
      // Ignore malformed origin entries
    }
  }
  return origins;
}

export function parseR2StorageConfig(env: NodeJS.ProcessEnv = process.env): R2StorageConfig {
  const rawAccountId = (env.R2_ACCOUNT_ID ?? '').trim();
  const rawBucketName = (env.R2_BUCKET_NAME ?? '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY ?? '').trim();
  const rawPublicUrl = (env.R2_PUBLIC_BASE_URL ?? '').trim();

  const accountId = /^[a-f0-9]{16,64}$/i.test(rawAccountId) ? rawAccountId : '';
  const bucketName = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(rawBucketName) ? rawBucketName : '';

  let publicBaseUrl = '';
  if (rawPublicUrl) {
    try {
      const parsed = new URL(rawPublicUrl);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
        publicBaseUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
      }
    } catch {
      publicBaseUrl = '';
    }
  }

  const enabled = Boolean(accountId && bucketName && accessKeyId && secretAccessKey);

  return {
    enabled,
    accountId,
    bucketName,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
  };
}

export function parseDataEncryptionKey(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.DATA_ENCRYPTION_KEY ?? '').trim();
  return raw.length >= 16 ? raw : '';
}

export interface McpAuthConfig {
  enabled: boolean;
  token: string;
}

export function parseMcpAuthConfig(env: NodeJS.ProcessEnv = process.env): McpAuthConfig {
  const token = (env.MCP_AUTH_TOKEN ?? '').trim();
  const enabled = token.length >= 24 && !/\s/.test(token);
  return {
    enabled,
    token: enabled ? token : '',
  };
}

const fbConfig = loadFirebaseProjectConfig();

export const SERVER_CONFIG = {
  port: Number(process.env.PORT) || 3000,
  host: '0.0.0.0',
  isProduction: process.env.NODE_ENV === 'production',
  apiOnly: process.env.API_ONLY === 'true',
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  firebaseProjectId: fbConfig.projectId,
  firestoreDatabaseId: fbConfig.firestoreDatabaseId || '(default)',
  r2: parseR2StorageConfig(process.env),
  dataEncryptionKey: parseDataEncryptionKey(process.env),
  mcp: parseMcpAuthConfig(process.env),
  mcpAllowedOrigins: new Set<string>([
    'https://gemini.google.com',
    'https://aistudio.google.com',
  ]),
  maxJsonBodyBytes: '64kb',
  rateLimit: {
    readWindowMs: 60_000,
    readMaxRequests: 180,
    writeWindowMs: 60_000,
    writeMaxRequests: 40,
    healthWindowMs: 60_000,
    healthMaxRequests: 300,
    mcpWindowMs: 60_000,
    mcpMaxRequests: 90,
    maxTrackedKeys: 15_000,
  },
  cache: {
    catalogTtlMs: 5 * 60_000,
    affirmationsTtlMs: 60_000,
    maxEntries: 256,
  },
} as const;

export const ADMIN_EMAILS = new Set<string>([
  'chalinduishara@gmail.com',
]);
