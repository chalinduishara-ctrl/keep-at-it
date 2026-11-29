import crypto from 'node:crypto';
import {
  AL_STREAM_OPTIONS,
  AL_SUBJECTS,
  DEFAULT_OL_SUBJECT_IDS,
  OL_SUBJECTS,
} from '../../src/data/seedData.ts';
import {
  ACADEMIC_AFFIRMATIONS,
  getDailyAffirmation,
} from '../../src/utils/affirmations.ts';

export interface CatalogPayload {
  olSubjects: typeof OL_SUBJECTS;
  alSubjects: typeof AL_SUBJECTS;
  alStreams: typeof AL_STREAM_OPTIONS;
  defaultOlSubjectIds: typeof DEFAULT_OL_SUBJECT_IDS;
}

export interface CachedPayloadWithEtag<T> {
  payload: T;
  etag: string;
}

function computeEtag(data: unknown): string {
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(data))
    .digest('base64url')
    .slice(0, 22);
  return `"${hash}"`;
}

export function buildCurriculumCatalog(): CachedPayloadWithEtag<CatalogPayload> {
  const payload: CatalogPayload = {
    olSubjects: OL_SUBJECTS,
    alSubjects: AL_SUBJECTS,
    alStreams: AL_STREAM_OPTIONS,
    defaultOlSubjectIds: DEFAULT_OL_SUBJECT_IDS,
  };
  return {
    payload,
    etag: computeEtag(payload),
  };
}

export function buildDailyAffirmations(date: Date = new Date()) {
  const payload = {
    daily: getDailyAffirmation(date),
    items: ACADEMIC_AFFIRMATIONS,
  };
  return {
    payload,
    etag: computeEtag(payload),
  };
}
