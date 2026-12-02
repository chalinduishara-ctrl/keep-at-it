import test from 'node:test';
import assert from 'node:assert/strict';
import type { StudyTask, UserProfile } from '../types/edux';
import {
  createDefaultSmartTimetableConfig,
  generateSmartTimetable,
  MAX_FIRESTORE_TIMETABLE_SLOTS,
  resolveUserSubjectNames,
  TIMETABLE_DAYS,
} from './smartTimetableGenerator';
import { buildStudyProgressSnapshot, isRoutineOrBreakSlot } from './studyProgressAnalytics';

test('resolveUserSubjectNames maps selected O/L and A/L subject IDs cleanly', () => {
  const alNames = resolveUserSubjectNames('al', ['al_physics', 'al_combined_maths', 'al_chemistry']);
  assert.deepEqual(alNames, ['Physics', 'Combined Maths', 'Chemistry']);

  const olFallback = resolveUserSubjectNames('ol', []);
  assert.ok(olFallback.includes('Mathematics'));
  assert.ok(olFallback.includes('Science'));
});

test('generateSmartTimetable protects meals, school, tuition classes and stays within Firestore slot ceiling', () => {
  const config = {
    ...createDefaultSmartTimetableConfig('al', ['al_physics', 'al_combined_maths', 'al_chemistry']),
    breakfastHour: 7,
    lunchHour: 14,
    dinnerHour: 20,
    hasSchool: true,
    schoolStartHour: 8,
    schoolEndHour: 13,
    classes: [
      { id: 'cls-1', subject: 'Physics Tuition', day: 'SAT' as const, startHour: 9, durationHours: 2 },
      { id: 'cls-2', subject: 'Maths Revision', day: 'WED' as const, startHour: 16, durationHours: 2 },
    ],
    weekdayStudyHours: 4,
    weekendStudyHours: 6,
  };

  const result = generateSmartTimetable(config);
  const slotCount = Object.keys(result.slots).length;

  assert.ok(slotCount <= MAX_FIRESTORE_TIMETABLE_SLOTS, `Expected <= 96 slots, got ${slotCount}`);
  assert.equal(result.slots['SAT-9']?.subject, 'Physics Tuition');
  assert.equal(result.slots['SAT-10']?.subject, 'Physics Tuition');
  assert.equal(result.slots['WED-16']?.subject, 'Maths Revision');
  assert.equal(result.slots['MON-8']?.subject, 'School Classes');
  assert.equal(result.slots['MON-7']?.room, 'Meal Break');
  assert.equal(result.slots['MON-14']?.room, 'Meal Break');
  assert.equal(result.slots['MON-20']?.room, 'Meal Break');
  assert.ok(result.summary.totalStudyHours >= 18);
});

test('gentle pacing never schedules back-to-back study sessions and inserts recharge breaks', () => {
  const config = {
    ...createDefaultSmartTimetableConfig('ol', ['ol_maths', 'ol_science', 'ol_english']),
    pacing: 'gentle' as const,
    preferredTime: 'afternoon' as const,
    weekdayStudyHours: 2,
    weekendStudyHours: 3,
    hasSchool: true,
  };

  const result = generateSmartTimetable(config);

  for (const day of TIMETABLE_DAYS) {
    const studyHoursForDay = Object.values(result.slots)
      .filter((s) => s.day === day && !isRoutineOrBreakSlot(s))
      .map((s) => s.hour)
      .sort((a, b) => a - b);

    for (let i = 1; i < studyHoursForDay.length; i += 1) {
      assert.ok(
        studyHoursForDay[i] - studyHoursForDay[i - 1] > 1,
        `Gentle pacing placed consecutive study hours on ${day}: ${studyHoursForDay[i - 1]} & ${studyHoursForDay[i]}`
      );
    }
  }
  assert.ok(result.summary.totalRechargeBreaks > 0);
});

test('exam sprint & weak subject priority allocate more hours to weak subjects and pending task subjects', () => {
  const config = {
    ...createDefaultSmartTimetableConfig('al', ['al_physics', 'al_combined_maths', 'al_chemistry']),
    daysUntilExam: 10,
    examName: 'A/L Term Test',
    pacing: 'balanced' as const,
    weekdayStudyHours: 3,
    weekendStudyHours: 5,
    subjectPreferences: [
      { subject: 'Physics', priority: 'weak' as const },
      { subject: 'Combined Maths', priority: 'normal' as const },
      { subject: 'Chemistry', priority: 'strong' as const },
    ],
    prioritizePendingTasks: true,
  };

  const tasks: StudyTask[] = [
    {
      id: 't1',
      text: 'Solve rotational dynamics paper',
      subject: 'Physics',
      priority: 'high',
      completed: false,
      createdAt: '2026-11-25T08:00:00Z',
    },
    {
      id: 't2',
      text: 'Electrostatics structured',
      subject: 'Physics',
      priority: 'high',
      completed: false,
      createdAt: '2026-11-25T09:00:00Z',
    },
  ];

  const result = generateSmartTimetable(config, tasks);
  const physicsHours = result.summary.subjectHours['Physics'] ?? 0;
  const chemHours = result.summary.subjectHours['Chemistry'] ?? 0;

  assert.match(result.summary.examPhaseLabel, /Final Sprint/);
  assert.ok(
    physicsHours > chemHours,
    `Expected weak Physics (${physicsHours}h) > strong Chemistry (${chemHours}h)`
  );
});

test('early_bird prefers 05:00-07:00 while night_owl avoids 05:00-06:00', () => {
  const base = createDefaultSmartTimetableConfig('al', ['al_physics', 'al_chemistry']);
  const early = generateSmartTimetable({
    ...base,
    wakeHour: 5,
    sleepHour: 22,
    preferredTime: 'early_bird',
    weekdayStudyHours: 2,
    weekendStudyHours: 3,
  });
  const night = generateSmartTimetable({
    ...base,
    wakeHour: 5,
    sleepHour: 23,
    preferredTime: 'night_owl',
    weekdayStudyHours: 2,
    weekendStudyHours: 3,
  });

  const earlyMorningCount = Object.values(early.slots).filter(
    (s) => !isRoutineOrBreakSlot(s) && s.hour >= 5 && s.hour <= 6
  ).length;
  const nightMorningCount = Object.values(night.slots).filter(
    (s) => !isRoutineOrBreakSlot(s) && s.hour >= 5 && s.hour <= 6
  ).length;
  const nightLateCount = Object.values(night.slots).filter(
    (s) => !isRoutineOrBreakSlot(s) && s.hour >= 19 && s.hour <= 22
  ).length;

  assert.ok(earlyMorningCount > 0, 'Early bird should use 05:00-06:00 study hours');
  assert.equal(nightMorningCount, 0, 'Night owl should not be forced into 05:00-06:00 study');
  assert.ok(nightLateCount > 0, 'Night owl should prioritize evening 19:00-22:00 slots');
});

test('buildStudyProgressSnapshot excludes meals, school routine, and recharge breaks from study hours', () => {
  const config = createDefaultSmartTimetableConfig('al', ['al_physics', 'al_combined_maths']);
  const generated = generateSmartTimetable(config);

  const profile: UserProfile = {
    uid: 'u-1',
    displayName: 'Kasun Perera',
    email: 'kasun@example.com',
    stream: 'Physical Science',
    studyLevel: 'al',
    selectedSubjects: ['al_physics', 'al_combined_maths'],
    onboardingCompleted: true,
    bio: '',
    totalStudyMinutes: 120,
    sessionsCompleted: 4,
    streakDays: 3,
    followers: [],
    following: [],
    gallery: [],
  };

  const snap = buildStudyProgressSnapshot({
    profile,
    tasks: [],
    resources: [],
    timetable: generated.slots,
    bookmarks: [],
    peers: [],
    posts: [],
    groups: [],
  });

  assert.equal(snap.totalWeeklyPlannedHours, generated.summary.totalStudyHours);
  assert.equal(
    snap.subjectAnalytics.some((s) => s.subjectName.toLowerCase().includes('school')),
    false
  );
  assert.equal(
    snap.subjectAnalytics.some((s) => s.subjectName.toLowerCase().includes('lunch')),
    false
  );
});
