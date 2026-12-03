import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import type {
  NavTab,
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
import { searchWorkspaceItems, type QuickSearchResult } from '../utils/quickSearch';
import { buildStudyProgressSnapshot } from '../utils/studyProgressAnalytics';
import { StudyProgressHub } from './StudyProgressHub';

interface WorkspaceHomeProps {
  profile: UserProfile;
  tasks: StudyTask[];
  resources: StudyResource[];
  timetable: Record<string, TimetableSlot>;
  bookmarks: StudyBookmark[];
  peers: PeerScholar[];
  posts: SocialPost[];
  groups: StudyGroup[];
  onNavigate: (tab: NavTab) => void;
  onQuickOpenStudies: (level: StudyLevel, subjectId?: string | null) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (task: StudyTask) => void;
}

const RESULT_KIND_LABEL: Record<QuickSearchResult['kind'], string> = {
  tool: 'Tool',
  subject: 'Subject',
  resource: 'Study Material',
  task: 'Study Task',
};

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const PRIORITY_TEXT: Record<TaskPriority, string> = {
  high: 'text-rose-700 dark:text-rose-300',
  medium: 'text-sky-700 dark:text-sky-300',
  low: 'text-slate-500 dark:text-slate-400',
};

function formatStudyHours(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export const WorkspaceHome: React.FC<WorkspaceHomeProps> = ({
  profile,
  tasks,
  resources,
  timetable,
  bookmarks,
  peers,
  posts,
  groups,
  onNavigate,
  onQuickOpenStudies,
  onToggleTask,
  onAddTask,
}) => {
  const now = new Date();
  const [quickQuery, setQuickQuery] = useState('');
  const [quickTaskText, setQuickTaskText] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');

  const progressSnapshot = useMemo(
    () =>
      buildStudyProgressSnapshot({
        profile,
        tasks,
        resources,
        timetable,
        bookmarks,
        peers,
        posts,
        groups,
        now,
      }),
    [profile, tasks, resources, timetable, bookmarks, peers, posts, groups]
  );

  const { taskSummary } = progressSnapshot;

  const defaultSubjectName = useMemo(() => {
    const firstSelectedId = profile.selectedSubjects?.[0];
    if (firstSelectedId) {
      const match = [...AL_SUBJECTS, ...OL_SUBJECTS].find((s) => s.id === firstSelectedId);
      if (match) return match.name;
    }
    return 'General';
  }, [profile.selectedSubjects]);

  const pendingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed)
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [tasks]);

  const highPriorityPendingCount = useMemo(
    () => pendingTasks.filter((t) => t.priority === 'high').length,
    [pendingTasks]
  );

  const quickResults = useMemo(
    () => searchWorkspaceItems(quickQuery, resources, tasks, 8),
    [quickQuery, resources, tasks]
  );

  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const handleSelectSearchResult = (item: QuickSearchResult) => {
    setQuickQuery('');
    if (item.targetTab === 'studies' && item.studyLevel) {
      onQuickOpenStudies(item.studyLevel, item.studySubjectId ?? null);
    } else {
      onNavigate(item.targetTab);
    }
  };

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskText.trim()) return;
    onAddTask({
      id: `task-${Date.now()}`,
      text: quickTaskText.trim(),
      subject: defaultSubjectName,
      priority: quickPriority,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setQuickTaskText('');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Welcome Header + Unified Quick Finder */}
      <section className="glass-blue-hero rounded-2xl sm:rounded-3xl p-4 sm:p-5 relative z-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 truncate">
              {dateLabel} · {profile.stream}
              {profile.age ? ` · Age ${profile.age}` : ''}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5 [text-wrap:balance]">
              Welcome back, {profile.displayName.split(' ')[0]}
            </h1>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 sm:gap-5 text-xs text-slate-600 dark:text-slate-300 shrink-0">
            <div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Focus Time</p>
              <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {formatStudyHours(profile.totalStudyMinutes)}
              </p>
            </div>
            <div className="h-7 w-px bg-sky-200/80 dark:bg-white/10 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Tasks Done</p>
              <p className="text-sm sm:text-base font-bold text-sky-700 dark:text-sky-300 font-mono tabular-nums">
                {taskSummary.completionRate}%
              </p>
            </div>
            <div className="h-7 w-px bg-sky-200/80 dark:bg-white/10 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Streak</p>
              <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {profile.streakDays}d
              </p>
            </div>
          </div>
        </div>

        {/* Unified Workspace Quick Finder */}
        <div className="mt-3 sm:mt-3.5 relative">
          <div className="relative">
            <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuickQuery('');
              }}
              placeholder="Search notes, subjects, or tasks..."
              aria-label="Quick find tools, subjects, notes, or tasks"
              className="w-full min-h-[44px] bg-white/95 dark:bg-slate-950/60 border border-sky-200/90 dark:border-white/15 rounded-2xl py-2.5 pl-10 sm:pl-11 pr-10 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 dark:focus:border-sky-400"
            />
            {quickQuery && (
              <button
                type="button"
                onClick={() => setQuickQuery('')}
                aria-label="Clear quick search"
                className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {quickQuery.trim().length > 0 && (
            <div
              role="region"
              aria-label="Quick search results"
              className="mt-2 glass-surface-strong rounded-2xl p-2 divide-y divide-sky-100 dark:divide-white/10 shadow-lg"
            >
              {quickResults.length > 0 ? (
                quickResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => handleSelectSearchResult(res)}
                    className="w-full min-h-[48px] text-left px-3.5 py-2.5 rounded-xl hover:bg-sky-50/90 dark:hover:bg-sky-500/15 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{res.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {RESULT_KIND_LABEL[res.kind]} · {res.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  </button>
                ))
              ) : (
                <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No matching tools, subjects, or notes found for “{quickQuery.trim()}”.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Primary Arrival Hub: Your Study Progress with Interactive Real-Data Charts */}
      <StudyProgressHub
        profile={profile}
        snapshot={progressSnapshot}
        onNavigate={onNavigate}
        onQuickOpenStudies={onQuickOpenStudies}
      />

      {/* Study Task Reminders & Quick Add */}
      <section
        aria-labelledby="dashboard-tasks-heading"
        className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-sky-200/70 dark:border-white/10">
          <div>
            <h2
              id="dashboard-tasks-heading"
              className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              Study Task Reminders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {pendingTasks.length > 0 ? (
                <>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {pendingTasks.length} pending
                  </span>
                  {highPriorityPendingCount > 0 && (
                    <>
                      {' · '}
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {highPriorityPendingCount} urgent
                      </span>
                    </>
                  )}
                </>
              ) : (
                'All tasks completed — add your next goal below'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="min-h-[36px] text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline whitespace-nowrap cursor-pointer shrink-0"
          >
            Manage all
          </button>
        </div>

        {/* Inline Quick Add Task */}
        <form onSubmit={handleQuickAddTask} className="mt-3.5 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={quickTaskText}
            onChange={(e) => setQuickTaskText(e.target.value)}
            placeholder={`Add a ${defaultSubjectName} study task...`}
            aria-label="Quick add study task"
            className="flex-1 min-h-[44px] bg-white/95 dark:bg-slate-950/60 border border-sky-200/80 dark:border-white/15 rounded-xl px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
          <div className="flex gap-2">
            <select
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
              aria-label="Task priority"
              className="min-h-[44px] flex-1 sm:flex-initial bg-white/95 dark:bg-slate-950/60 border border-sky-200/80 dark:border-white/15 rounded-xl px-3 py-2 text-base sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              aria-label="Add quick task"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.98] transition-all"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </form>

        {/* Pending Task List */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {pendingTasks.length > 0 ? (
            pendingTasks.map((task) => (
              <label
                key={task.id}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 hover:bg-sky-100/75 dark:hover:bg-slate-800/80 border border-sky-200/80 dark:border-white/10 transition-colors cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => onToggleTask(task.id)}
                  className="mt-0.5 w-5 h-5 rounded border-sky-300 dark:border-slate-500 text-sky-600 focus:ring-sky-500 cursor-pointer shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {task.text}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{task.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold inline-flex items-center gap-1 ${PRIORITY_TEXT[task.priority]}`}>
                      {task.priority === 'high' && <AlertCircle className="w-3 h-3 shrink-0" />}
                      {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                    </span>
                  </p>
                </div>
              </label>
            ))
          ) : (
            <div className="md:col-span-2 py-8 text-center rounded-2xl bg-sky-50/70 dark:bg-slate-900/40 border border-sky-200/80 dark:border-white/10">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Nothing pending right now
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {taskSummary.completed > 0
                  ? `You completed all ${taskSummary.completed} study tasks.`
                  : 'Add what you plan to revise next so you see it right when you open Do at it.'}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
