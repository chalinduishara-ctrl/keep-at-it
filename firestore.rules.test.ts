import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

test('firestore.rules enforces rules_version 2 and default-deny safety net', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
});

test('every collection in firebase-blueprint.json has explicit rules coverage', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 10);
  for (const collectionPath of [
    'users',
    'publicProfiles',
    'tasks',
    'resources',
    'posts',
    'comments',
    'stories',
    'chats',
    'groups',
    'messages',
  ]) {
    assert.ok(rulesText.includes(collectionPath), `Missing match rule for ${collectionPath}`);
  }
});

test('Dirty Dozen protections: verified email gate, strict keys, immutable fields, and ID guard', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesText, /function\s+isValidId\(id\)/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly/);
  assert.match(rulesText, /keys\(\)\.hasOnly/);
  assert.match(rulesText, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  assert.match(rulesText, /isSelfUidListToggle/);
  assert.doesNotMatch(rulesText, /allow\s+(read|get|list|write|create|update|delete):\s*if\s+true\s*;/);
});

test('student onboarding and Play Store consent fields are validated cleanly and remain private to /users/{uid}', () => {
  assert.match(rulesText, /age\s+is\s+int/);
  assert.match(rulesText, /studyLevel\s+in\s+\['ol',\s*'al'\]/);
  assert.match(rulesText, /selectedSubjects\s+is\s+list/);
  assert.match(rulesText, /onboardingCompleted\s+is\s+bool/);
  assert.match(rulesText, /termsAccepted\s+is\s+bool/);
  assert.match(rulesText, /termsAcceptedAt\s+is\s+timestamp/);
  assert.match(rulesText, /termsAcceptedAt\s*==\s*request\.time/);
  assert.match(rulesText, /isValidString\(data\.termsVersion,\s*1,\s*24\)/);
});

test('community list rules use static-query-evaluable createdAt bounds rather than non-evaluable type checks', () => {
  const createdAtBoundMatches = rulesText.match(/allow\s+list:\s*if\s+[^;]*resource\.data\.createdAt\s*>=\s*timestamp\.date\(2020,\s*1,\s*1\)/g) ?? [];
  assert.equal(createdAtBoundMatches.length, 3);
  assert.doesNotMatch(rulesText, /allow\s+list:[^\n]*resource\.data\.userId\s+is\s+string/);
});

test('StudyResource rules allow Term Test fileType, open verified access, and anonymization', () => {
  assert.match(rulesText, /'Term Test'/);
  assert.match(rulesText, /data\.grade\s*>=\s*6\s*&&\s*data\.grade\s*<=\s*13/);
  assert.match(rulesText, /data\.term\s*>=\s*1\s*&&\s*data\.term\s*<=\s*3/);
  assert.match(rulesText, /incoming\(\)\.ownerId\s*==\s*'community'/);
  assert.match(rulesText, /incoming\(\)\.uploadedBy\s*==\s*'Do at it Community'/);
});

test('self-service account deletion and full admin moderation rules are present', () => {
  assert.match(rulesText, /match \/users\/\{uid\}[\s\S]*?allow delete: if isValidId\(uid\) && \(isOwner\(uid\) \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /match \/publicProfiles\/\{uid\}[\s\S]*?allow delete: if isValidId\(uid\) && \(isOwner\(uid\) \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /match \/chats\/\{chatId\}[\s\S]*?allow delete: if isValidId\(chatId\) && isVerifiedUser\(\) &&\s*\(request\.auth\.uid in existing\(\)\.participants \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /request\.auth\.uid in existing\(\)\.memberIds[\s\S]*?!\(request\.auth\.uid in incoming\(\)\.memberIds\)/);
});

