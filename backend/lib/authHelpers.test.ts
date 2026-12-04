import assert from 'node:assert/strict';
import test from 'node:test';
import { isVerifiedDecodedToken } from './authHelpers';

test('isVerifiedDecodedToken accepts email_verified, google.com provider, and admin emails cleanly', () => {
  const admins = new Set(['chalinduishara@gmail.com']);

  assert.equal(
    isVerifiedDecodedToken({ uid: 'u1', email_verified: true, email: 'a@example.com' }, admins),
    true
  );
  assert.equal(
    isVerifiedDecodedToken(
      { uid: 'u2', email_verified: false, firebase: { sign_in_provider: 'google.com' } },
      admins
    ),
    true
  );
  assert.equal(
    isVerifiedDecodedToken(
      { uid: 'u3', email_verified: false, email: 'ChalinduIshara@gmail.com' },
      admins
    ),
    true
  );
  assert.equal(
    isVerifiedDecodedToken({ uid: 'u4', email_verified: false, email: 'other@example.com' }, admins),
    false
  );
  assert.equal(
    isVerifiedDecodedToken({ uid: '', email_verified: true, email: 'a@example.com' }, admins),
    false
  );
});
