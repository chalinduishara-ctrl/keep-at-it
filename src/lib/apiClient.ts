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

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

async function fetchWithAuth<T>(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Not signed in.');
  }

  const url = `${API_BASE_URL}${path}`;
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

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
        headers: {
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
          Authorization: `Bearer ${refreshedToken}`,
        },
      });
      if (!retryRes.ok) {
        const body = (await retryRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Request failed (${retryRes.status})`);
      }
      return (await retryRes.json()) as T;
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `Request failed (${res.status})`);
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
