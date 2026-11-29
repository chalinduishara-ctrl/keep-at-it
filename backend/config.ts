import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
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

const fbConfig = loadFirebaseProjectConfig();

export const SERVER_CONFIG = {
  port: Number(process.env.PORT) || 3000,
  host: '0.0.0.0',
  isProduction: process.env.NODE_ENV === 'production',
  apiOnly: process.env.API_ONLY === 'true',
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  firebaseProjectId: fbConfig.projectId,
  firestoreDatabaseId: fbConfig.firestoreDatabaseId || '(default)',
  maxJsonBodyBytes: '64kb',
  rateLimit: {
    readWindowMs: 60_000,
    readMaxRequests: 180,
    writeWindowMs: 60_000,
    writeMaxRequests: 40,
    healthWindowMs: 60_000,
    healthMaxRequests: 300,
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
