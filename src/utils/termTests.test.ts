import test from 'node:test';
import assert from 'node:assert/strict';
import type { StudyResource } from '../types/edux';
import {
  filterResourcesByTermSlot,
  filterSubjectPapersByMode,
  formatTermLabel,
  getAdditionalTermTestGrades,
  getDefaultTermTestGrades,
  hasSubjectExamPapers,
  inferGradeForLevel,
  inferSchoolGradeFromAge,
  shouldShowExamModeSelector,
} from './termTests';

test('inferSchoolGradeFromAge maps Sri Lankan student ages to Grades 6–13 cleanly', () => {
  assert.equal(inferSchoolGradeFromAge(11), 6);
  assert.equal(inferSchoolGradeFromAge(12), 7);
  assert.equal(inferSchoolGradeFromAge(13), 8);
  assert.equal(inferSchoolGradeFromAge(14), 9);
  assert.equal(inferSchoolGradeFromAge(15), 10);
  assert.equal(inferSchoolGradeFromAge(16), 11);
  assert.equal(inferSchoolGradeFromAge(17), 12);
  assert.equal(inferSchoolGradeFromAge(18), 13);
  assert.equal(inferSchoolGradeFromAge(22), 13);
  assert.equal(inferSchoolGradeFromAge(10), 6);
});

test('A/L default term test grades always show Grades 12 and 13 (6 term slots total)', () => {
  assert.deepEqual(getDefaultTermTestGrades(17, 'al'), [12, 13]);
  assert.deepEqual(getDefaultTermTestGrades(18, 'al'), [12, 13]);
  assert.deepEqual(getDefaultTermTestGrades(undefined, 'al'), [12, 13]);
  assert.deepEqual(getAdditionalTermTestGrades([12, 13]), [6, 7, 8, 9, 10, 11]);
});

test('non-A/L students get their age-derived grade first and remaining grades under More', () => {
  assert.deepEqual(getDefaultTermTestGrades(14, 'ol'), [9]);
  assert.deepEqual(getDefaultTermTestGrades(15, 'ol'), [10]);
  assert.deepEqual(getDefaultTermTestGrades(16, 'ol'), [11]);
  assert.deepEqual(getDefaultTermTestGrades(18, 'ol'), [11]);
  assert.deepEqual(getAdditionalTermTestGrades([10]), [6, 7, 8, 9, 11, 12, 13]);
  assert.equal(inferGradeForLevel(18, 'al'), 13);
  assert.equal(inferGradeForLevel(17, 'al'), 12);
  assert.equal(formatTermLabel(1), '1st Term');
  assert.equal(formatTermLabel(2), '2nd Term');
  assert.equal(formatTermLabel(3), '3rd Term');
});

test('shouldShowExamModeSelector enables exam tab for A/L and Grade 11 O/L only', () => {
  assert.equal(shouldShowExamModeSelector(17, 'al'), true);
  assert.equal(shouldShowExamModeSelector(18, 'al'), true);
  assert.equal(shouldShowExamModeSelector(16, 'ol'), true);
  assert.equal(shouldShowExamModeSelector(15, 'ol'), false);
  assert.equal(shouldShowExamModeSelector(14, 'ol'), false);
});

test('filterResourcesByTermSlot and filterSubjectPapersByMode isolate term vs exam papers cleanly', () => {
  const sample: StudyResource[] = [
    {
      id: 't1',
      level: 'al',
      subjectId: 'al_physics',
      subjectName: 'Physics',
      category: 'papers',
      title: 'Grade 12 1st Term Test',
      summary: 'Mechanics',
      content: 'Q1...',
      uploadedBy: 'Do at it',
      ownerId: 'system',
      createdAt: '2026-11-20T00:00:00Z',
      fileType: 'Term Test',
      grade: 12,
      term: 1,
    },
    {
      id: 't2',
      level: 'al',
      subjectId: 'al_physics',
      subjectName: 'Physics',
      category: 'papers',
      title: 'Grade 13 2nd Term Test',
      summary: 'Fields',
      content: 'Q1...',
      uploadedBy: 'Do at it',
      ownerId: 'system',
      createdAt: '2026-11-20T00:00:00Z',
      fileType: 'Term Test',
      grade: 13,
      term: 2,
    },
    {
      id: 'ex1',
      level: 'al',
      subjectId: 'al_physics',
      subjectName: 'Physics',
      category: 'papers',
      title: 'G.C.E. A/L 2024 Past Paper',
      summary: 'Full exam',
      content: 'Essay...',
      uploadedBy: 'Do at it',
      ownerId: 'system',
      createdAt: '2026-11-21T00:00:00Z',
      fileType: 'Past Paper',
    },
  ];
  const matched = filterResourcesByTermSlot(sample, 'al', 'al_physics', 12, 1);
  assert.equal(matched.length, 1);
  assert.equal(matched[0]?.id, 't1');

  const termOnly = filterSubjectPapersByMode(sample, 'al', 'al_physics', 'term');
  assert.equal(termOnly.length, 2);

  const examOnly = filterSubjectPapersByMode(sample, 'al', 'al_physics', 'exam');
  assert.equal(examOnly.length, 1);
  assert.equal(examOnly[0]?.id, 'ex1');
});

test('hasSubjectExamPapers detects uploaded exam/past papers for any grade', () => {
  const papers: StudyResource[] = [
    {
      id: 'ol_term',
      level: 'ol',
      subjectId: 'ol_science',
      subjectName: 'Science',
      category: 'papers',
      title: 'Grade 10 Term 1 Science',
      summary: 'Term test',
      content: 'Q1',
      uploadedBy: 'Do at it Community',
      ownerId: 'user-1',
      createdAt: '2026-12-01T00:00:00Z',
      fileType: 'Term Test',
      grade: 10,
      term: 1,
    },
    {
      id: 'ol_exam_uploaded',
      level: 'ol',
      subjectId: 'ol_maths',
      subjectName: 'Mathematics',
      category: 'papers',
      title: '2024 O/L Maths Past Paper PDF',
      summary: 'Uploaded past paper',
      content: '[[edux_file:res_file]]',
      uploadedBy: 'Do at it Community',
      ownerId: 'user-2',
      createdAt: '2026-12-02T00:00:00Z',
      fileType: 'Past Paper',
    },
  ];
  assert.equal(hasSubjectExamPapers(papers, 'ol', 'ol_science'), false);
  assert.equal(hasSubjectExamPapers(papers, 'ol', 'ol_maths'), true);
  assert.equal(hasSubjectExamPapers(papers, 'ol', undefined), false);
});


