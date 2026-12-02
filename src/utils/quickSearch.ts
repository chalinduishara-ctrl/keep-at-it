import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import type { NavTab, StudyLevel, StudyResource, StudyTask } from '../types/edux';

export interface QuickSearchResult {
  id: string;
  kind: 'tool' | 'subject' | 'resource' | 'task';
  title: string;
  subtitle: string;
  targetTab: NavTab;
  studyLevel?: StudyLevel;
  studySubjectId?: string;
}

const TOOL_DIRECTORY: Array<{ id: NavTab; title: string; subtitle: string; keywords: string }> = [
  { id: 'studies', title: 'O/L & A/L Studies Library', subtitle: 'Notes, past papers & saved links', keywords: 'notes papers ol al library study subjects links bookmarks' },
  { id: 'tasks', title: 'Study Tasks Planner', subtitle: 'To-do goals & revision checklist', keywords: 'todo tasks goals checklist priority' },
  { id: 'timetable', title: 'Weekly Timetable', subtitle: 'Daily & weekly study schedule', keywords: 'schedule calendar timetable routine slots' },
  { id: 'timer', title: 'Focus Study Timer', subtitle: 'Pomodoro & deep work timer', keywords: 'pomodoro timer clock focus stopwatch' },
  { id: 'calculator', title: 'Scientific Calculator', subtitle: 'Equations, trig, logs & history', keywords: 'calc math scientific sin cos log sqrt' },
  { id: 'community', title: 'Scholar Community', subtitle: 'Posts, 24h stories & study peers', keywords: 'social feed posts stories peers follow' },
  { id: 'messages', title: 'Messages & Study Groups', subtitle: 'Peer chats, group rooms & calls', keywords: 'chat group dm message call video' },
  { id: 'profile', title: 'Scholar Profile & Ranks', subtitle: 'Leaderboard, milestones & desk photos', keywords: 'rank leaderboard profile badges milestone' },
  { id: 'settings', title: 'Workspace Settings', subtitle: 'Theme tint, density & audio chime', keywords: 'settings preferences theme sound tint' },
  { id: 'download', title: 'Download App', subtitle: 'Android APK installer & latest build', keywords: 'download app android apk mobile install phone' },
];

export function searchWorkspaceItems(
  query: string,
  resources: StudyResource[],
  tasks: StudyTask[],
  limit = 8
): QuickSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: QuickSearchResult[] = [];

  for (const tool of TOOL_DIRECTORY) {
    if (
      tool.title.toLowerCase().includes(q) ||
      tool.subtitle.toLowerCase().includes(q) ||
      tool.keywords.includes(q)
    ) {
      results.push({
        id: `tool-${tool.id}`,
        kind: 'tool',
        title: tool.title,
        subtitle: tool.subtitle,
        targetTab: tool.id,
      });
    }
  }

  for (const sub of AL_SUBJECTS) {
    if (sub.name.toLowerCase().includes(q) || sub.code.toLowerCase().includes(q)) {
      results.push({
        id: `al-sub-${sub.id}`,
        kind: 'subject',
        title: `A/L ${sub.name}`,
        subtitle: `Subject code ${sub.code} · Notes & Past Papers`,
        targetTab: 'studies',
        studyLevel: 'al',
        studySubjectId: sub.id,
      });
    }
  }

  for (const sub of OL_SUBJECTS) {
    if (sub.name.toLowerCase().includes(q) || sub.code.toLowerCase().includes(q)) {
      results.push({
        id: `ol-sub-${sub.id}`,
        kind: 'subject',
        title: `O/L ${sub.name}`,
        subtitle: `Subject code ${sub.code} · Notes & Past Papers`,
        targetTab: 'studies',
        studyLevel: 'ol',
        studySubjectId: sub.id,
      });
    }
  }

  for (const res of resources) {
    if (
      res.title.toLowerCase().includes(q) ||
      res.subjectName.toLowerCase().includes(q) ||
      res.summary.toLowerCase().includes(q)
    ) {
      results.push({
        id: `res-${res.id}`,
        kind: 'resource',
        title: res.title,
        subtitle: `${res.level.toUpperCase()} ${res.subjectName} · ${res.fileType}`,
        targetTab: 'studies',
        studyLevel: res.level,
        studySubjectId: res.subjectId,
      });
    }
  }

  for (const task of tasks) {
    if (task.text.toLowerCase().includes(q) || task.subject.toLowerCase().includes(q)) {
      results.push({
        id: `task-${task.id}`,
        kind: 'task',
        title: task.text,
        subtitle: `${task.subject} · ${task.completed ? 'Completed' : 'Pending task'}`,
        targetTab: 'tasks',
      });
    }
  }

  return results.slice(0, limit);
}
