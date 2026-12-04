import { auth } from './firebase';
import type { AlStreamOption, SubjectDefinition } from '../data/seedData';
import type { AppReleaseInfo } from '../types/edux';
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

export interface AppReleaseStatusResponse {
  available: boolean;
  release: AppReleaseInfo | null;
}

export class BackendValidationError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'BackendValidationError';
    this.status = status;
  }
}

const RENDER_BACKEND_URL = 'https://keep-at-it.onrender.com';
const FIREBASE_HOST_PATTERN =
  /^(?:keep-atit\.(?:web\.app|firebaseapp\.com)|keep-atit--[a-z0-9-]{1,40}\.web\.app)$/i;
const AI_STUDIO_PREVIEW_HOST_PATTERN = /^ais-(?:dev|pre)-[a-z0-9.-]+\.run\.app$/i;

export function normalizeApiBaseUrl(raw?: string): string {
  let cleaned = (raw ?? '').trim().replace(/\/+$/, '');
  if (cleaned.toLowerCase().endsWith('/api')) {
    cleaned = cleaned.slice(0, -4);
  }
  return cleaned;
}

export function isAiStudioPreviewHost(hostname?: string): boolean {
  return AI_STUDIO_PREVIEW_HOST_PATTERN.test((hostname ?? '').trim());
}

export function resolveApiBaseUrlForHost(hostname?: string, configuredEnv?: string): string {
  const configured = normalizeApiBaseUrl(configuredEnv);
  if (configured) return configured;
  const host = (hostname ?? '').trim().toLowerCase();
  if (FIREBASE_HOST_PATTERN.test(host)) {
    return RENDER_BACKEND_URL;
  }
  return '';
}

function readConfiguredViteApiBaseUrl(): string {
  try {
    return (
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ?? ''
    );
  } catch {
    return '';
  }
}

const API_BASE_URL = resolveApiBaseUrlForHost(
  typeof window !== 'undefined' ? window.location.hostname : '',
  readConfiguredViteApiBaseUrl()
);

let cachedAiStudioBaseUrl: string | null = null;
let cachedAiStudioBaseExpiry = 0;
let aiStudioProbePromise: Promise<string> | null = null;

async function resolveActiveApiBaseUrl(): Promise<string> {
  if (API_BASE_URL) return API_BASE_URL;
  if (typeof window === 'undefined' || !isAiStudioPreviewHost(window.location.hostname)) {
    return '';
  }
  const now = Date.now();
  if (cachedAiStudioBaseUrl !== null && now < cachedAiStudioBaseExpiry) {
    return cachedAiStudioBaseUrl;
  }
  if (aiStudioProbePromise) return aiStudioProbePromise;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_500);
  aiStudioProbePromise = fetch(`${RENDER_BACKEND_URL}/api/health`, {
    method: 'GET',
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) return '';
      const data = (await res.json().catch(() => ({}))) as { storage?: string };
      return data.storage === 'r2' ? RENDER_BACKEND_URL : '';
    })
    .catch(() => '')
    .finally(() => {
      clearTimeout(timer);
    })
    .then((resolved) => {
      cachedAiStudioBaseUrl = resolved;
      cachedAiStudioBaseExpiry = Date.now() + (resolved ? 5 * 60_000 : 30_000);
      aiStudioProbePromise = null;
      return resolved;
    });

  return aiStudioProbePromise;
}

let warmupPromise: Promise<void> | null = null;

/**
 * Gently wakes up the backend (e.g., Render free tier after sleep) in the background
 * without blocking UI rendering.
 */
export function warmBackendConnection(): Promise<void> {
  if (warmupPromise) return warmupPromise;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  warmupPromise = resolveActiveApiBaseUrl()
    .then((baseUrl) =>
      fetch(`${baseUrl}/api/health`, {
        method: 'GET',
        signal: controller.signal,
      })
    )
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

const DEFAULT_APK_CHUNK_BYTES = 8 * 1024 * 1024;
const MAX_APK_BYTES = 150 * 1024 * 1024;

async function fetchWithAuth<T>(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true,
  timeoutMs = 45_000
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new BackendValidationError('Not signed in.', 401);
  }

  const activeBaseUrl = await resolveActiveApiBaseUrl();
  const url = `${activeBaseUrl}${path}`;
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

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
  } catch (err) {
    if (err instanceof BackendValidationError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new BackendValidationError(
        'Server took too long to respond (it may be waking up). Please try again.',
        408
      );
    }
    throw new BackendValidationError(
      activeBaseUrl
        ? `Unable to reach backend server (${activeBaseUrl}). Please check your connection and try again.`
        : 'Unable to reach the backend server. Please check your connection and try again.',
      0
    );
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

export function getAppReleaseDownloadUrl(): string {
  const baseUrl = cachedAiStudioBaseUrl || API_BASE_URL;
  return `${baseUrl}/api/v1/app-release/download`;
}

export async function fetchAppReleaseStatus(): Promise<AppReleaseStatusResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  const activeBaseUrl = await resolveActiveApiBaseUrl();
  try {
    const res = await fetch(`${activeBaseUrl}/api/v1/app-release`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 404 && activeBaseUrl) {
        throw new BackendValidationError(
          `The APK release service on ${activeBaseUrl} is running an older backend build (404). Please redeploy the backend server.`,
          404
        );
      }
      throw new BackendValidationError(
        body.error || `Request failed (${res.status})`,
        res.status
      );
    }
    return (await res.json()) as AppReleaseStatusResponse;
  } catch (err) {
    if (err instanceof BackendValidationError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new BackendValidationError(
        'Server took too long to respond while checking APK status. Please refresh in a few seconds.',
        408
      );
    }
    throw new BackendValidationError(
      activeBaseUrl
        ? `Unable to reach backend server (${activeBaseUrl}). Please try again.`
        : 'Unable to reach backend server. Please try again.',
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

function sendChunkUploadXhr(
  url: string,
  token: string,
  chunkBlob: Blob,
  uploadedBefore: number,
  totalFileBytes: number,
  onProgress?: (pct: number, loaded: number, total: number) => void
): Promise<{ receivedBytes: number; nextChunkIndex: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = 120_000;
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && totalFileBytes > 0 && onProgress) {
        const loadedTotal = Math.min(totalFileBytes, uploadedBefore + event.loaded);
        const pct = Math.min(99, Math.round((loadedTotal / totalFileBytes) * 100));
        onProgress(pct, loadedTotal, totalFileBytes);
      }
    };

    xhr.onload = () => {
      let parsed: { error?: string; receivedBytes?: number; nextChunkIndex?: number } = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as typeof parsed;
      } catch {
        // Ignore non-JSON body
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          receivedBytes: parsed.receivedBytes ?? uploadedBefore + chunkBlob.size,
          nextChunkIndex: parsed.nextChunkIndex ?? 0,
        });
      } else {
        reject(
          new BackendValidationError(
            parsed.error || `Upload failed (${xhr.status})`,
            xhr.status || 500
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new BackendValidationError(
          'Network error while uploading APK chunk. Check your connection or backend server status.',
          0
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new BackendValidationError('APK chunk upload timed out. Please try again.', 408));
    };

    xhr.send(chunkBlob);
  });
}

export async function uploadAppReleaseApk(
  file: File,
  options: {
    version: string;
    releaseNotes: string;
    onProgress?: (pct: number, loaded: number, total: number) => void;
  }
): Promise<AppReleaseStatusResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new BackendValidationError('Not signed in.', 401);
  }
  if (!file.name.toLowerCase().endsWith('.apk')) {
    throw new BackendValidationError('Only .apk Android package files are allowed.', 400);
  }
  if (file.size < 4) {
    throw new BackendValidationError('Selected APK file is empty or invalid.', 400);
  }
  if (file.size > MAX_APK_BYTES) {
    throw new BackendValidationError('APK file exceeds the 150 MB upload limit.', 413);
  }

  const activeBaseUrl = await resolveActiveApiBaseUrl();
  const totalChunks = Math.ceil(file.size / DEFAULT_APK_CHUNK_BYTES);
  let uploadId = '';

  try {
    const initRes = await fetchWithAuth<{ uploadId: string; chunkSizeBytes: number }>(
      '/api/v1/app-release/upload/init',
      {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          version: options.version.trim(),
          releaseNotes: options.releaseNotes.trim(),
          totalBytes: file.size,
          totalChunks,
        }),
      },
      true,
      45_000
    );
    uploadId = initRes.uploadId;
  } catch (err) {
    if (err instanceof BackendValidationError && err.status === 404) {
      throw new BackendValidationError(
        activeBaseUrl
          ? `The APK upload service on ${activeBaseUrl} does not have the latest upload routes deployed (404). Please redeploy the backend server.`
          : 'APK upload endpoint was not found on the server (404). Please restart or redeploy the backend.',
        404
      );
    }
    throw err;
  }

  let token = await user.getIdToken();
  let uploadedBefore = 0;

  try {
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
      const start = chunkIndex * DEFAULT_APK_CHUNK_BYTES;
      const end = Math.min(file.size, start + DEFAULT_APK_CHUNK_BYTES);
      const chunkBlob = file.slice(start, end);
      const chunkUrl = `${activeBaseUrl}/api/v1/app-release/upload/${encodeURIComponent(uploadId)}/chunk/${chunkIndex}`;

      try {
        await sendChunkUploadXhr(
          chunkUrl,
          token,
          chunkBlob,
          uploadedBefore,
          file.size,
          options.onProgress
        );
      } catch (err) {
        if (err instanceof BackendValidationError && err.status === 401) {
          token = await user.getIdToken(true);
          await sendChunkUploadXhr(
            chunkUrl,
            token,
            chunkBlob,
            uploadedBefore,
            file.size,
            options.onProgress
          );
        } else {
          throw err;
        }
      }

      uploadedBefore = end;
      if (options.onProgress) {
        const pct = Math.min(99, Math.round((uploadedBefore / file.size) * 100));
        options.onProgress(pct, uploadedBefore, file.size);
      }
    }

    const finalRes = await fetchWithAuth<AppReleaseStatusResponse>(
      `/api/v1/app-release/upload/${encodeURIComponent(uploadId)}/complete`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
      true,
      60_000
    );

    options.onProgress?.(100, file.size, file.size);
    return {
      available: Boolean(finalRes.available),
      release: finalRes.release ?? null,
    };
  } catch (err) {
    if (uploadId) {
      void fetchWithAuth(
        `/api/v1/app-release/upload/${encodeURIComponent(uploadId)}`,
        { method: 'DELETE' },
        false,
        15_000
      ).catch(() => undefined);
    }
    throw err;
  }
}

export function deleteAppReleaseApk(): Promise<{ deleted: boolean; available: boolean; release: null }> {
  return fetchWithAuth<{ deleted: boolean; available: boolean; release: null }>(
    '/api/v1/app-release',
    { method: 'DELETE' }
  );
}

export interface VaultKeysResponse {
  encryptionEnabled: boolean;
  userKey: string | null;
}

export interface ChatVaultKeyResponse {
  encryptionEnabled: boolean;
  chatId: string;
  chatKey: string | null;
}

export interface UploadedResourceFileResponse {
  fileKey: string;
  fileName: string;
  sizeBytes: number;
  contentType: string;
  sha256: string;
}

export function fetchVaultKeys(): Promise<VaultKeysResponse> {
  return fetchWithAuth<VaultKeysResponse>('/api/v1/security/vault-keys', { method: 'GET' });
}

export function fetchChatVaultKey(peerUid: string): Promise<ChatVaultKeyResponse> {
  return fetchWithAuth<ChatVaultKeyResponse>('/api/v1/security/chat-key', {
    method: 'POST',
    body: JSON.stringify({ peerUid }),
  });
}

function sendResourceUploadXhr(
  url: string,
  token: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadedResourceFileResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = 120_000;
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('X-Resource-Filename', encodeURIComponent(file.name));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
      } catch {
        // Ignore parse error
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(parsed as unknown as UploadedResourceFileResponse);
      } else {
        reject(
          new BackendValidationError(
            (typeof parsed.error === 'string' && parsed.error) || `Upload failed (${xhr.status})`,
            xhr.status || 500
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new BackendValidationError('Network error while uploading study file.', 0));
    };

    xhr.ontimeout = () => {
      reject(new BackendValidationError('Study file upload timed out.', 408));
    };

    xhr.send(file);
  });
}

function isTransientGatewayStatus(status: number): boolean {
  return status === 0 || status === 502 || status === 503 || status === 504;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseContentDispositionFileName(disposition: string, fallbackName: string): string {
  if (disposition) {
    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (utf8Match?.[1]) {
      try {
        const decoded = decodeURIComponent(utf8Match[1].trim());
        if (decoded) return decoded;
      } catch {
        // Ignore malformed UTF-8 encoding
      }
    }
    const plainMatch = /filename="?([^";]+)"?/i.exec(disposition);
    const plain = plainMatch?.[1]?.trim();
    if (plain) return plain;
  }
  return fallbackName || 'study-material';
}

export async function uploadResourceFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadedResourceFileResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new BackendValidationError('Not signed in.', 401);
  }
  if (file.size < 1) {
    throw new BackendValidationError('Selected file is empty.', 400);
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new BackendValidationError('Study file exceeds the 25 MB upload limit.', 413);
  }

  const activeBaseUrl = await resolveActiveApiBaseUrl();
  const url = `${activeBaseUrl}/api/v1/resources/upload`;
  let token = await user.getIdToken();

  try {
    return await sendResourceUploadXhr(url, token, file, onProgress);
  } catch (err) {
    if (err instanceof BackendValidationError && err.status === 401) {
      token = await user.getIdToken(true);
      return sendResourceUploadXhr(url, token, file, onProgress);
    }
    if (err instanceof BackendValidationError && isTransientGatewayStatus(err.status)) {
      await warmBackendConnection();
      await waitMs(1_500);
      token = await user.getIdToken();
      return sendResourceUploadXhr(url, token, file, onProgress);
    }
    throw err;
  }
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName || 'study-material';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

export function downloadTextResource(
  title: string,
  content: string,
  suggestedFileName?: string
): void {
  const safeBase =
    (suggestedFileName || title || 'study-material')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'study-material';
  const body = `${title.trim()}\n${'='.repeat(Math.min(60, Math.max(12, title.trim().length)))}\n\n${content.trim()}\n`;
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${safeBase}.txt`);
}

async function fetchResourceWithRetry(requestUrl: string): Promise<Response> {
  const user = auth.currentUser;
  if (!user) {
    throw new BackendValidationError('Not signed in.', 401);
  }

  const execute = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(requestUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  };

  let res: Response;
  try {
    res = await execute(false);
  } catch {
    await warmBackendConnection();
    await waitMs(1_500);
    res = await execute(false);
  }

  if (res.status === 401) {
    res = await execute(true);
  } else if (isTransientGatewayStatus(res.status)) {
    await waitMs(1_500);
    res = await execute(false);
  }

  return res;
}

export async function downloadResourceFile(fileKey: string, fallbackName: string): Promise<void> {
  const activeBaseUrl = await resolveActiveApiBaseUrl();
  const requestUrl = `${activeBaseUrl}/api/v1/resources/file?key=${encodeURIComponent(fileKey)}&download=1`;
  const res = await fetchResourceWithRetry(requestUrl);

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new BackendValidationError(body.error || 'Unable to download study file.', res.status);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = (await res.json()) as { redirectUrl?: string; fileName?: string };
    if (data.redirectUrl) {
      const link = document.createElement('a');
      link.href = data.redirectUrl;
      link.download = data.fileName || fallbackName;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
  }

  const resolvedName = parseContentDispositionFileName(
    res.headers.get('content-disposition') || '',
    fallbackName
  );
  const blob = await res.blob();
  triggerBlobDownload(blob, resolvedName);
}

export interface FetchedResourceFileBlob {
  blob: Blob;
  fileName: string;
  contentType: string;
}

export async function fetchResourceFileBlob(
  fileKey: string,
  fallbackName: string
): Promise<FetchedResourceFileBlob> {
  const activeBaseUrl = await resolveActiveApiBaseUrl();
  const requestUrl = `${activeBaseUrl}/api/v1/resources/file?key=${encodeURIComponent(fileKey)}&stream=1`;
  const res = await fetchResourceWithRetry(requestUrl);

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new BackendValidationError(body.error || 'Unable to load study file preview.', res.status);
  }

  const headerType = (res.headers.get('content-type') || 'application/octet-stream')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const resolvedName = parseContentDispositionFileName(
    res.headers.get('content-disposition') || '',
    fallbackName
  );
  const blob = await res.blob();
  return {
    blob,
    fileName: resolvedName,
    contentType: headerType || blob.type || 'application/octet-stream',
  };
}

export function deleteResourceFile(fileKey: string): Promise<{ deleted: boolean }> {
  return fetchWithAuth<{ deleted: boolean }>(
    `/api/v1/resources/file?key=${encodeURIComponent(fileKey)}`,
    { method: 'DELETE' }
  );
}
