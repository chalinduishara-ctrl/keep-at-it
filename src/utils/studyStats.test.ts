import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyLeaderboard,
  calculateTaskSummary,
  formatTimerSeconds,
  getTodaysTimetableSlots,
} from './studyStats';
import type { PeerScholar, StudyTask, TimetableSlot, UserProfile } from '../types/edux';

test('formats focus timer seconds with zero padding', () => {
  assert.deepEqual(formatTimerSeconds(1500), { minutes: '25', seconds: '00' });
  assert.deepEqual(formatTimerSeconds(65), { minutes: '01', seconds: '05' });
  assert.deepEqual(formatTimerSeconds(-5), { minutes: '00', seconds: '00' });
});

test('calculates task summary accurately', () => {
  const tasks: StudyTask[] = [
    { id: '1', text: 'Task A', subject: 'Physics', priority: 'high', completed: true, createdAt: '' },
    { id: '2', text: 'Task B', subject: 'Maths', priority: 'medium', completed: false, createdAt: '' },
    { id: '3', text: 'Task C', subject: 'Chemistry', priority: 'low', completed: true, createdAt: '' },
  ];
  assert.deepEqual(calculateTaskSummary(tasks), {
    total: 3,
    completed: 2,
    pending: 1,
    completionRate: 67,
  });
});

test('builds sorted study leaderboard including current user', () => {
  const profile: UserProfile = {
    uid: 'me',
    displayName: 'Kavindu Perera',
    email: 'kavindu@doatit.lk',
    stream: 'A/L Physical Science',
    bio: '',
    totalStudyMinutes: 420,
    sessionsCompleted: 14,
    streakDays: 6,
    followers: [],
    following: [],
    gallery: [],
  };
  const peers: PeerScholar[] = [
    { uid: 'p1', displayName: 'Nethmi Silva', stream: 'A/L Bio', bio: '', totalStudyMinutes: 510, isOnline: true, followersCount: 12, mutualCount: 2 },
    { uid: 'p2', displayName: 'Tharindu Jay', stream: 'O/L', bio: '', totalStudyMinutes: 300, isOnline: false, followersCount: 8, mutualCount: 1 },
  ];

  const board = buildStudyLeaderboard(profile, peers, 5);
  assert.equal(board[0].uid, 'p1');
  assert.equal(board[0].rank, 1);
  assert.equal(board[1].uid, 'me');
  assert.equal(board[1].isCurrentUser, true);
  assert.equal(board[1].rank, 2);
});

test('filters and sorts today timetable slots by hour', () => {
  const timetable: Record<string, TimetableSlot> = {
    'MON-14': { id: 'MON-14', day: 'MON', hour: 14, subject: 'Chemistry', room: 'Lab 2', timeLabel: '14:00', color: 'emerald' },
    'MON-8': { id: 'MON-8', day: 'MON', hour: 8, subject: 'Combined Maths', room: 'Hall A', timeLabel: '08:00', color: 'sky' },
    'TUE-9': { id: 'TUE-9', day: 'TUE', hour: 9, subject: 'Physics', room: 'Room 4', timeLabel: '09:00', color: 'indigo' },
  };
  const mon = getTodaysTimetableSlots(timetable, 'MON');
  assert.equal(mon.length, 2);
  assert.equal(mon[0].subject, 'Combined Maths');
  assert.equal(mon[1].subject, 'Chemistry');
});
