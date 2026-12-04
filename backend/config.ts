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
  endpoint: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  missingFields?: string[];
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

function stripOptionalQuotes(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const defaults = [
    'https://keep-atit.web.app',
    'https://keep-atit.firebaseapp.com',
    'https://keep-at-it.onrender.com',
  ];
  const entries = (raw ?? '')
    .split(',')
    .map((s) => stripOptionalQuotes(s))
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

function resolveR2AccountAndEndpoint(
  rawAccountOrUrl: string,
  rawEndpointUrl: string
): { accountId: string; endpoint: string } {
  const tryExtractFromHost = (candidate: string): { accountId: string; endpoint: string } => {
    const cleaned = stripOptionalQuotes(candidate);
    if (!cleaned) return { accountId: '', endpoint: '' };

    if (/^[a-f0-9]{16,64}$/i.test(cleaned)) {
      return {
        accountId: cleaned.toLowerCase(),
        endpoint: `https://${cleaned.toLowerCase()}.r2.cloudflarestorage.com`,
      };
    }

    const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const parsed = new URL(withScheme);
      const host = parsed.hostname.toLowerCase();
      const match = /^([a-f0-9]{16,64})(?:\.(?:eu|fedramp))?\.r2\.cloudflarestorage\.com$/i.exec(
        host
      );
      if (match) {
        return {
          accountId: match[1].toLowerCase(),
          endpoint: `https://${host}`,
        };
      }
    } catch {
      // Fall through
    }
    return { accountId: '', endpoint: '' };
  };

  const fromAccount = tryExtractFromHost(rawAccountOrUrl);
  const fromEndpoint = tryExtractFromHost(rawEndpointUrl);

  const accountId = fromAccount.accountId || fromEndpoint.accountId;
  const endpoint =
    fromEndpoint.endpoint ||
    fromAccount.endpoint ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  return { accountId, endpoint };
}

export function parseR2StorageConfig(env: NodeJS.ProcessEnv = process.env): R2StorageConfig {
  const rawAccountId = stripOptionalQuotes(env.R2_ACCOUNT_ID);
  const rawEndpoint = stripOptionalQuotes(env.R2_ENDPOINT);
  const rawBucketName = stripOptionalQuotes(env.R2_BUCKET_NAME).toLowerCase();
  const accessKeyId = stripOptionalQuotes(env.R2_ACCESS_KEY_ID);
  const secretAccessKey = stripOptionalQuotes(env.R2_SECRET_ACCESS_KEY);
  const rawPublicUrl = stripOptionalQuotes(env.R2_PUBLIC_BASE_URL);

  const { accountId, endpoint } = resolveR2AccountAndEndpoint(rawAccountId, rawEndpoint);
  const bucketName = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(rawBucketName) ? rawBucketName : '';

  let publicBaseUrl = '';
  if (rawPublicUrl) {
    try {
      const parsed = new URL(rawPublicUrl);
      const isPrivateS3Endpoint = parsed.hostname.toLowerCase().endsWith('.r2.cloudflarestorage.com');
      if (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        !isPrivateS3Endpoint
      ) {
        publicBaseUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
      }
    } catch {
      publicBaseUrl = '';
    }
  }

  const missingFields: string[] = [];
  if (!accountId) missingFields.push('R2_ACCOUNT_ID');
  if (!bucketName) missingFields.push('R2_BUCKET_NAME');
  if (!accessKeyId) missingFields.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingFields.push('R2_SECRET_ACCESS_KEY');

  const enabled = Boolean(accountId && endpoint && bucketName && accessKeyId && secretAccessKey);

  return {
    enabled,
    accountId,
    endpoint,
    bucketName,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
    ...(missingFields.length > 0 ? { missingFields } : {}),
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
