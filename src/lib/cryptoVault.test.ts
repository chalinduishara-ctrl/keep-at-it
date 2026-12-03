import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  attachResourceMarker,
  clearCryptoVault,
  decryptForUser,
  encryptForUser,
  extractResourceAttachmentKey,
  isCryptoVaultActive,
  isEncryptedCiphertext,
  maxPlaintextBytesForRuleLimit,
  setVaultUserKeyForTesting,
  stripResourceAttachmentMarker,
} from './cryptoVault';

test('cryptoVault AES-256-GCM round-trips private user data and leaves legacy plaintext readable', async () => {
  const keyB64 = crypto.randomBytes(32).toString('base64url');
  await setVaultUserKeyForTesting(keyB64);
  assert.equal(isCryptoVaultActive(), true);

  try {
    const secretTask = 'Complete 2023 A/L Physics Past Paper MCQ #1-50 & Sinhala note: විද්‍යුත් ක්ෂේත්‍ර';
    const encrypted = await encryptForUser(secretTask, 280);
    assert.equal(isEncryptedCiphertext(encrypted), true);
    assert.notEqual(encrypted, secretTask);
    assert.ok(encrypted.length <= 280);

    const decrypted = await decryptForUser(encrypted, '');
    assert.equal(decrypted, secretTask);

    // Legacy unencrypted strings pass through transparently
    assert.equal(await decryptForUser('Plain legacy task', ''), 'Plain legacy task');
  } finally {
    clearCryptoVault();
    assert.equal(isCryptoVaultActive(), false);
  }
});

test('cryptoVault enforces Firestore rule character ceilings on encrypted payloads', async () => {
  const keyB64 = crypto.randomBytes(32).toString('base64url');
  await setVaultUserKeyForTesting(keyB64);

  try {
    const limits = [280, 400, 500, 2000];
    for (const limit of limits) {
      assert.ok(maxPlaintextBytesForRuleLimit(limit) > 0);
      const huge = 'A'.repeat(2500);
      const encrypted = await encryptForUser(huge, limit);
      assert.equal(isEncryptedCiphertext(encrypted), true);
      assert.ok(
        encrypted.length <= limit,
        `Encrypted output length ${encrypted.length} exceeded rule limit ${limit}`
      );
      const decrypted = await decryptForUser(encrypted, '');
      assert.ok(decrypted.length > 0);
      assert.equal(huge.startsWith(decrypted), true);
    }
  } finally {
    clearCryptoVault();
  }
});

test('resource attachment marker helpers attach, extract, and strip R2 keys cleanly', () => {
  const key = 'study-resources/user_42/12345678-1234-1234-1234-123456789abc-physics-notes.pdf';
  const combined = attachResourceMarker('Newton laws quick revision', key);

  assert.equal(extractResourceAttachmentKey(combined), key);
  assert.equal(stripResourceAttachmentMarker(combined), 'Newton laws quick revision');
  assert.equal(extractResourceAttachmentKey('Regular study note without attachment'), null);
});
