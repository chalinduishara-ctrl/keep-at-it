import test from 'node:test';
import assert from 'node:assert/strict';
import type { StudyResource } from '../types/edux';
import {
  getCommunityResourcesForLevel,
  isCommunityUploadedResource,
  mergeStudyResources,
} from './resourceMerge';

function makeResource(overrides: Partial<StudyResource> & { id: string }): StudyResource {
  return {
    level: 'al',
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: 'notes',
    title: 'Sample Resource',
    summary: 'Summary',
    content: 'Body',
    uploadedBy: 'Do at it Community',
    ownerId: 'user-a',
    createdAt: '2026-11-25T10:00:00Z',
    fileType: 'PDF Note',
    ...overrides,
  };
}

test('mergeStudyResources combines seed resources with community uploads from any user without duplicates', () => {
  const seed = [
    makeResource({ id: 'res-al-phy-1', ownerId: 'system', createdAt: '2026-11-20T10:00:00Z' }),
    makeResource({ id: 'res-ol-math-1', level: 'ol', ownerId: 'system', createdAt: '2026-11-19T10:00:00Z' }),
  ];
  const live = [
    makeResource({
      id: 'res_17330001_peer1',
      ownerId: 'peer-uid-999',
      title: 'Peer Uploaded Mechanics PDF',
      createdAt: '2026-12-01T12:00:00Z',
    }),
    makeResource({
      id: 'res-al-phy-1',
      ownerId: 'system',
      title: 'Updated Starter Note',
      createdAt: '2026-11-28T10:00:00Z',
    }),
  ];

  const merged = mergeStudyResources(live, seed);
  assert.equal(merged.length, 3);
  assert.equal(merged[0]?.id, 'res_17330001_peer1');
  assert.equal(merged[1]?.title, 'Updated Starter Note');
  assert.equal(merged[2]?.id, 'res-ol-math-1');
});

test('isCommunityUploadedResource and getCommunityResourcesForLevel surface uploads for all users', () => {
  const items: StudyResource[] = [
    makeResource({ id: 'res-seed-1', level: 'al', ownerId: 'system' }),
    makeResource({ id: 'res_userA_1', level: 'al', ownerId: 'user-a' }),
    makeResource({ id: 'res_userB_2', level: 'ol', ownerId: 'user-b' }),
  ];

  assert.equal(isCommunityUploadedResource(items[0]!), false);
  assert.equal(isCommunityUploadedResource(items[1]!), true);

  const alCommunity = getCommunityResourcesForLevel(items, 'al');
  assert.equal(alCommunity.length, 1);
  assert.equal(alCommunity[0]?.id, 'res_userA_1');

  const olCommunity = getCommunityResourcesForLevel(items, 'ol');
  assert.equal(olCommunity.length, 1);
  assert.equal(olCommunity[0]?.id, 'res_userB_2');
});
