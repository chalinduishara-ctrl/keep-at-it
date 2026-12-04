import type { StudyLevel, StudyResource, TermNumber } from '../types/edux';

export const ALL_SCHOOL_GRADES = [6, 7, 8, 9, 10, 11, 12, 13] as const;
export const TERM_NUMBERS: readonly TermNumber[] = [1, 2, 3];

export function formatTermLabel(term: TermNumber): string {
  if (term === 1) return '1st Term';
  if (term === 2) return '2nd Term';
  return '3rd Term';
}

/**
 * Maps a student's login/onboarding age to their Sri Lankan school grade (Grades 6–13).
 * Rule: Grade = Age - 5 (e.g., 11 -> Gr 6, 15 -> Gr 10, 16 -> Gr 11, 17 -> Gr 12, 18 -> Gr 13).
 */
export function inferSchoolGradeFromAge(age?: number | null): number {
  if (typeof age !== 'number' || !Number.isFinite(age)) {
    return 12;
  }
  const rounded = Math.round(age);
  return Math.max(6, Math.min(13, rounded - 5));
}

/**
 * Returns the primary highlighted grade for the current exam level based on the student's age.
 */
export function inferGradeForLevel(age: number | null | undefined, level: StudyLevel): number {
  if (typeof age !== 'number' || !Number.isFinite(age)) {
    return level === 'al' ? 12 : 10;
  }
  const rawGrade = inferSchoolGradeFromAge(age);
  if (level === 'al') {
    return rawGrade >= 12 ? rawGrade : 12;
  }
  return Math.min(11, Math.max(6, rawGrade));
}

/**
 * Returns the default visible grade sections inside a subject's Term Test Papers panel:
 * - A/L ('al'): always Grade 12 and Grade 13 (1st, 2nd, 3rd Term each = 6 term slots).
 * - Other / O/L ('ol'): their age-derived school grade (showing 1st, 2nd, 3rd Term).
 */
export function getDefaultTermTestGrades(age: number | null | undefined, level: StudyLevel): number[] {
  if (level === 'al') {
    return [12, 13];
  }
  return [inferGradeForLevel(age, 'ol')];
}

/**
 * Returns all additional grades shown when clicking "More".
 */
export function getAdditionalTermTestGrades(defaultGrades: readonly number[]): number[] {
  const defaultSet = new Set(defaultGrades);
  return ALL_SCHOOL_GRADES.filter((g) => !defaultSet.has(g));
}

export interface TermSlotSelection {
  grade: number;
  term: TermNumber;
}

export type PaperMode = 'term' | 'exam';

export function shouldShowExamModeSelector(age: number | null | undefined, level: StudyLevel): boolean {
  if (level === 'al') return true;
  return inferGradeForLevel(age, 'ol') >= 11;
}

export function hasSubjectExamPapers(
  resources: readonly StudyResource[],
  level: StudyLevel,
  subjectId: string | undefined
): boolean {
  if (!subjectId) return false;
  return resources.some(
    (item) =>
      item.level === level &&
      item.category === 'papers' &&
      item.subjectId === subjectId &&
      item.fileType !== 'Term Test' &&
      item.grade === undefined
  );
}

export function filterResourcesByTermSlot(
  resources: readonly StudyResource[],
  level: StudyLevel,
  subjectId: string,
  grade: number,
  term: TermNumber
): StudyResource[] {
  return resources.filter(
    (item) =>
      item.level === level &&
      item.category === 'papers' &&
      item.subjectId === subjectId &&
      item.grade === grade &&
      item.term === term
  );
}

export function filterSubjectPapersByMode(
  resources: readonly StudyResource[],
  level: StudyLevel,
  subjectId: string,
  mode: PaperMode,
  slot: TermSlotSelection | null = null
): StudyResource[] {
  return resources.filter((item) => {
    if (item.level !== level || item.category !== 'papers' || item.subjectId !== subjectId) {
      return false;
    }
    const isTermTest = item.fileType === 'Term Test' || item.grade !== undefined;
    if (mode === 'exam') {
      return !isTermTest;
    }
    if (!isTermTest) {
      return false;
    }
    if (slot) {
      return item.grade === slot.grade && item.term === slot.term;
    }
    return true;
  });
}

