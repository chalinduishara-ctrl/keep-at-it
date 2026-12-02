import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_WORKSPACE_STATE } from '../data/seedData';
import { searchWorkspaceItems } from './quickSearch';

test('searchWorkspaceItems returns empty array for blank query', () => {
  const results = searchWorkspaceItems('   ', INITIAL_WORKSPACE_STATE.resources, INITIAL_WORKSPACE_STATE.tasks);
  assert.deepEqual(results, []);
});

test('searchWorkspaceItems finds matching tools, subjects, and resources', () => {
  const results = searchWorkspaceItems('physics', INITIAL_WORKSPACE_STATE.resources, INITIAL_WORKSPACE_STATE.tasks, 10);
  assert.ok(results.length > 0);
  const subjectMatch = results.find((r) => r.kind === 'subject' && r.title.includes('Physics'));
  assert.ok(subjectMatch);
  assert.equal(subjectMatch.studySubjectId, 'al_physics');
  assert.ok(results.some((r) => r.kind === 'resource' && r.studyLevel === 'al'));
});

test('searchWorkspaceItems locates tools by keyword like pomodoro', () => {
  const results = searchWorkspaceItems('pomodoro', INITIAL_WORKSPACE_STATE.resources, INITIAL_WORKSPACE_STATE.tasks);
  assert.equal(results[0]?.targetTab, 'timer');
});

test('searchWorkspaceItems locates Download App by apk keyword', () => {
  const results = searchWorkspaceItems('apk', INITIAL_WORKSPACE_STATE.resources, INITIAL_WORKSPACE_STATE.tasks);
  assert.equal(results[0]?.targetTab, 'download');
});

