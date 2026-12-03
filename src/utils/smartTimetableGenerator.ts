import { AL_SUBJECTS, AL_STREAM_OPTIONS, DEFAULT_OL_SUBJECT_IDS, OL_SUBJECTS } from '../data/seedData.ts';
import type { StudyLevel, StudyTask, TimetableSlot } from '../types/edux.ts';

export type PreferredStudyTime = 'early_bird' | 'afternoon' | 'night_owl' | 'balanced';
export type StudyPacing = 'gentle' | 'balanced' | 'sprint';
export type SubjectPriorityLevel = 'weak' | 'normal' | 'strong';

export interface ExtraClassInput {
  id: string;
  subject: string;
  day: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
  startHour: number;
  durationHours: number;
}

export interface SubjectPreferenceInput {
  subject: string;
  priority: SubjectPriorityLevel;
}

export interface SmartTimetableConfig {
  wakeHour: number;
  sleepHour: number;
  breakfastHour: number;
  lunchHour: number;
  dinnerHour: number;
  hasSchool: boolean;
  schoolStartHour: number;
  schoolEndHour: number;
  classes: ExtraClassInput[];
  preferredTime: PreferredStudyTime;
  pacing: StudyPacing;
  weekdayStudyHours: number;
  weekendStudyHours: number;
  examName: string;
  daysUntilExam: number;
  subjectPreferences: SubjectPreferenceInput[];
  prioritizePendingTasks: boolean;
}

export interface SmartTimetableSummary {
  totalStudyHours: number;
  totalRechargeBreaks: number;
  totalRoutineHours: number;
  totalScheduledSlots: number;
  dailyAverageStudyHours: number;
  subjectHours: Record<string, number>;
  examPhaseLabel: string;
  examStrategy: string;
  coachNote: string;
}

export interface SmartTimetableResult {
  slots: Record<string, TimetableSlot>;
  summary: SmartTimetableSummary;
}

export const TIMETABLE_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export type TimetableDay = (typeof TIMETABLE_DAYS)[number];

export const MIN_TIMETABLE_HOUR = 5;
export const MAX_TIMETABLE_HOUR = 22;
export const MAX_FIRESTORE_TIMETABLE_SLOTS = 96; // Rules permit <= 105

export const ROUTINE_ROOM_TAGS = [
  'Meal Break',
  'School Routine',
  'Recharge Break',
  'Rest & Sleep',
] as const;

const WEEKDAYS_SET = new Set<TimetableDay>(['MON', 'TUE', 'WED', 'THU', 'FRI']);

export function resolveUserSubjectNames(
  studyLevel?: StudyLevel,
  selectedSubjectIds?: string[]
): string[] {
  const level: StudyLevel = studyLevel === 'ol' ? 'ol' : 'al';
  const catalog = level === 'ol' ? OL_SUBJECTS : AL_SUBJECTS;
  const fallbackIds =
    level === 'ol' ? DEFAULT_OL_SUBJECT_IDS : AL_STREAM_OPTIONS[0].defaultSubjectIds;
  const ids =
    selectedSubjectIds && selectedSubjectIds.length > 0 ? selectedSubjectIds : fallbackIds;

  const resolved: string[] = [];
  for (const id of ids) {
    const match = catalog.find((s) => s.id === id) ?? [...AL_SUBJECTS, ...OL_SUBJECTS].find((s) => s.id === id);
    if (match && !resolved.includes(match.name)) {
      resolved.push(match.name);
    }
  }
  if (resolved.length === 0) {
    return level === 'ol'
      ? ['Mathematics', 'Science', 'English Language', 'ICT']
      : ['Combined Maths', 'Physics', 'Chemistry'];
  }
  return resolved.slice(0, 8);
}

export function createDefaultSmartTimetableConfig(
  studyLevel?: StudyLevel,
  selectedSubjectIds?: string[]
): SmartTimetableConfig {
  const subjects = resolveUserSubjectNames(studyLevel, selectedSubjectIds);
  const examName = studyLevel === 'ol' ? 'G.C.E. O/L Term Exam' : 'G.C.E. A/L Term Exam';
  return {
    wakeHour: 6,
    sleepHour: 22,
    breakfastHour: 7,
    lunchHour: 14,
    dinnerHour: 20,
    hasSchool: true,
    schoolStartHour: 8,
    schoolEndHour: 13,
    classes: [],
    preferredTime: 'balanced',
    pacing: 'balanced',
    weekdayStudyHours: 3,
    weekendStudyHours: 5,
    examName,
    daysUntilExam: 30,
    subjectPreferences: subjects.map((subject, idx) => ({
      subject,
      priority: idx === 0 ? 'weak' : 'normal',
    })),
    prioritizePendingTasks: true,
  };
}

function clampHour(hour: number, min = MIN_TIMETABLE_HOUR, max = MAX_TIMETABLE_HOUR): number {
  if (!Number.isFinite(hour)) return min;
  return Math.max(min, Math.min(max, Math.round(hour)));
}

function formatHour(hour: number): string {
  return `${clampHour(hour, 0, 23).toString().padStart(2, '0')}:00`;
}

function pickSubjectColor(subject: string, priority: SubjectPriorityLevel): TimetableSlot['color'] {
  if (priority === 'weak') return 'rose';
  const palette: TimetableSlot['color'][] = ['indigo', 'sky', 'emerald', 'amber'];
  let hash = 0;
  for (let i = 0; i < subject.length; i += 1) {
    hash = (hash * 31 + subject.charCodeAt(i)) % 997;
  }
  return palette[Math.abs(hash) % palette.length];
}

function getPreferredTimeBoost(hour: number, pref: PreferredStudyTime, isWeekend: boolean): number {
  switch (pref) {
    case 'early_bird':
      if (hour >= 5 && hour <= 7) return 46;
      if (hour >= 8 && hour <= 11 && isWeekend) return 32;
      if (hour >= 16 && hour <= 19) return 18;
      if (hour >= 21) return -36;
      return 6;
    case 'afternoon':
      if (hour >= 15 && hour <= 18) return 40;
      if (hour >= 9 && hour <= 12 && isWeekend) return 30;
      if (hour <= 6) return -28;
      if (hour >= 21) return -14;
      return 10;
    case 'night_owl':
      if (hour >= 19 && hour <= 22) return 46;
      if (hour >= 16 && hour <= 18) return 22;
      if (hour <= 6) return -42;
      if (hour === 7) return -18;
      return 8;
    case 'balanced':
    default:
      if (hour >= 6 && hour <= 7) return 24;
      if (hour >= 9 && hour <= 11 && isWeekend) return 36;
      if (hour >= 16 && hour <= 19) return 32;
      if (hour === 20 || hour === 21) return 14;
      if (hour <= 5) return -12;
      return 8;
  }
}

function getExamPhase(daysUntilExam: number): {
  mode: 'sprint' | 'prep' | 'foundation';
  label: string;
  strategy: string;
} {
  const days = Math.max(1, Math.round(daysUntilExam));
  if (days <= 14) {
    return {
      mode: 'sprint',
      label: `Final Sprint (${days}d left)`,
      strategy: 'Prioritizes timed past papers, rapid formula recall, and weak-subject rescue without late-night burnout.',
    };
  }
  if (days <= 45) {
    return {
      mode: 'prep',
      label: `Exam Prep (${days}d left)`,
      strategy: 'Balances concept reinforcement with structured past-paper drills and active spaced repetition.',
    };
  }
  return {
    mode: 'foundation',
    label: `Deep Mastery (${days}d left)`,
    strategy: 'Builds steady syllabus mastery across weekdays with longer problem-solving & review blocks on weekends.',
  };
}

function buildStudyModeLabel(
  priority: SubjectPriorityLevel,
  examMode: 'sprint' | 'prep' | 'foundation',
  isWeekend: boolean,
  pendingTaskCount: number,
  day: TimetableDay,
  hour: number
): string {
  if (day === 'SUN' && hour >= 16 && examMode !== 'foundation') {
    return 'Weekly Mock & Review';
  }
  if (pendingTaskCount > 0 && (hour % 2 === 0 || priority === 'weak')) {
    return examMode === 'sprint' ? 'Target Task & Past Paper' : 'Task & Topic Practice';
  }
  if (examMode === 'sprint') {
    if (priority === 'weak') return 'Weak Topic Paper Drill';
    return isWeekend ? 'Full Timed Paper' : 'Past Paper Recall';
  }
  if (examMode === 'prep') {
    if (priority === 'weak') return 'Guided Concept Boost';
    return isWeekend ? 'Structured Q Practice' : 'Active Recall Notes';
  }
  if (priority === 'weak') return 'Concept Foundation';
  return isWeekend ? 'Deep Problem Solving' : 'Concept & Summary';
}

export function generateSmartTimetable(
  rawConfig: SmartTimetableConfig,
  tasks: StudyTask[] = []
): SmartTimetableResult {
  const wakeHour = clampHour(rawConfig.wakeHour, MIN_TIMETABLE_HOUR, 10);
  const sleepHour = clampHour(
    rawConfig.sleepHour,
    Math.max(wakeHour + 8, 19),
    MAX_TIMETABLE_HOUR + 1
  );
  const lastActiveHour = Math.min(MAX_TIMETABLE_HOUR, sleepHour - 1);

  const hasSchool = Boolean(rawConfig.hasSchool);
  const schoolStartHour = clampHour(rawConfig.schoolStartHour, 6, 11);
  const schoolEndHour = clampHour(rawConfig.schoolEndHour, schoolStartHour + 2, 16);

  const breakfastHour = clampHour(rawConfig.breakfastHour, wakeHour, 11);
  const lunchHour = clampHour(rawConfig.lunchHour, 11, 16);
  const dinnerHour = clampHour(rawConfig.dinnerHour, 17, lastActiveHour);

  const maxConsecutiveStudy =
    rawConfig.pacing === 'gentle'
      ? 1
      : rawConfig.pacing === 'sprint'
      ? (rawConfig.daysUntilExam <= 21 ? 3 : 2)
      : 2;

  const weekdayGoal = Math.max(1, Math.min(7, Math.round(rawConfig.weekdayStudyHours)));
  const weekendGoal = Math.max(1, Math.min(9, Math.round(rawConfig.weekendStudyHours)));
  const examPhase = getExamPhase(rawConfig.daysUntilExam);

  // Normalize subjects & weights
  const subjectPrefs: SubjectPreferenceInput[] =
    rawConfig.subjectPreferences.length > 0
      ? rawConfig.subjectPreferences
          .filter((s) => s.subject.trim().length > 0)
          .map((s) => ({ subject: s.subject.trim().slice(0, 56), priority: s.priority }))
      : [
          { subject: 'Mathematics', priority: 'weak' },
          { subject: 'Science', priority: 'normal' },
          { subject: 'English Language', priority: 'normal' },
        ];

  const pendingBySubject = new Map<string, { total: number; high: number }>();
  if (rawConfig.prioritizePendingTasks) {
    for (const t of tasks) {
      if (t.completed) continue;
      const key = t.subject.trim().toLowerCase();
      if (!key) continue;
      const prev = pendingBySubject.get(key) ?? { total: 0, high: 0 };
      pendingBySubject.set(key, {
        total: prev.total + 1,
        high: prev.high + (t.priority === 'high' ? 1 : 0),
      });
    }
  }

  const subjectProfiles = subjectPrefs.map((pref) => {
    const key = pref.subject.toLowerCase();
    const taskStats = pendingBySubject.get(key) ?? { total: 0, high: 0 };
    const baseWeight =
      pref.priority === 'weak' ? 3.2 : pref.priority === 'normal' ? 1.85 : 1.05;
    const examBoost =
      examPhase.mode === 'sprint' && pref.priority === 'weak' ? 1.35 : 1.0;
    const taskBoost = Math.min(1.5, taskStats.high * 0.55 + taskStats.total * 0.2);
    return {
      subject: pref.subject,
      priority: pref.priority,
      pendingCount: taskStats.total,
      weight: (baseWeight + taskBoost) * examBoost,
      assignedHours: 0,
    };
  });

  const slots: Record<string, TimetableSlot> = {};
  const lockedKind = new Map<string, 'class' | 'meal' | 'school' | 'break'>();

  const putSlot = (
    day: TimetableDay,
    hour: number,
    subject: string,
    room: string,
    color: TimetableSlot['color'],
    kind?: 'class' | 'meal' | 'school' | 'break'
  ) => {
    if (hour < MIN_TIMETABLE_HOUR || hour > MAX_TIMETABLE_HOUR) return;
    const id = `${day}-${hour}`;
    slots[id] = {
      id,
      day,
      hour,
      subject,
      room,
      timeLabel: formatHour(hour),
      color,
    };
    if (kind) lockedKind.set(id, kind);
  };

  // 1. Place fixed Tuition / Extra Classes first (highest priority commitment)
  for (const cls of rawConfig.classes) {
    const cleanTitle = cls.subject.trim().slice(0, 56);
    if (!cleanTitle) continue;
    const start = clampHour(cls.startHour, MIN_TIMETABLE_HOUR, MAX_TIMETABLE_HOUR);
    const dur = Math.max(1, Math.min(4, Math.round(cls.durationHours || 1)));
    for (let offset = 0; offset < dur; offset += 1) {
      const h = start + offset;
      if (h > MAX_TIMETABLE_HOUR) break;
      putSlot(cls.day, h, cleanTitle, 'Tuition Class', 'indigo', 'class');
    }
  }

  // 2. Place Daily School & Meal Anchors
  for (const day of TIMETABLE_DAYS) {
    const isWeekday = WEEKDAYS_SET.has(day);
    if (hasSchool && isWeekday) {
      for (let h = schoolStartHour; h < schoolEndHour; h += 1) {
        const id = `${day}-${h}`;
        if (!lockedKind.has(id)) {
          putSlot(day, h, 'School Classes', 'School Routine', 'sky', 'school');
        }
      }
    }

    // Meals: place if no tuition class occupies that exact hour; shift breakfast before school if overlapping
    let effectiveBreakfast = breakfastHour;
    if (hasSchool && isWeekday && effectiveBreakfast >= schoolStartHour && effectiveBreakfast < schoolEndHour) {
      effectiveBreakfast = Math.max(MIN_TIMETABLE_HOUR, schoolStartHour - 1);
    }
    if (!lockedKind.has(`${day}-${effectiveBreakfast}`)) {
      putSlot(day, effectiveBreakfast, 'Breakfast & Prep', 'Meal Break', 'amber', 'meal');
    }

    let effectiveLunch = lunchHour;
    if (hasSchool && isWeekday && effectiveLunch >= schoolStartHour && effectiveLunch < schoolEndHour) {
      effectiveLunch = Math.min(MAX_TIMETABLE_HOUR, schoolEndHour);
    }
    if (!lockedKind.has(`${day}-${effectiveLunch}`)) {
      putSlot(day, effectiveLunch, 'Lunch & Unwind', 'Meal Break', 'amber', 'meal');
    }

    if (!lockedKind.has(`${day}-${dinnerHour}`)) {
      putSlot(day, dinnerHour, 'Dinner & Family', 'Meal Break', 'amber', 'meal');
    }
  }

  // Reserve space for study + recharge breaks while keeping total Firestore map <= 96
  const fixedSlotCount = Object.keys(slots).length;
  let remainingBudget = Math.max(7, MAX_FIRESTORE_TIMETABLE_SLOTS - fixedSlotCount);

  const studySlotsByDay = new Map<TimetableDay, Map<number, string>>();
  for (const day of TIMETABLE_DAYS) {
    studySlotsByDay.set(day, new Map<number, string>());
  }

  const subjectDayCount = new Map<string, number>();

  const countConsecutiveStudyIfPlaced = (dayMap: Map<number, string>, hour: number): number => {
    let run = 1;
    let h = hour - 1;
    while (h >= wakeHour) {
      const k = lockedKind.get(`${TIMETABLE_DAYS.find((d) => studySlotsByDay.get(d) === dayMap)}-${h}`);
      if (dayMap.has(h) || k === 'class') {
        run += 1;
        h -= 1;
      } else {
        break;
      }
    }
    h = hour + 1;
    while (h <= lastActiveHour) {
      const k = lockedKind.get(`${TIMETABLE_DAYS.find((d) => studySlotsByDay.get(d) === dayMap)}-${h}`);
      if (dayMap.has(h) || k === 'class') {
        run += 1;
        h += 1;
      } else {
        break;
      }
    }
    return run;
  };

  // 3. Round-robin daily study allocation so every day feels motivating & balanced
  const dailyTargets = new Map<TimetableDay, number>(
    TIMETABLE_DAYS.map((day) => [day, WEEKDAYS_SET.has(day) ? weekdayGoal : weekendGoal])
  );

  let assignedAnyInRound = true;
  while (assignedAnyInRound && remainingBudget > 0) {
    assignedAnyInRound = false;

    for (const day of TIMETABLE_DAYS) {
      if (remainingBudget <= 0) break;
      const dayMap = studySlotsByDay.get(day)!;
      const target = dailyTargets.get(day)!;
      if (dayMap.size >= target) continue;

      const isWeekend = !WEEKDAYS_SET.has(day);

      // Score candidate open hours
      const candidates: Array<{ hour: number; score: number }> = [];
      for (let h = wakeHour; h <= lastActiveHour; h += 1) {
        const id = `${day}-${h}`;
        if (slots[id]) continue;

        // Enforce anti-burnout consecutive limit
        const projectedRun = countConsecutiveStudyIfPlaced(dayMap, h);
        if (projectedRun > maxConsecutiveStudy) continue;

        let score = getPreferredTimeBoost(h, rawConfig.preferredTime, isWeekend);

        // Give breathing room right after school finishes
        if (!isWeekend && hasSchool && h === schoolEndHour) {
          score -= 18;
        }
        // Gentle boost to Sunday afternoon/evening mock slot
        if (day === 'SUN' && h >= 16 && h <= 19) {
          score += 12;
        }
        // Slight spacing preference in gentle mode so sessions stay nicely separated
        if (rawConfig.pacing === 'gentle' && (dayMap.has(h - 1) || dayMap.has(h + 1))) {
          score -= 40;
        }

        candidates.push({ hour: h, score });
      }

      if (candidates.length === 0) continue;
      candidates.sort((a, b) => b.score - a.score || a.hour - b.hour);
      const bestHour = candidates[0].hour;

      // Pick best subject by deficit ratio + interleaving + daily balance
      const prevHourSubject = dayMap.get(bestHour - 1);
      const nextHourSubject = dayMap.get(bestHour + 1);

      const totalAssigned = subjectProfiles.reduce((acc, s) => acc + s.assignedHours, 0) + 1;
      const totalWeight = subjectProfiles.reduce((acc, s) => acc + s.weight, 0);

      let chosen = subjectProfiles[0];
      let bestSubjectScore = -Infinity;

      for (const sp of subjectProfiles) {
        const targetShare = sp.weight / totalWeight;
        const actualShare = sp.assignedHours / totalAssigned;
        let subScore = (targetShare - actualShare) * 100 + sp.weight * 4;

        const countToday = subjectDayCount.get(`${day}:${sp.subject}`) ?? 0;
        if (countToday >= 2 && subjectProfiles.length > 1) subScore -= 45;
        else if (countToday === 1 && subjectProfiles.length > 2) subScore -= 14;

        // Avoid repeating the same subject back-to-back
        if (
          (sp.subject === prevHourSubject || sp.subject === nextHourSubject) &&
          subjectProfiles.length > 1
        ) {
          subScore -= 60;
        }

        if (subScore > bestSubjectScore) {
          bestSubjectScore = subScore;
          chosen = sp;
        }
      }

      const modeLabel = buildStudyModeLabel(
        chosen.priority,
        examPhase.mode,
        isWeekend,
        chosen.pendingCount,
        day,
        bestHour
      );

      putSlot(
        day,
        bestHour,
        chosen.subject,
        modeLabel,
        pickSubjectColor(chosen.subject, chosen.priority)
      );
      dayMap.set(bestHour, chosen.subject);
      chosen.assignedHours += 1;
      subjectDayCount.set(
        `${day}:${chosen.subject}`,
        (subjectDayCount.get(`${day}:${chosen.subject}`) ?? 0) + 1
      );
      remainingBudget -= 1;
      assignedAnyInRound = true;
    }
  }

  // 4. Insert motivating Recharge & Hobby Breaks right after study runs (if budget allows)
  let totalRechargeBreaks = 0;
  for (const day of TIMETABLE_DAYS) {
    if (remainingBudget <= 0) break;
    const dayMap = studySlotsByDay.get(day)!;
    const sortedHours = Array.from(dayMap.keys()).sort((a, b) => a - b);

    for (let i = 0; i < sortedHours.length; i += 1) {
      if (remainingBudget <= 0) break;
      const h = sortedHours[i];
      const nextHour = h + 1;
      // Only add break right after the end of a consecutive run when the next hour is free & awake
      const isRunEnd = !dayMap.has(nextHour);
      const runLength =
        (dayMap.has(h - 1) ? (dayMap.has(h - 2) ? 3 : 2) : 1);
      const shouldAddBreak =
        isRunEnd &&
        nextHour <= lastActiveHour &&
        !slots[`${day}-${nextHour}`] &&
        (runLength >= maxConsecutiveStudy || (rawConfig.pacing === 'gentle' && i === 0));

      if (shouldAddBreak) {
        putSlot(
          day,
          nextHour,
          'Recharge & Hobby Break',
          'Recharge Break',
          'emerald',
          'break'
        );
        remainingBudget -= 1;
        totalRechargeBreaks += 1;
      }
    }
  }

  // Summarize results
  const subjectHours: Record<string, number> = {};
  let totalStudyHours = 0;
  let totalRoutineHours = 0;

  for (const slot of Object.values(slots)) {
    const kind = lockedKind.get(slot.id);
    if (kind === 'meal' || kind === 'school' || kind === 'break') {
      totalRoutineHours += 1;
    } else {
      totalStudyHours += 1;
      subjectHours[slot.subject] = (subjectHours[slot.subject] ?? 0) + 1;
    }
  }

  const weakSubjects = subjectProfiles
    .filter((s) => s.priority === 'weak')
    .map((s) => s.subject);

  const coachNote =
    weakSubjects.length > 0
      ? `Protected your meals & ${maxConsecutiveStudy}h anti-burnout cap while boosting ${weakSubjects.slice(0, 2).join(' & ')} ahead of ${rawConfig.examName.trim() || 'your exam'}.`
      : `Balanced ${totalStudyHours}h of focused study & classes with ${totalRechargeBreaks} recharge breaks so you stay consistent without burnout.`;

  return {
    slots,
    summary: {
      totalStudyHours,
      totalRechargeBreaks,
      totalRoutineHours,
      totalScheduledSlots: Object.keys(slots).length,
      dailyAverageStudyHours: Math.round((totalStudyHours / 7) * 10) / 10,
      subjectHours,
      examPhaseLabel: examPhase.label,
      examStrategy: examPhase.strategy,
      coachNote,
    },
  };
}
