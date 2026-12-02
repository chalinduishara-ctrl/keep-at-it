import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  buildDeterministicChatId,
  isAdminEmail,
  isValidBlueprintId,
  sanitizeAge,
  sanitizeBoundedText,
  sanitizeCoordinate,
  sanitizeImageDataUrl,
  sanitizeLocationLabel,
  sanitizeSafeHttpUrl,
  sanitizeSelectedSubjects,
  sanitizeStudyLevel,
} from './validation.ts';

test('isValidBlueprintId accepts safe IDs and rejects traversal or oversized IDs', () => {
  assert.equal(isValidBlueprintId('user_123-abc'), true);
  assert.equal(isValidBlueprintId('../etc/passwd'), false);
  assert.equal(isValidBlueprintId('bad/id'), false);
  assert.equal(isValidBlueprintId('a'.repeat(BLUEPRINT_LIMITS.maxIdLength + 1)), false);
});

test('sanitizeSafeHttpUrl allows http/https and blocks javascript/data/file URIs', () => {
  assert.equal(sanitizeSafeHttpUrl('https://www.doenets.lk/papers'), 'https://www.doenets.lk/papers');
  assert.equal(sanitizeSafeHttpUrl('doenets.lk'), 'https://doenets.lk/');
  assert.equal(sanitizeSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHttpUrl('javascript:123'), null);
  assert.equal(sanitizeSafeHttpUrl('file:///etc/passwd'), null);
  assert.equal(sanitizeSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
});

test('sanitizeBoundedText trims and caps length to blueprint boundary', () => {
  assert.equal(sanitizeBoundedText('  hello world  ', 5), 'hello');
});

test('sanitizeImageDataUrl rejects non-image, svg, or oversized data URLs', () => {
  assert.equal(sanitizeImageDataUrl('data:text/html,hi'), undefined);
  assert.equal(sanitizeImageDataUrl('data:image/svg+xml;base64,AAAA'), undefined);
  assert.equal(sanitizeImageDataUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(
    sanitizeImageDataUrl('data:image/png;base64,' + 'A'.repeat(BLUEPRINT_LIMITS.maxPostImageLength)),
    undefined
  );
});

test('buildDeterministicChatId produces order-independent ID', () => {
  assert.equal(buildDeterministicChatId('uidB', 'uidA'), 'uidA_uidB');
  assert.equal(buildDeterministicChatId('uidA', 'uidB'), 'uidA_uidB');
});

test('isAdminEmail matches configured verified admin emails case-insensitively', () => {
  assert.equal(isAdminEmail('CHALINDUISHARA@GMAIL.COM'), true);
  assert.equal(isAdminEmail('student@example.com'), false);
});

test('sanitizeAge clamps valid student ages and rejects out-of-range inputs', () => {
  assert.equal(sanitizeAge(18), 18);
  assert.equal(sanitizeAge('16.6'), 17);
  assert.equal(sanitizeAge(9), undefined);
  assert.equal(sanitizeAge(65), undefined);
  assert.equal(sanitizeAge('abc'), undefined);
});

test('sanitizeStudyLevel normalizes ol and defaults others to al', () => {
  assert.equal(sanitizeStudyLevel('ol'), 'ol');
  assert.equal(sanitizeStudyLevel('al'), 'al');
  assert.equal(sanitizeStudyLevel('other'), 'al');
});

test('sanitizeSelectedSubjects deduplicates, validates IDs, and caps count', () => {
  const many = Array.from({ length: 20 }, (_, i) => `sub_${i}`);
  const result = sanitizeSelectedSubjects(['al_physics', 'al_physics', '../bad', ...many]);
  assert.equal(result.includes('../bad'), false);
  assert.equal(result.filter((x) => x === 'al_physics').length, 1);
  assert.equal(result.length, BLUEPRINT_LIMITS.maxSelectedSubjects);
});

test('sanitizeCoordinate rounds to ~5km grid and rejects out-of-range coordinates', () => {
  assert.equal(sanitizeCoordinate(6.9271, -90, 90), 6.95);
  assert.equal(sanitizeCoordinate(79.8612, -180, 180), 79.85);
  assert.equal(sanitizeCoordinate(95, -90, 90), undefined);
  assert.equal(sanitizeCoordinate('invalid', -90, 90), undefined);
});

test('sanitizeLocationLabel bounds length and rejects blank strings', () => {
  assert.equal(sanitizeLocationLabel('  Colombo  '), 'Colombo');
  assert.equal(sanitizeLocationLabel('   '), undefined);
  assert.equal(sanitizeLocationLabel('x'.repeat(100))?.length, BLUEPRINT_LIMITS.maxLocationLabelLength);
});

