import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { SERVER_CONFIG, type McpAuthConfig } from '../config.ts';
import { buildCurriculumCatalog, buildDailyAffirmations } from '../data/curriculumCatalog.ts';
import { ApkReleaseStore } from '../lib/apkReleaseStore.ts';
import { ApiErrorLogStore, sharedApiErrorLog } from '../lib/apiErrorLog.ts';
import { resolvePublicOrigin, verifyMcpBearerToken } from '../lib/mcpOAuth.ts';
import { ResourceFileStore, ResourceUploadError } from '../lib/resourceFileStore.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { evaluateMathExpression } from '../../src/utils/calculator.ts';
import {
  createDefaultSmartTimetableConfig,
  generateSmartTimetable,
  type PreferredStudyTime,
  type StudyPacing,
  type SubjectPriorityLevel,
} from '../../src/utils/smartTimetableGenerator.ts';
import type { StudyLevel } from '../../src/types/edux.ts';

const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2025-03-26', '2025-06-18', '2024-11-05']);
const DEFAULT_PROTOCOL_VERSION = '2025-03-26';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 500;
const MAX_NOTE_CONTENT_BYTES = 256 * 1024;
const SAFE_UID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface McpToolDefinition {
  name: string;
  description: string;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
  };
  inputSchema: Record<string, unknown>;
}

export interface CreateMcpRouterOptions {
  getMcpAuth?: () => McpAuthConfig;
  apkReleaseStore?: ApkReleaseStore;
  resourceFileStore?: ResourceFileStore;
  errorLog?: ApiErrorLogStore;
  isR2Enabled?: () => boolean;
  isEncryptionEnabled?: () => boolean;
  allowedOrigins?: Set<string>;
}

function normalizeHostHeader(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').split(',')[0].trim().toLowerCase();
}

function jsonRpcSuccess(id: string | number | null, result: unknown) {
  return {
    jsonrpc: '2.0' as const,
    id,
    result,
  };
}

function jsonRpcError(id: string | number | null, code: number, message: string) {
  return {
    jsonrpc: '2.0' as const,
    id,
    error: { code, message },
  };
}

function asPlainObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function readOptionalBoundedString(
  obj: Record<string, unknown>,
  key: string,
  maxLen: number
): string | undefined {
  const val = obj[key];
  if (val === undefined) return undefined;
  if (typeof val !== 'string') {
    throw new Error(`Parameter "${key}" must be a string.`);
  }
  const trimmed = val.trim();
  if (trimmed.length > maxLen) {
    throw new Error(`Parameter "${key}" exceeds maximum length of ${maxLen}.`);
  }
  return trimmed;
}

function readOptionalFiniteInt(
  obj: Record<string, unknown>,
  key: string,
  min: number,
  max: number
): number | undefined {
  const val = obj[key];
  if (val === undefined) return undefined;
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new Error(`Parameter "${key}" must be a finite number.`);
  }
  const intVal = Math.round(val);
  if (intVal < min || intVal > max) {
    throw new Error(`Parameter "${key}" must be between ${min} and ${max}.`);
  }
  return intVal;
}

function readOptionalStringArray(
  obj: Record<string, unknown>,
  key: string,
  maxItems: number,
  maxItemLen: number
): string[] | undefined {
  const val = obj[key];
  if (val === undefined) return undefined;
  if (!Array.isArray(val) || val.length > maxItems) {
    throw new Error(`Parameter "${key}" must be an array of at most ${maxItems} items.`);
  }
  return val.map((item) => {
    if (typeof item !== 'string') {
      throw new Error(`All items in "${key}" must be strings.`);
    }
    const clean = item.trim();
    if (!clean || clean.length > maxItemLen) {
      throw new Error(`Items in "${key}" must be 1..${maxItemLen} characters.`);
    }
    return clean;
  });
}

const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'get_workspace_status',
    description:
      'Check Do at it backend health, R2 object storage readiness, encryption vault readiness, and APK availability without exposing secrets.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_curriculum_catalog',
    description:
      'Fetch the Sri Lankan G.C.E. O/L and A/L subject catalog and A/L study streams, optionally filtered by study level or keyword.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        level: {
          type: 'string',
          enum: ['ol', 'al'],
          description: 'Optional curriculum level filter ("ol" or "al").',
        },
        query: {
          type: 'string',
          description: 'Optional keyword filter matching subject name or ID.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_daily_affirmation',
    description: "Get today's scholar focus affirmation and academic motivation prompts.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'calculate_math',
    description:
      'Safely evaluate arithmetic and scientific math expressions (supports +, -, *, /, ^, %, sqrt, sin, cos, tan, log, ln, abs, pi, e).',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: 'Math expression to evaluate, e.g. "sqrt(144) + sin(30) * 10".',
        },
      },
      required: ['expression'],
      additionalProperties: false,
    },
  },
  {
    name: 'generate_study_timetable',
    description:
      'Generate a balanced weekly O/L or A/L study timetable respecting school hours, meals, recharge breaks, exam countdown, and preferred study hours.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        studyLevel: {
          type: 'string',
          enum: ['ol', 'al'],
          description: 'Target curriculum level ("ol" or "al").',
        },
        subjectIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of subject IDs (e.g. ["al-maths", "al-physics", "al-chem"]).',
        },
        weakSubjects: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional subject names to give extra focus priority.',
        },
        preferredTime: {
          type: 'string',
          enum: ['early_bird', 'afternoon', 'night_owl', 'balanced'],
        },
        pacing: {
          type: 'string',
          enum: ['gentle', 'balanced', 'sprint'],
        },
        weekdayStudyHours: { type: 'number', description: 'Hours per weekday (1..7).' },
        weekendStudyHours: { type: 'number', description: 'Hours per weekend day (1..9).' },
        daysUntilExam: { type: 'number', description: 'Days remaining before exam (1..365).' },
        examName: { type: 'string', description: 'Exam title, e.g. "2027 A/L Physics Mock".' },
        hasSchool: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_apk_release_status',
    description:
      'Inspect the latest published Do at it Android APK release version, file size, SHA-256 checksum, download count, and release notes.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_study_files',
    description:
      'List shared study PDFs, notes, and uploaded files stored in the backend R2/object store with metadata and keys. All listed files are readable and downloadable by any verified user; ownerUid is only a storage folder prefix.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        ownerUid: {
          type: 'string',
          description: 'Optional alphanumeric uploader folder prefix filter.',
        },
        limit: {
          type: 'number',
          description: 'Maximum files to return (1..50).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'publish_study_note_to_r2',
    description:
      'Publish a formatted Markdown study note file into Cloudflare R2 / backend study storage with filename sanitization and size validation. (To appear in the Studies Library UI cards, also register metadata in Firestore resources.)',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short study note title (3..120 chars).' },
        subjectName: { type: 'string', description: 'Subject name, e.g. "Physics".' },
        level: { type: 'string', enum: ['ol', 'al'] },
        content: { type: 'string', description: 'Markdown or plain-text study note content.' },
        ownerUid: {
          type: 'string',
          description: 'Optional safe namespace ID (defaults to "mcp-automation").',
        },
      },
      required: ['title', 'subjectName', 'content'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_recent_api_errors',
    description:
      'Inspect recent backend HTTP 404 (Not Found), 4xx, and 5xx error events (timestamp, method, path, statusCode, error, userId, fileKey) along with bounded log storage size.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        statusFilter: {
          type: 'string',
          enum: ['all', '404', '4xx', '5xx'],
          description: 'Filter events by status category ("all", "404", "4xx", or "5xx").',
        },
        pathContains: {
          type: 'string',
          description: 'Optional substring filter matching request path or error message.',
        },
        limit: {
          type: 'number',
          description: 'Maximum error events to return (1..50).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'clear_api_error_logs',
    description:
      'Delete recorded API error log files and clean up any abandoned temporary staging files to keep backend server disk usage minimal.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
];

export function createMcpRouter(options?: CreateMcpRouterOptions): Router {
  const router = Router();
  const getMcpAuth = options?.getMcpAuth ?? (() => SERVER_CONFIG.mcp);
  const apkReleaseStore =
    options?.apkReleaseStore ?? new ApkReleaseStore({ r2Config: SERVER_CONFIG.r2 });
  const resourceFileStore =
    options?.resourceFileStore ?? new ResourceFileStore({ r2Config: SERVER_CONFIG.r2 });
  const errorLog = options?.errorLog ?? sharedApiErrorLog;
  const isR2Enabled = options?.isR2Enabled ?? (() => SERVER_CONFIG.r2.enabled);
  const isEncryptionEnabled =
    options?.isEncryptionEnabled ?? (() => Boolean(SERVER_CONFIG.dataEncryptionKey));
  const extraAllowedOrigins =
    options?.allowedOrigins ??
    new Set<string>([...SERVER_CONFIG.allowedOrigins, ...SERVER_CONFIG.mcpAllowedOrigins]);

  const mcpRateLimit = createRateLimiter({
    windowMs: SERVER_CONFIG.rateLimit.mcpWindowMs,
    maxRequests: SERVER_CONFIG.rateLimit.mcpMaxRequests,
    maxTrackedKeys: SERVER_CONFIG.rateLimit.maxTrackedKeys,
    keyPrefix: 'mcp',
  });

  const activeSessions = new Map<string, { createdAt: number; lastSeenAt: number }>();

  const sweepSessions = (now: number) => {
    for (const [sid, meta] of activeSessions.entries()) {
      if (now - meta.lastSeenAt > SESSION_TTL_MS) {
        activeSessions.delete(sid);
      }
    }
    while (activeSessions.size >= MAX_ACTIVE_SESSIONS) {
      const oldest = activeSessions.keys().next().value;
      if (oldest === undefined) break;
      activeSessions.delete(oldest);
    }
  };

  // Strict Origin guard for /mcp: permits server-to-server calls (no Origin) or exact allowlisted origins (never '*')
  router.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');

    const originHeader = req.headers.origin;
    if (!originHeader) {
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
      res.status(403).json(jsonRpcError(null, -32003, 'Invalid request origin.'));
      return;
    }

    const originHost = parsedOrigin.host.toLowerCase();
    const normalizedOrigin = parsedOrigin.origin.toLowerCase();
    const forwardedHost = normalizeHostHeader(req.headers['x-forwarded-host']);
    const hostHeader = normalizeHostHeader(req.headers.host);
    const sameHosts = new Set(
      [forwardedHost, hostHeader, 'localhost:3000', '127.0.0.1:3000'].filter(Boolean)
    );

    if (!sameHosts.has(originHost) && !extraAllowedOrigins.has(normalizedOrigin)) {
      res.status(403).json(jsonRpcError(null, -32003, 'Cross-origin MCP access denied.'));
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', parsedOrigin.origin);
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  // Fail-closed constant-time OAuth 2.1 / Bearer token guard + rate limit
  router.use(mcpRateLimit, (req: Request, res: Response, next: NextFunction) => {
    const authConfig = getMcpAuth();
    if (!authConfig.enabled || !authConfig.token) {
      res
        .status(503)
        .json(
          jsonRpcError(
            null,
            -32002,
            'MCP server is disabled until MCP_AUTH_TOKEN (24+ characters) is configured on the server.'
          )
        );
      return;
    }

    const resourceMetaUrl = `${resolvePublicOrigin(req)}/.well-known/oauth-protected-resource`;
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="do-at-it-mcp", resource_metadata="${resourceMetaUrl}", scope="mcp:tools"`
      );
      res.status(401).json(jsonRpcError(null, -32001, 'OAuth 2.1 Bearer authentication required.'));
      return;
    }

    const providedToken = header.slice(7).trim();
    const verified = providedToken ? verifyMcpBearerToken(providedToken, authConfig) : null;
    if (!verified || !verified.valid) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="do-at-it-mcp", error="invalid_token", resource_metadata="${resourceMetaUrl}", scope="mcp:tools"`
      );
      res.status(401).json(jsonRpcError(null, -32001, 'Invalid or expired MCP Bearer token.'));
      return;
    }

    next();
  });

  async function executeTool(
    toolName: string,
    rawArgs: Record<string, unknown>
  ): Promise<{ isError?: boolean; data: unknown; text: string }> {
    switch (toolName) {
      case 'get_workspace_status': {
        const release = await apkReleaseStore.readManifest().catch(() => null);
        const errorStats = errorLog.getStats();
        const latestEvent = errorLog.list({ limit: 1 })[0] ?? null;
        const status = {
          service: 'do-at-it-backend',
          mcpProtocol: DEFAULT_PROTOCOL_VERSION,
          status: 'ok',
          uptimeSeconds: Math.floor(process.uptime()),
          r2StorageEnabled: isR2Enabled(),
          encryptionVaultEnabled: isEncryptionEnabled(),
          apkAvailable: Boolean(release),
          apkVersion: release?.version ?? null,
          recentApiErrors: {
            ...errorStats,
            latestError: latestEvent
              ? {
                  timestamp: latestEvent.timestamp,
                  method: latestEvent.method,
                  path: latestEvent.path,
                  statusCode: latestEvent.statusCode,
                  error: latestEvent.error,
                }
              : null,
          },
          serverTime: new Date().toISOString(),
        };
        return { data: status, text: JSON.stringify(status, null, 2) };
      }

      case 'get_curriculum_catalog': {
        const level = readOptionalBoundedString(rawArgs, 'level', 8);
        if (level !== undefined && level !== 'ol' && level !== 'al') {
          throw new Error('Parameter "level" must be "ol" or "al".');
        }
        const query = (readOptionalBoundedString(rawArgs, 'query', 80) ?? '').toLowerCase();
        const { payload } = buildCurriculumCatalog();
        const filterSubjects = <T extends { id: string; name: string }>(list: readonly T[]) =>
          query
            ? list.filter(
                (s) => s.name.toLowerCase().includes(query) || s.id.toLowerCase().includes(query)
              )
            : [...list];

        const result = {
          olSubjects: level === 'al' ? [] : filterSubjects(payload.olSubjects),
          alSubjects: level === 'ol' ? [] : filterSubjects(payload.alSubjects),
          alStreams: level === 'ol' ? [] : payload.alStreams,
        };
        return { data: result, text: JSON.stringify(result, null, 2) };
      }

      case 'get_daily_affirmation': {
        const { payload } = buildDailyAffirmations(new Date());
        return { data: payload, text: JSON.stringify(payload, null, 2) };
      }

      case 'calculate_math': {
        const expr = readOptionalBoundedString(rawArgs, 'expression', 240);
        if (!expr) {
          throw new Error('Parameter "expression" is required.');
        }
        const evaluated = evaluateMathExpression(expr);
        if (!evaluated.ok) {
          return {
            isError: true,
            data: evaluated,
            text: evaluated.error || 'Could not evaluate expression.',
          };
        }
        return {
          data: evaluated,
          text: `${expr} = ${evaluated.formatted}`,
        };
      }

      case 'generate_study_timetable': {
        const rawLevel = readOptionalBoundedString(rawArgs, 'studyLevel', 8);
        if (rawLevel !== undefined && rawLevel !== 'ol' && rawLevel !== 'al') {
          throw new Error('Parameter "studyLevel" must be "ol" or "al".');
        }
        const studyLevel: StudyLevel = rawLevel === 'ol' ? 'ol' : 'al';
        const subjectIds = readOptionalStringArray(rawArgs, 'subjectIds', 10, 64);
        const weakSubjects = new Set(
          (readOptionalStringArray(rawArgs, 'weakSubjects', 10, 80) ?? []).map((s) =>
            s.toLowerCase()
          )
        );
        const preferredTimeRaw = readOptionalBoundedString(rawArgs, 'preferredTime', 24);
        const allowedPreferred = new Set<PreferredStudyTime>([
          'early_bird',
          'afternoon',
          'night_owl',
          'balanced',
        ]);
        if (preferredTimeRaw && !allowedPreferred.has(preferredTimeRaw as PreferredStudyTime)) {
          throw new Error('Invalid "preferredTime" option.');
        }
        const pacingRaw = readOptionalBoundedString(rawArgs, 'pacing', 24);
        const allowedPacing = new Set<StudyPacing>(['gentle', 'balanced', 'sprint']);
        if (pacingRaw && !allowedPacing.has(pacingRaw as StudyPacing)) {
          throw new Error('Invalid "pacing" option.');
        }

        const baseConfig = createDefaultSmartTimetableConfig(studyLevel, subjectIds);
        const weekdayHours = readOptionalFiniteInt(rawArgs, 'weekdayStudyHours', 1, 7);
        const weekendHours = readOptionalFiniteInt(rawArgs, 'weekendStudyHours', 1, 9);
        const daysUntilExam = readOptionalFiniteInt(rawArgs, 'daysUntilExam', 1, 365);
        const examName = readOptionalBoundedString(rawArgs, 'examName', 100);
        if (rawArgs.hasSchool !== undefined && typeof rawArgs.hasSchool !== 'boolean') {
          throw new Error('Parameter "hasSchool" must be a boolean.');
        }

        const config = {
          ...baseConfig,
          preferredTime: (preferredTimeRaw as PreferredStudyTime | undefined) ?? baseConfig.preferredTime,
          pacing: (pacingRaw as StudyPacing | undefined) ?? baseConfig.pacing,
          weekdayStudyHours: weekdayHours ?? baseConfig.weekdayStudyHours,
          weekendStudyHours: weekendHours ?? baseConfig.weekendStudyHours,
          daysUntilExam: daysUntilExam ?? baseConfig.daysUntilExam,
          examName: examName || baseConfig.examName,
          hasSchool: typeof rawArgs.hasSchool === 'boolean' ? rawArgs.hasSchool : baseConfig.hasSchool,
          subjectPreferences: baseConfig.subjectPreferences.map((pref) => ({
            subject: pref.subject,
            priority: (weakSubjects.has(pref.subject.toLowerCase())
              ? 'weak'
              : pref.priority) as SubjectPriorityLevel,
          })),
        };

        const generated = generateSmartTimetable(config, []);
        return { data: generated, text: JSON.stringify(generated, null, 2) };
      }

      case 'get_apk_release_status': {
        const release = await apkReleaseStore.readManifest();
        const payload = {
          available: Boolean(release),
          release,
          downloadPath: release ? '/api/v1/app-release/download' : null,
        };
        return { data: payload, text: JSON.stringify(payload, null, 2) };
      }

      case 'list_study_files': {
        const ownerUid = readOptionalBoundedString(rawArgs, 'ownerUid', 64);
        if (ownerUid && !SAFE_UID_PATTERN.test(ownerUid)) {
          throw new Error('Parameter "ownerUid" must be alphanumeric/hyphen/underscore.');
        }
        const limit = readOptionalFiniteInt(rawArgs, 'limit', 1, 50) ?? 20;
        const files = await resourceFileStore.listResourceFiles({ ownerUid, limit });
        const payload = { count: files.length, files };
        return { data: payload, text: JSON.stringify(payload, null, 2) };
      }

      case 'publish_study_note_to_r2': {
        const title = readOptionalBoundedString(rawArgs, 'title', 120);
        const subjectName = readOptionalBoundedString(rawArgs, 'subjectName', 80);
        const content = readOptionalBoundedString(rawArgs, 'content', MAX_NOTE_CONTENT_BYTES);
        if (!title || title.length < 3) {
          throw new Error('Parameter "title" must be at least 3 characters.');
        }
        if (!subjectName) {
          throw new Error('Parameter "subjectName" is required.');
        }
        if (!content) {
          throw new Error('Parameter "content" is required.');
        }
        const rawLevel = readOptionalBoundedString(rawArgs, 'level', 8);
        if (rawLevel !== undefined && rawLevel !== 'ol' && rawLevel !== 'al') {
          throw new Error('Parameter "level" must be "ol" or "al".');
        }
        const ownerUid =
          readOptionalBoundedString(rawArgs, 'ownerUid', 64) || 'mcp-automation';
        if (!SAFE_UID_PATTERN.test(ownerUid)) {
          throw new Error('Parameter "ownerUid" contains unsupported characters.');
        }

        const safeBase = title
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 64) || 'study-note';
        const markdown = [
          `# ${title}`,
          '',
          `- **Subject:** ${subjectName}`,
          `- **Level:** ${(rawLevel ?? 'al').toUpperCase()}`,
          `- **Generated:** ${new Date().toISOString()}`,
          '',
          content,
        ].join('\n');

        const byteLen = Buffer.byteLength(markdown, 'utf8');
        if (byteLen > MAX_NOTE_CONTENT_BYTES) {
          throw new Error('Formatted note exceeds 256 KB limit.');
        }

        const stored = await resourceFileStore.saveResourceStream(
          Readable.from([Buffer.from(markdown, 'utf8')]),
          {
            ownerUid,
            rawFileName: `${safeBase}.md`,
            contentLength: byteLen,
          }
        );

        return { data: stored, text: JSON.stringify(stored, null, 2) };
      }

      case 'get_recent_api_errors': {
        const rawFilter = readOptionalBoundedString(rawArgs, 'statusFilter', 12) ?? 'all';
        if (rawFilter !== 'all' && rawFilter !== '404' && rawFilter !== '4xx' && rawFilter !== '5xx') {
          throw new Error('Parameter "statusFilter" must be "all", "404", "4xx", or "5xx".');
        }
        const pathContains = readOptionalBoundedString(rawArgs, 'pathContains', 120);
        const limit = readOptionalFiniteInt(rawArgs, 'limit', 1, 50) ?? 20;
        const events = errorLog.list({
          statusFilter: rawFilter,
          pathContains,
          limit,
        });
        const stats = errorLog.getStats();
        const payload = {
          count: events.length,
          stats,
          events,
        };
        return { data: payload, text: JSON.stringify(payload, null, 2) };
      }

      case 'clear_api_error_logs': {
        const cleanup = await errorLog.clearAndCleanup();
        return { data: cleanup, text: JSON.stringify(cleanup, null, 2) };
      }

      default:
        return {
          isError: true,
          data: null,
          text: `Unknown MCP tool "${toolName}".`,
        };
    }
  }

  async function handleRpcMessage(rawMsg: unknown, res: Response): Promise<unknown | null> {
    const msg = asPlainObject(rawMsg);
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return jsonRpcError(null, -32600, 'Invalid JSON-RPC 2.0 request.');
    }

    const reqMsg = msg as unknown as JsonRpcRequest;
    const isNotification = reqMsg.id === undefined;
    const id = reqMsg.id ?? null;
    const params = asPlainObject(reqMsg.params) ?? {};

    if (reqMsg.method.startsWith('notifications/')) {
      return null;
    }

    switch (reqMsg.method) {
      case 'initialize': {
        const now = Date.now();
        sweepSessions(now);
        const sessionId = crypto.randomUUID();
        activeSessions.set(sessionId, { createdAt: now, lastSeenAt: now });
        res.setHeader('Mcp-Session-Id', sessionId);

        const requestedVersion =
          typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
        const negotiatedVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
          ? requestedVersion
          : DEFAULT_PROTOCOL_VERSION;

        return jsonRpcSuccess(id, {
          protocolVersion: negotiatedVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'do-at-it-mcp',
            version: '1.0.0',
          },
          instructions:
            'Do at it backend automation tools for Sri Lankan O/L & A/L curriculum lookup, smart timetable planning, safe scientific calculation, APK release status, and R2 study note publishing.',
        });
      }

      case 'ping':
        return isNotification ? null : jsonRpcSuccess(id, {});

      case 'tools/list':
        return jsonRpcSuccess(id, { tools: MCP_TOOLS });

      case 'resources/list':
        return jsonRpcSuccess(id, { resources: [] });

      case 'prompts/list':
        return jsonRpcSuccess(id, { prompts: [] });

      case 'tools/call': {
        const toolName = typeof params.name === 'string' ? params.name.trim() : '';
        if (!toolName) {
          return jsonRpcError(id, -32602, 'Tool "name" parameter is required.');
        }
        const toolArgs = params.arguments === undefined ? {} : asPlainObject(params.arguments);
        if (!toolArgs) {
          return jsonRpcError(id, -32602, 'Tool "arguments" must be a JSON object.');
        }

        try {
          const outcome = await executeTool(toolName, toolArgs);
          return jsonRpcSuccess(id, {
            isError: Boolean(outcome.isError),
            content: [{ type: 'text', text: outcome.text }],
            ...(outcome.data && typeof outcome.data === 'object'
              ? { structuredContent: outcome.data }
              : {}),
          });
        } catch (err) {
          const message =
            err instanceof ResourceUploadError || err instanceof Error
              ? err.message
              : 'Tool execution failed.';
          return jsonRpcSuccess(id, {
            isError: true,
            content: [{ type: 'text', text: message }],
          });
        }
      }

      default:
        return isNotification
          ? null
          : jsonRpcError(id, -32601, `Method not found: ${reqMsg.method}`);
    }
  }

  // Optional SSE stream or descriptor for MCP Streamable HTTP clients
  router.get('/', (req: Request, res: Response) => {
    const sessionIdHeader = req.headers['mcp-session-id'];
    if (typeof sessionIdHeader === 'string' && activeSessions.has(sessionIdHeader)) {
      const meta = activeSessions.get(sessionIdHeader)!;
      meta.lastSeenAt = Date.now();
    }

    const accept = String(req.headers.accept ?? '');
    if (accept.includes('text/event-stream')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(': ready\n\n');

      const keepAlive = setInterval(() => {
        if (!res.writableEnded) {
          res.write(': keepalive\n\n');
        }
      }, 20_000);
      keepAlive.unref();

      req.on('close', () => {
        clearInterval(keepAlive);
      });
      return;
    }

    res.status(200).json({
      service: 'do-at-it-mcp',
      protocol: DEFAULT_PROTOCOL_VERSION,
      transport: 'streamable-http',
      toolsCount: MCP_TOOLS.length,
    });
  });

  // Main JSON-RPC 2.0 Streamable HTTP POST handler
  router.post('/', async (req: Request, res: Response) => {
    const sessionIdHeader = req.headers['mcp-session-id'];
    if (typeof sessionIdHeader === 'string' && activeSessions.has(sessionIdHeader)) {
      const meta = activeSessions.get(sessionIdHeader)!;
      meta.lastSeenAt = Date.now();
    }

    const body = req.body as unknown;
    const isBatch = Array.isArray(body);
    if (isBatch && body.length > 20) {
      res.status(400).json(jsonRpcError(null, -32600, 'Batch size exceeds limit of 20.'));
      return;
    }

    let responsePayload: unknown | null;
    if (isBatch) {
      const responses = (await Promise.all(body.map((item) => handleRpcMessage(item, res)))).filter(
        (r) => r !== null
      );
      responsePayload = responses.length > 0 ? responses : null;
    } else {
      responsePayload = await handleRpcMessage(body, res);
    }

    if (responsePayload === null) {
      res.status(202).end();
      return;
    }

    const accept = String(req.headers.accept ?? '');
    if (accept.includes('text/event-stream') && !accept.includes('application/json')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.status(200).send(`event: message\ndata: ${JSON.stringify(responsePayload)}\n\n`);
      return;
    }

    res.status(200).json(responsePayload);
  });

  // Clean session termination per MCP Streamable HTTP specification
  router.delete('/', (req: Request, res: Response) => {
    const sessionIdHeader = req.headers['mcp-session-id'];
    if (typeof sessionIdHeader === 'string') {
      activeSessions.delete(sessionIdHeader);
    }
    res.status(204).end();
  });

  return router;
}
