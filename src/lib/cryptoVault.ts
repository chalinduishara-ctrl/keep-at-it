const CIPHER_PREFIX = 'e1$';
const AES_GCM_IV_BYTES = 12;
const AES_GCM_TAG_BYTES = 16;
const RESOURCE_MARKER_REGEX = /\n?\[r2-file:(study-resources\/[a-zA-Z0-9_-]{1,128}\/[a-zA-Z0-9._-]{1,140})\]\s*$/;

let userCryptoKey: CryptoKey | null = null;
let vaultEnabled = false;
const chatCryptoKeyCache = new Map<string, CryptoKey>();
const chatKeyInflight = new Map<string, Promise<CryptoKey | null>>();

function getSubtle(): SubtleCrypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

function toBase64Url(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64url');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const raw = Buffer.from(str, 'base64url');
    const copy = new Uint8Array(new ArrayBuffer(raw.byteLength));
    copy.set(raw);
    return copy;
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function importAesGcmKey(base64UrlKey: string): Promise<CryptoKey | null> {
  const subtle = getSubtle();
  if (!subtle) return null;
  const raw = fromBase64Url(base64UrlKey);
  if (raw.byteLength !== 32) return null;
  return subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export function clearCryptoVault(): void {
  userCryptoKey = null;
  vaultEnabled = false;
  chatCryptoKeyCache.clear();
  chatKeyInflight.clear();
}

export function isCryptoVaultActive(): boolean {
  return vaultEnabled && userCryptoKey !== null;
}

export async function initCryptoVaultForUser(): Promise<boolean> {
  try {
    const { fetchVaultKeys } = await import('./apiClient');
    const res = await fetchVaultKeys();
    if (!res.encryptionEnabled || !res.userKey) {
      userCryptoKey = null;
      vaultEnabled = false;
      return false;
    }
    const imported = await importAesGcmKey(res.userKey);
    if (!imported) {
      userCryptoKey = null;
      vaultEnabled = false;
      return false;
    }
    userCryptoKey = imported;
    vaultEnabled = true;
    return true;
  } catch {
    return false;
  }
}

export async function setVaultUserKeyForTesting(base64UrlKey: string | null): Promise<void> {
  if (!base64UrlKey) {
    clearCryptoVault();
    return;
  }
  const imported = await importAesGcmKey(base64UrlKey);
  userCryptoKey = imported;
  vaultEnabled = Boolean(imported);
}

export function isEncryptedCiphertext(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(CIPHER_PREFIX);
}

/**
 * Computes the maximum UTF-8 plaintext byte budget whose AES-GCM ciphertext string
 * (`e1$<16-char iv>$<b64url>`) stays strictly within `maxEncodedChars`.
 */
export function maxPlaintextBytesForRuleLimit(maxEncodedChars: number): number {
  const headerChars = CIPHER_PREFIX.length + 16 + 1; // "e1$" + 12-byte b64url + "$" = 20
  const availableCipherChars = maxEncodedChars - headerChars;
  if (availableCipherChars <= 0) return 0;
  const maxCipherBytes = Math.floor((availableCipherChars * 3) / 4);
  return Math.max(0, maxCipherBytes - AES_GCM_TAG_BYTES);
}

function truncateToUtf8ByteBudget(text: string, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  const encoder = new TextEncoder();
  if (encoder.encode(text).byteLength <= maxBytes) return text;
  let end = text.length;
  while (end > 0) {
    const candidate = text.slice(0, end);
    if (encoder.encode(candidate).byteLength <= maxBytes) {
      return candidate;
    }
    end -= Math.max(1, Math.floor((end - 1) / 4));
  }
  return '';
}

export async function encryptWithKey(
  key: CryptoKey | null,
  plaintext: string,
  maxEncodedLength?: number
): Promise<string> {
  if (!key || !plaintext) return plaintext;
  const subtle = getSubtle();
  if (!subtle) return plaintext;

  let safePlaintext = plaintext;
  if (maxEncodedLength !== undefined) {
    const budget = maxPlaintextBytesForRuleLimit(maxEncodedLength);
    if (budget <= 0) return plaintext;
    safePlaintext = truncateToUtf8ByteBudget(plaintext, budget);
    if (!safePlaintext) return '';
  }

  const iv = getRandomBytes(AES_GCM_IV_BYTES);
  const encodedBytes = new TextEncoder().encode(safePlaintext);
  const encodedBuffer = new Uint8Array(new ArrayBuffer(encodedBytes.byteLength));
  encodedBuffer.set(encodedBytes);

  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encodedBuffer
  );
  const payload = `${CIPHER_PREFIX}${toBase64Url(iv)}$${toBase64Url(new Uint8Array(cipherBuf))}`;
  if (maxEncodedLength !== undefined && payload.length > maxEncodedLength) {
    return plaintext.slice(0, maxEncodedLength);
  }
  return payload;
}

export async function decryptWithKey(key: CryptoKey | null, value: string): Promise<string> {
  if (!isEncryptedCiphertext(value)) return value;
  if (!key) return '';
  const subtle = getSubtle();
  if (!subtle) return '';

  const rest = value.slice(CIPHER_PREFIX.length);
  const sepIdx = rest.indexOf('$');
  if (sepIdx <= 0) return '';

  const ivStr = rest.slice(0, sepIdx);
  const cipherStr = rest.slice(sepIdx + 1);
  if (!ivStr || !cipherStr) return '';

  try {
    const iv = fromBase64Url(ivStr);
    const cipherBytes = fromBase64Url(cipherStr);
    const plainBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return '';
  }
}

export async function encryptForUser(plaintext: string, maxEncodedLength?: number): Promise<string> {
  if (!vaultEnabled || !userCryptoKey || !plaintext) {
    return maxEncodedLength !== undefined ? plaintext.slice(0, maxEncodedLength) : plaintext;
  }
  if (isEncryptedCiphertext(plaintext)) return plaintext;
  return encryptWithKey(userCryptoKey, plaintext, maxEncodedLength);
}

export async function decryptForUser(value: unknown, fallback = ''): Promise<string> {
  if (typeof value !== 'string') return fallback;
  if (!isEncryptedCiphertext(value)) return value;
  const plain = await decryptWithKey(userCryptoKey, value);
  return plain || fallback;
}

export async function getOrLoadChatKey(
  chatId: string,
  peerUid: string
): Promise<CryptoKey | null> {
  if (!vaultEnabled || !peerUid) return null;
  const cached = chatCryptoKeyCache.get(chatId);
  if (cached) return cached;

  const inflight = chatKeyInflight.get(chatId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const { fetchChatVaultKey } = await import('./apiClient');
      const res = await fetchChatVaultKey(peerUid);
      if (!res.encryptionEnabled || !res.chatKey) return null;
      const imported = await importAesGcmKey(res.chatKey);
      if (imported) {
        chatCryptoKeyCache.set(chatId, imported);
      }
      return imported;
    } catch {
      return null;
    } finally {
      chatKeyInflight.delete(chatId);
    }
  })();

  chatKeyInflight.set(chatId, promise);
  return promise;
}

export async function encryptForChat(
  chatId: string,
  peerUid: string,
  plaintext: string,
  maxEncodedLength?: number
): Promise<string> {
  if (!vaultEnabled || !plaintext) {
    return maxEncodedLength !== undefined ? plaintext.slice(0, maxEncodedLength) : plaintext;
  }
  const key = await getOrLoadChatKey(chatId, peerUid);
  if (!key) {
    return maxEncodedLength !== undefined ? plaintext.slice(0, maxEncodedLength) : plaintext;
  }
  return encryptWithKey(key, plaintext, maxEncodedLength);
}

export async function decryptForChat(
  chatId: string,
  peerUid: string,
  value: unknown,
  fallback = ''
): Promise<string> {
  if (typeof value !== 'string') return fallback;
  if (!isEncryptedCiphertext(value)) return value;
  const key = await getOrLoadChatKey(chatId, peerUid);
  if (!key) return fallback;
  const plain = await decryptWithKey(key, value);
  return plain || fallback;
}

export function attachResourceMarker(content: string, fileKey?: string): string {
  const clean = stripResourceAttachmentMarker(content).trim();
  if (!fileKey) return clean;
  return clean ? `${clean}\n\n[r2-file:${fileKey}]` : `[r2-file:${fileKey}]`;
}

export function extractResourceAttachmentKey(content: string): string | null {
  if (typeof content !== 'string') return null;
  const match = RESOURCE_MARKER_REGEX.exec(content);
  return match ? match[1] : null;
}

export function stripResourceAttachmentMarker(content: string): string {
  if (typeof content !== 'string') return '';
  return content.replace(RESOURCE_MARKER_REGEX, '').trimEnd();
}
