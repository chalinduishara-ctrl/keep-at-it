import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACADEMIC_AFFIRMATIONS,
  getDailyAffirmation,
  getRandomAffirmation,
} from './affirmations';

test('getDailyAffirmation returns a valid quote deterministically for the same day', () => {
  const morning = new Date('2026-11-26T07:00:00Z');
  const evening = new Date('2026-11-26T21:30:00Z');
  const q1 = getDailyAffirmation(morning);
  const q2 = getDailyAffirmation(evening);

  assert.equal(q1.id, q2.id);
  assert.ok(q1.quote.length > 0);
  assert.ok(ACADEMIC_AFFIRMATIONS.some((a) => a.id === q1.id));
});

test('getRandomAffirmation avoids repeating the excluded quote', () => {
  const current = ACADEMIC_AFFIRMATIONS[0];
  const next = getRandomAffirmation(current.id, () => 0);
  assert.notEqual(next.id, current.id);
});
