import type { StudyLevel, StudyResource } from '../types/edux';

export function isCommunityUploadedResource(resource: Pick<StudyResource, 'id'>): boolean {
  return Boolean(resource.id) && !resource.id.startsWith('res-');
}

export function mergeStudyResources(
  liveResources: readonly StudyResource[],
  seedResources: readonly StudyResource[]
): StudyResource[] {
  const byId = new Map<string, StudyResource>();
  for (const item of seedResources) {
    if (item?.id) {
      byId.set(item.id, item);
    }
  }
  for (const item of liveResources) {
    if (item?.id) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getCommunityResourcesForLevel(
  resources: readonly StudyResource[],
  level: StudyLevel,
  limitCount = 12
): StudyResource[] {
  return resources
    .filter((item) => item.level === level && isCommunityUploadedResource(item))
    .slice(0, Math.max(0, limitCount));
}
