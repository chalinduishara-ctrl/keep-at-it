import test from 'node:test';
import assert from 'node:assert/strict';
import type { PeerScholar, StudyResource, StudyTask, TimetableSlot, UserProfile } from '../types/edux';
import { buildStudyProgressSnapshot, computeFocusMilestone } from './studyProgressAnalytics';

const BASE_PROFILE: UserProfile = {
  uid: 'user-1',
  displayName: 'Nethmi Perera',
  email: 'nethmi@example.com',
  stream: 'Physical Science',
  studyLevel: 'al',
  selectedSubjects: ['al_physics', 'al_maths', 'al_chemistry'],
  onboardingCompleted: true,
  bio: '',
  totalStudyMinutes: 95,
  sessionsCompleted: 3,
  streakDays: 4,
  followers: [],
  following: ['peer-1'],
  gallery: [],
};

test('computeFocusMilestone computes progress toward the next hour goal', () => {
  const m = computeFocusMilestone(95);
  assert.equal(m.prevMilestoneMinutes, 60);
  assert.equal(m.nextMilestoneMinutes, 180);
  assert.equal(m.minutesRemaining, 85);
  assert.equal(m.progressPct, 29);
  assert.equal(m.milestoneLabel, '3h Goal');
});

test('buildStudyProgressSnapshot aggregates chosen subjects, priorities, weekly rhythm, and peer rank accurately', () => {
  const now = new Date('2026-11-25T10:00:00Z'); // Wednesday
  const tasks: StudyTask[] = [
    {
      id: 't1',
      text: 'Solve mechanics past paper',
      subject: 'Physics',
      priority: 'high',
      completed: false,
      createdAt: '2026-11-25T08:00:00Z',
    },
    {
      id: 't2',
      text: 'Integration drill',
      subject: 'Combined Maths',
      priority: 'medium',
      completed: true,
      createdAt: '2026-11-24T08:00:00Z',
    },
  ];
  const timetable: Record<string, TimetableSlot> = {
    'WED-8': {
      id: 'WED-8',
      day: 'WED',
      hour: 8,
      subject: 'Physics',
      room: 'Desk',
      timeLabel: '08:00',
      color: 'sky',
    },
    'FRI-16': {
      id: 'FRI-16',
      day: 'FRI',
      hour: 16,
      subject: 'Chemistry',
      room: 'Desk',
      timeLabel: '16:00',
      color: 'emerald',
    },
  };
  const resources: StudyResource[] = [
    {
      id: 'r1',
      level: 'al',
      subjectId: 'al_physics',
      subjectName: 'Physics',
      category: 'notes',
      title: 'Rotational Dynamics',
      summary: 'Notes',
      content: 'Content',
      uploadedBy: 'Nethmi Perera',
      ownerId: 'user-1',
      createdAt: '2026-11-20T00:00:00Z',
      fileType: 'PDF Note',
    },
  ];
  const peers: PeerScholar[] = [
    {
      uid: 'peer-1',
      displayName: 'Kavindu Silva',
      stream: 'Physical Science',
      bio: '',
      totalStudyMinutes: 120,
      isOnline: true,
      followersCount: 5,
      mutualCount: 1,
    },
  ];

  const snapshot = buildStudyProgressSnapshot({
    profile: BASE_PROFILE,
    tasks,
    resources,
    timetable,
    bookmarks: [],
    peers,
    posts: [],
    groups: [],
    now,
  });

  assert.equal(snapshot.taskSummary.completed, 1);
  assert.equal(snapshot.taskSummary.pending, 1);
  assert.equal(snapshot.taskSummary.completionRate, 50);

  assert.equal(snapshot.priorityBreakdown[0].priority, 'high');
  assert.equal(snapshot.priorityBreakdown[0].pending, 1);
  assert.equal(snapshot.priorityBreakdown[1].completed, 1);

  assert.equal(snapshot.totalWeeklyPlannedHours, 2);
  const wed = snapshot.weeklyRhythm.find((d) => d.dayCode === 'WED');
  assert.ok(wed);
  assert.equal(wed.plannedHours, 1);
  assert.equal(wed.tasksCreated, 1);

  assert.equal(snapshot.rankComparison.userRank, 2);
  assert.equal(snapshot.rankComparison.nextPeerName, 'Kavindu');
  assert.equal(snapshot.rankComparison.minutesBehindNext, 25);

  assert.equal(snapshot.userNotesCount, 1);
  assert.equal(snapshot.nextStudyMove.target, 'timer');
  assert.match(snapshot.nextStudyMove.headline, /Physics/);
});

test('buildStudyProgressSnapshot handles fresh zero-data user gracefully and prompts first focus sprint', () => {
  const freshProfile: UserProfile = {
    ...BASE_PROFILE,
    totalStudyMinutes: 0,
    sessionsCompleted: 0,
    streakDays: 1,
    selectedSubjects: ['ol_maths'],
    studyLevel: 'ol',
  };

  const snapshot = buildStudyProgressSnapshot({
    profile: freshProfile,
    tasks: [],
    resources: [],
    timetable: {},
    bookmarks: [],
    peers: [],
    posts: [],
    groups: [],
  });

  assert.equal(snapshot.taskSummary.total, 0);
  assert.equal(snapshot.focusMilestone.currentMinutes, 0);
  assert.equal(snapshot.nextStudyMove.target, 'timer');
  assert.equal(snapshot.subjectAnalytics.length, 1);
  assert.equal(snapshot.subjectAnalytics[0].subjectId, 'ol_maths');
});
