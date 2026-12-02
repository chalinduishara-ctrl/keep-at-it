import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import type {
  PeerScholar,
  SocialPost,
  StudyBookmark,
  StudyGroup,
  StudyLevel,
  StudyResource,
  StudyTask,
  TaskPriority,
  TimetableSlot,
  UserProfile,
} from '../types/edux';
import { buildStudyLeaderboard, calculateTaskSummary } from './studyStats';

const ROUTINE_ROOM_TAGS = new Set([
  'meal break',
  'school routine',
  'recharge break',
  'rest & sleep',
]);

const ROUTINE_SUBJECT_NAMES = new Set([
  'breakfast & prep',
  'breakfast',
  'lunch & unwind',
  'lunch',
  'dinner & family',
  'dinner',
  'school classes',
  'recharge & hobby break',
  'recharge break',
  'rest break',
  'sleep wind-down',
]);

export function isRoutineOrBreakSlot(slot: TimetableSlot): boolean {
  const room = slot.room.trim().toLowerCase();
  if (ROUTINE_ROOM_TAGS.has(room)) return true;
  const sub = slot.subject.trim().toLowerCase();
  return ROUTINE_SUBJECT_NAMES.has(sub);
}

export interface PriorityBreakdownItem {
  priority: TaskPriority;
  label: string;
  completed: number;
  pending: number;
  total: number;
}

export interface SubjectAnalyticsItem {
  subjectId: string | null;
  subjectName: string;
  studyLevel: StudyLevel;
  isChosen: boolean;
  tasksCompleted: number;
  tasksPending: number;
  tasksTotal: number;
  completionPct: number;
  resourcesCount: number;
  scheduledHours: number;
}

export interface WeeklyRhythmDay {
  dayCode: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
  label: string;
  isToday: boolean;
  plannedHours: number;
  tasksCreated: number;
  tasksCompleted: number;
}

export interface FocusMilestoneInfo {
  currentMinutes: number;
  prevMilestoneMinutes: number;
  nextMilestoneMinutes: number;
  progressPct: number;
  minutesRemaining: number;
  milestoneLabel: string;
}

export interface RankComparisonInfo {
  userRank: number;
  totalRanked: number;
  nextPeerName: string | null;
  minutesBehindNext: number;
  topPeers: Array<{
    uid: string;
    name: string;
    minutes: number;
    isCurrentUser: boolean;
    rank: number;
  }>;
}

export interface NextStudyMove {
  headline: string;
  reason: string;
  ctaLabel: string;
  target: 'timer' | 'studies' | 'tasks' | 'timetable';
  studyLevel?: StudyLevel;
  subjectId?: string | null;
}

export interface StudyProgressSnapshot {
  taskSummary: ReturnType<typeof calculateTaskSummary>;
  priorityBreakdown: PriorityBreakdownItem[];
  subjectAnalytics: SubjectAnalyticsItem[];
  weeklyRhythm: WeeklyRhythmDay[];
  focusMilestone: FocusMilestoneInfo;
  rankComparison: RankComparisonInfo;
  userNotesCount: number;
  userPostsCount: number;
  userPostLikes: number;
  bookmarksCount: number;
  groupsCount: number;
  totalWeeklyPlannedHours: number;
  nextStudyMove: NextStudyMove;
}

const WEEKDAYS: Array<{ code: WeeklyRhythmDay['dayCode']; label: string; jsDay: number }> = [
  { code: 'MON', label: 'Mon', jsDay: 1 },
  { code: 'TUE', label: 'Tue', jsDay: 2 },
  { code: 'WED', label: 'Wed', jsDay: 3 },
  { code: 'THU', label: 'Thu', jsDay: 4 },
  { code: 'FRI', label: 'Fri', jsDay: 5 },
  { code: 'SAT', label: 'Sat', jsDay: 6 },
  { code: 'SUN', label: 'Sun', jsDay: 0 },
];

const FOCUS_MILESTONES_MINUTES = [60, 180, 300, 600, 1200, 1800, 3000, 6000];

const ALL_SUBJECTS = [...AL_SUBJECTS, ...OL_SUBJECTS];

function normalizeSubjectKey(name: string): string {
  return name.trim().toLowerCase();
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentWeekDateMap(now: Date): Map<WeeklyRhythmDay['dayCode'], string> {
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const offsetFromMonday = jsDay === 0 ? 6 : jsDay - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetFromMonday);
  const map = new Map<WeeklyRhythmDay['dayCode'], string>();
  WEEKDAYS.forEach((wd, idx) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    map.set(wd.code, getLocalDateKey(dt));
  });
  return map;
}

export function computeFocusMilestone(totalMinutes: number): FocusMilestoneInfo {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  let prev = 0;
  let next = FOCUS_MILESTONES_MINUTES[FOCUS_MILESTONES_MINUTES.length - 1];

  for (const target of FOCUS_MILESTONES_MINUTES) {
    if (safeMinutes < target) {
      next = target;
      break;
    }
    prev = target;
  }

  if (safeMinutes >= next) {
    prev = next;
    next = Math.ceil((safeMinutes + 60) / 600) * 600;
  }

  const span = Math.max(1, next - prev);
  const progressPct = Math.min(100, Math.max(0, Math.round(((safeMinutes - prev) / span) * 100)));
  const minutesRemaining = Math.max(0, next - safeMinutes);
  const nextHours = next >= 60 ? `${Math.round(next / 60)}h Goal` : `${next}m Goal`;

  return {
    currentMinutes: safeMinutes,
    prevMilestoneMinutes: prev,
    nextMilestoneMinutes: next,
    progressPct,
    minutesRemaining,
    milestoneLabel: nextHours,
  };
}

export function buildStudyProgressSnapshot(params: {
  profile: UserProfile;
  tasks: StudyTask[];
  resources: StudyResource[];
  timetable: Record<string, TimetableSlot>;
  bookmarks: StudyBookmark[];
  peers: PeerScholar[];
  posts: SocialPost[];
  groups: StudyGroup[];
  now?: Date;
}): StudyProgressSnapshot {
  const {
    profile,
    tasks,
    resources,
    timetable,
    bookmarks,
    peers,
    posts,
    groups,
    now = new Date(),
  } = params;

  const taskSummary = calculateTaskSummary(tasks);

  // 1. Priority breakdown
  const priorityOrder: Array<{ priority: TaskPriority; label: string }> = [
    { priority: 'high', label: 'Urgent' },
    { priority: 'medium', label: 'Medium' },
    { priority: 'low', label: 'Low' },
  ];
  const priorityBreakdown: PriorityBreakdownItem[] = priorityOrder.map(({ priority, label }) => {
    const matching = tasks.filter((t) => t.priority === priority);
    const completed = matching.filter((t) => t.completed).length;
    return {
      priority,
      label,
      completed,
      pending: matching.length - completed,
      total: matching.length,
    };
  });

  // 2. Subject analytics combining chosen subjects, tasks, library resources, and timetable
  const userLevel: StudyLevel = profile.studyLevel ?? 'al';
  const chosenIds = new Set(profile.selectedSubjects ?? []);
  const subjectMap = new Map<string, SubjectAnalyticsItem>();

  for (const subjectId of chosenIds) {
    const meta = ALL_SUBJECTS.find((s) => s.id === subjectId);
    if (!meta) continue;
    const key = normalizeSubjectKey(meta.name);
    subjectMap.set(key, {
      subjectId: meta.id,
      subjectName: meta.name,
      studyLevel: meta.level,
      isChosen: true,
      tasksCompleted: 0,
      tasksPending: 0,
      tasksTotal: 0,
      completionPct: 0,
      resourcesCount: 0,
      scheduledHours: 0,
    });
  }

  for (const task of tasks) {
    const cleanName = task.subject.trim() || 'General';
    const key = normalizeSubjectKey(cleanName);
    const meta = ALL_SUBJECTS.find((s) => normalizeSubjectKey(s.name) === key);
    const existing = subjectMap.get(key) ?? {
      subjectId: meta?.id ?? null,
      subjectName: meta?.name ?? cleanName,
      studyLevel: meta?.level ?? userLevel,
      isChosen: meta ? chosenIds.has(meta.id) : false,
      tasksCompleted: 0,
      tasksPending: 0,
      tasksTotal: 0,
      completionPct: 0,
      resourcesCount: 0,
      scheduledHours: 0,
    };
    existing.tasksTotal += 1;
    if (task.completed) existing.tasksCompleted += 1;
    else existing.tasksPending += 1;
    subjectMap.set(key, existing);
  }

  for (const slot of Object.values(timetable)) {
    const cleanName = slot.subject.trim();
    if (!cleanName || isRoutineOrBreakSlot(slot)) continue;
    const key = normalizeSubjectKey(cleanName);
    const entry = subjectMap.get(key);
    if (entry) {
      entry.scheduledHours += 1;
    } else {
      const meta = ALL_SUBJECTS.find((s) => normalizeSubjectKey(s.name) === key);
      subjectMap.set(key, {
        subjectId: meta?.id ?? null,
        subjectName: meta?.name ?? cleanName,
        studyLevel: meta?.level ?? userLevel,
        isChosen: meta ? chosenIds.has(meta.id) : false,
        tasksCompleted: 0,
        tasksPending: 0,
        tasksTotal: 0,
        completionPct: 0,
        resourcesCount: 0,
        scheduledHours: 1,
      });
    }
  }

  for (const res of resources) {
    const keyByName = normalizeSubjectKey(res.subjectName);
    const entry = subjectMap.get(keyByName)
      ?? Array.from(subjectMap.values()).find((item) => item.subjectId === res.subjectId);
    if (entry) {
      entry.resourcesCount += 1;
    }
  }

  const subjectAnalytics = Array.from(subjectMap.values())
    .map((item) => ({
      ...item,
      completionPct:
        item.tasksTotal === 0 ? 0 : Math.round((item.tasksCompleted / item.tasksTotal) * 100),
    }))
    .sort((a, b) => {
      if (a.isChosen !== b.isChosen) return a.isChosen ? -1 : 1;
      if (b.tasksTotal !== a.tasksTotal) return b.tasksTotal - a.tasksTotal;
      if (b.scheduledHours !== a.scheduledHours) return b.scheduledHours - a.scheduledHours;
      return b.resourcesCount - a.resourcesCount;
    })
    .slice(0, 6);

  // 3. Weekly Rhythm (Mon-Sun planned study hours + this week's created/completed tasks)
  const weekDateMap = getCurrentWeekDateMap(now);
  const todayJsDay = now.getDay();
  const slotList = Object.values(timetable);

  const weeklyRhythm: WeeklyRhythmDay[] = WEEKDAYS.map((wd) => {
    const targetDateKey = weekDateMap.get(wd.code);
    const plannedHours = slotList.filter(
      (s) => s.day === wd.code && s.subject.trim().length > 0 && !isRoutineOrBreakSlot(s)
    ).length;

    let tasksCreated = 0;
    let tasksCompleted = 0;
    for (const task of tasks) {
      const parsed = new Date(task.createdAt);
      if (Number.isNaN(parsed.getTime())) continue;
      if (getLocalDateKey(parsed) === targetDateKey) {
        tasksCreated += 1;
        if (task.completed) tasksCompleted += 1;
      }
    }

    return {
      dayCode: wd.code,
      label: wd.label,
      isToday: wd.jsDay === todayJsDay,
      plannedHours,
      tasksCreated,
      tasksCompleted,
    };
  });

  const totalWeeklyPlannedHours = weeklyRhythm.reduce((sum, d) => sum + d.plannedHours, 0);

  // 4. Focus milestone & Peer rank ladder
  const focusMilestone = computeFocusMilestone(profile.totalStudyMinutes);
  const fullBoard = buildStudyLeaderboard(profile, peers, Math.max(peers.length + 1, 50));
  const userIdx = fullBoard.findIndex((e) => e.isCurrentUser);
  const userRank = userIdx >= 0 ? fullBoard[userIdx].rank : 1;
  const peerAhead = userIdx > 0 ? fullBoard[userIdx - 1] : null;
  const minutesBehindNext = peerAhead
    ? Math.max(1, peerAhead.totalStudyMinutes - profile.totalStudyMinutes)
    : 0;

  let windowEntries = fullBoard.slice(0, 5);
  if (userIdx >= 5) {
    const start = Math.max(0, userIdx - 2);
    windowEntries = fullBoard.slice(start, start + 5);
  }

  const rankComparison: RankComparisonInfo = {
    userRank,
    totalRanked: fullBoard.length,
    nextPeerName: peerAhead ? peerAhead.displayName.split(' ')[0] : null,
    minutesBehindNext,
    topPeers: windowEntries.map((entry) => ({
      uid: entry.uid,
      name: entry.isCurrentUser ? 'You' : entry.displayName.split(' ')[0],
      minutes: entry.totalStudyMinutes,
      isCurrentUser: entry.isCurrentUser,
      rank: entry.rank,
    })),
  };

  // 5. Library, community, and bookmarks footprint
  const userNotesCount = resources.filter((r) => r.ownerId === profile.uid).length;
  const userPosts = posts.filter((p) => p.userId === profile.uid);
  const userPostsCount = userPosts.length;
  const userPostLikes = userPosts.reduce((sum, p) => sum + p.likes.length, 0);

  // 6. Smart Next Study Move (personalized motivation derived strictly from user's live data)
  const urgentTask = tasks.find((t) => !t.completed && t.priority === 'high');
  const nextPendingTask = urgentTask ?? tasks.find((t) => !t.completed);
  const untouchedChosenSubject = subjectAnalytics.find(
    (s) => s.isChosen && s.tasksTotal === 0 && s.scheduledHours === 0
  );
  const todayDayObj = weeklyRhythm.find((d) => d.isToday);

  let nextStudyMove: NextStudyMove;
  if (urgentTask) {
    nextStudyMove = {
      headline: `Finish urgent ${urgentTask.subject} task`,
      reason: `"${urgentTask.text}" — clearing high-priority items first accelerates your completion score.`,
      ctaLabel: 'Start 25m Focus',
      target: 'timer',
    };
  } else if (profile.totalStudyMinutes === 0) {
    nextStudyMove = {
      headline: 'Log your first 25m Pomodoro session',
      reason:
        peerAhead && minutesBehindNext <= 60
          ? `Only ${minutesBehindNext}m behind ${peerAhead.displayName.split(' ')[0]} on the Scholar Rank chart.`
          : 'Complete one focused session to start climbing your Focus Milestone and Scholar Rank.',
      ctaLabel: 'Launch Focus Timer',
      target: 'timer',
    };
  } else if (untouchedChosenSubject) {
    nextStudyMove = {
      headline: `Give ${untouchedChosenSubject.subjectName} some study time`,
      reason: `${untouchedChosenSubject.resourcesCount} study material${untouchedChosenSubject.resourcesCount === 1 ? '' : 's'} ready in your library, with 0 tasks logged yet.`,
      ctaLabel: `Open ${untouchedChosenSubject.subjectName}`,
      target: 'studies',
      studyLevel: untouchedChosenSubject.studyLevel,
      subjectId: untouchedChosenSubject.subjectId,
    };
  } else if (nextPendingTask) {
    nextStudyMove = {
      headline: `Keep momentum on ${nextPendingTask.subject}`,
      reason: `${taskSummary.pending} pending task${taskSummary.pending === 1 ? '' : 's'} left — knock out "${nextPendingTask.text}" next.`,
      ctaLabel: 'Start Focus Session',
      target: 'timer',
    };
  } else if (todayDayObj && todayDayObj.plannedHours > 0) {
    nextStudyMove = {
      headline: `You have ${todayDayObj.plannedHours}h scheduled today`,
      reason:
        peerAhead
          ? `Just ${minutesBehindNext}m more focus puts you ahead of ${peerAhead.displayName.split(' ')[0]}.`
          : `You are #1 in your study circle with ${profile.streakDays} day streak.`,
      ctaLabel: 'Start Focus Timer',
      target: 'timer',
    };
  } else {
    nextStudyMove = {
      headline: 'Plan your next revision sprint',
      reason:
        peerAhead
          ? `You're ${minutesBehindNext}m behind ${peerAhead.displayName.split(' ')[0]} — add a task or start a focus block.`
          : `All tasks complete! Keep your ${profile.streakDays}-day streak alive with a quick revision session.`,
      ctaLabel: 'Start Focus Timer',
      target: 'timer',
    };
  }

  return {
    taskSummary,
    priorityBreakdown,
    subjectAnalytics,
    weeklyRhythm,
    focusMilestone,
    rankComparison,
    userNotesCount,
    userPostsCount,
    userPostLikes,
    bookmarksCount: bookmarks.length,
    groupsCount: groups.length,
    totalWeeklyPlannedHours,
    nextStudyMove,
  };
}
