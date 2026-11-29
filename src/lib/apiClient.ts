import { auth } from './firebase';
import type { AlStreamOption, SubjectDefinition } from '../data/seedData';
import type { AcademicAffirmation } from '../utils/affirmations';

export interface BackendSessionStatus {
  uid: string;
  isAdmin: boolean;
  emailVerified: boolean;
  privacyPolicy: string;
  serverTime: string;
}

export interface BackendCatalogResponse {
  olSubjects: SubjectDefinition[];
  alSubjects: SubjectDefinition[];
  alStreams: AlStreamOption[];
  defaultOlSubjectIds: string[];
}

export interface BackendAffirmationsResponse {
  daily: AcademicAffirmation;
  items: AcademicAffirmation[];
}

export interface FocusValidationResponse {
  acceptedMinutes: number;
  completeSession: boolean;
  validatedAt: string;
}

export class BackendValidationError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'BackendValidationError';
    this.status = status;
  }
}

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'keep-atit.web.app' || host === 'keep-atit.firebaseapp.com') {
      return 'https://keep-at-it.onrender.com';
    }
  }
  return '';
}

const API_BASE_URL = resolveApiBaseUrl();

let warmupPromise: Promise<void> | null = null;

/**
 * Gently wakes up the backend (e.g., Render free tier after sleep) in the background
 * without blocking UI rendering.
 */
export function warmBackendConnection(): Promise<void> {
  if (warmupPromise) return warmupPromise;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  warmupPromise = fetch(`${API_BASE_URL}/api/health`, {
    method: 'GET',
    signal: controller.signal,
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      clearTimeout(timer);
      setTimeout(() => {
        warmupPromise = null;
      }, 60_000);
    });
  return warmupPromise;
}

async function fetchWithAuth<T>(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new BackendValidationError('Not signed in.', 401);
  }

  const url = `${API_BASE_URL}${path}`;
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });

    if (res.status === 401 && retryOnUnauthorized) {
      const refreshedToken = await user.getIdToken(true);
      const retryRes = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
          Authorization: `Bearer ${refreshedToken}`,
        },
      });
      if (!retryRes.ok) {
        const body = (await retryRes.json().catch(() => ({}))) as { error?: string };
        throw new BackendValidationError(
          body.error || `Request failed (${retryRes.status})`,
          retryRes.status
        );
      }
      return (await retryRes.json()) as T;
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new BackendValidationError(
        body.error || `Request failed (${res.status})`,
        res.status
      );
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function verifyBackendSession(): Promise<BackendSessionStatus> {
  return fetchWithAuth<BackendSessionStatus>('/api/v1/session');
}

export function fetchBackendCatalog(): Promise<BackendCatalogResponse> {
  return fetchWithAuth<BackendCatalogResponse>('/api/v1/catalog');
}

export function fetchBackendAffirmations(): Promise<BackendAffirmationsResponse> {
  return fetchWithAuth<BackendAffirmationsResponse>('/api/v1/affirmations');
}

export function validateFocusSessionOnBackend(
  minutes: number,
  completeSession: boolean
): Promise<FocusValidationResponse> {
  return fetchWithAuth<FocusValidationResponse>('/api/v1/focus/validate', {
    method: 'POST',
    body: JSON.stringify({ minutes, completeSession }),
  });
}
