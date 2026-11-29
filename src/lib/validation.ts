import type { StudyLevel, TaskPriority } from '../types/edux';

// Verbatim blueprint constraints from firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  groupCodePattern: /^[A-Z0-9]+$/,
  maxIdLength: 128,
  maxSubjectIdLength: 64,
  maxDisplayNameLength: 80,
  maxEmailLength: 160,
  maxPhotoUrlLength: 500,
  maxStreamLength: 80,
  maxBioLength: 400,
  maxTaskTextLength: 280,
  maxSubjectLength: 60,
  maxResourceTitleLength: 160,
  maxResourceSummaryLength: 400,
  maxResourceContentLength: 15000,
  maxFileNameLength: 160,
  maxPostTextLength: 2000,
  maxPostImageLength: 250000,
  maxCommentTextLength: 600,
  maxStoryTitleLength: 120,
  maxStoryCaptionLength: 400,
  maxChatMessageLength: 2000,
  maxGroupNameLength: 80,
  maxBookmarks: 100,
  maxGallery: 30,
  maxFollowing: 500,
  minAge: 10,
  maxAge: 60,
  maxSelectedSubjects: 15,
} as const;

export const ADMIN_EMAILS = ['chiliduishara@gmail.com', 'chalinduishara@gmail.com'] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin === normalized);
}

export function isValidBlueprintId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.maxIdLength &&
    BLUEPRINT_LIMITS.idPattern.test(id)
  );
}

export function sanitizeBoundedText(input: string, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLength);
}

export function sanitizeSafeHttpUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export function sanitizePhotoUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const safe = sanitizeSafeHttpUrl(rawUrl);
  return safe ? safe.slice(0, BLUEPRINT_LIMITS.maxPhotoUrlLength) : '';
}

export function sanitizeImageDataUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  if (!raw.startsWith('data:image/')) return undefined;
  if (raw.length > BLUEPRINT_LIMITS.maxPostImageLength) return undefined;
  return raw;
}

export function normalizePriority(val: string): TaskPriority {
  if (val === 'high' || val === 'medium' || val === 'low') return val;
  return 'medium';
}

export function buildDeterministicChatId(uidA: string, uidB: string): string {
  const cleanA = uidA.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanB = uidB.replace(/[^a-zA-Z0-9_-]/g, '');
  return [cleanA, cleanB].sort().join('_').slice(0, BLUEPRINT_LIMITS.maxIdLength);
}

export function sanitizeAge(raw: unknown): number | undefined {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return undefined;
  const rounded = Math.round(n);
  if (rounded < BLUEPRINT_LIMITS.minAge || rounded > BLUEPRINT_LIMITS.maxAge) return undefined;
  return rounded;
}

export function sanitizeStudyLevel(raw: unknown): StudyLevel {
  return raw === 'ol' ? 'ol' : 'al';
}

export function sanitizeSelectedSubjects(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && isValidBlueprintId(item) && item.length <= BLUEPRINT_LIMITS.maxSubjectIdLength) {
      if (!unique.includes(item)) {
        unique.push(item);
      }
      if (unique.length >= BLUEPRINT_LIMITS.maxSelectedSubjects) break;
    }
  }
  return unique;
}
