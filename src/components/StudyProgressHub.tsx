import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { NavTab, StudyLevel, UserProfile } from '../types/edux';
import type { StudyProgressSnapshot } from '../utils/studyProgressAnalytics';

interface StudyProgressHubProps {
  profile: UserProfile;
  snapshot: StudyProgressSnapshot;
  onNavigate: (tab: NavTab) => void;
  onQuickOpenStudies: (level: StudyLevel, subjectId?: string | null) => void;
}

function formatStudyHours(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export const StudyProgressHub: React.FC<StudyProgressHubProps> = ({
  profile,
  snapshot,
  onNavigate,
  onQuickOpenStudies,
}) => {
  const {
    taskSummary,
    priorityBreakdown,
    subjectAnalytics,
    weeklyRhythm,
    focusMilestone,
    rankComparison,
    userNotesCount,
    userPostsCount,
    userPostLikes,
    bookmarksCount,
    groupsCount,
    totalWeeklyPlannedHours,
    nextStudyMove,
  } = snapshot;

  const todayIndex = useMemo(() => {
    const idx = weeklyRhythm.findIndex((d) => d.isToday);
    return idx >= 0 ? idx : 0;
  }, [weeklyRhythm]);

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(todayIndex);
  const activeDay = weeklyRhythm[selectedDayIndex] ?? weeklyRhythm[todayIndex];

  // SVG Donut math for Task Completion
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const completedArc = (taskSummary.completionRate / 100) * ringCircumference;

  // Weekly rhythm chart scaling
  const maxWeeklyMetric = useMemo(() => {
    let maxVal = 2;
    for (const day of weeklyRhythm) {
      maxVal = Math.max(maxVal, day.plannedHours, day.tasksCreated);
    }
    return maxVal;
  }, [weeklyRhythm]);

  // Peer leaderboard bar scaling
  const maxPeerMinutes = useMemo(() => {
    let maxVal = 30;
    for (const p of rankComparison.topPeers) {
      maxVal = Math.max(maxVal, p.minutes);
    }
    return maxVal;
  }, [rankComparison.topPeers]);

  const handleNextMoveClick = () => {
    if (nextStudyMove.target === 'studies' && nextStudyMove.studyLevel) {
      onQuickOpenStudies(nextStudyMove.studyLevel, nextStudyMove.subjectId ?? null);
    } else {
      onNavigate(nextStudyMove.target);
    }
  };

  return (
    <section
      aria-labelledby="dashboard-progress-heading"
      className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5"
    >
      {/* Header + Live Study Momentum Prompt */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-sky-200/70 dark:border-white/10">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="dashboard-progress-heading"
              className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              Your Study Progress
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Live visual insights across your focus timer, tasks, timetable, subjects &amp; scholar rank
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-sky-600/20 dark:shadow-sky-500/25 cursor-pointer active:scale-[0.98] transition-all"
          >
            <Clock className="w-4 h-4 shrink-0" />
            Start Focus Session
          </button>
        </div>
      </div>

      {/* Motivational Next Study Move Strip (turns data directly into action) */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-100/80 via-sky-50/85 to-emerald-50/75 dark:from-sky-950/55 dark:via-slate-900/70 dark:to-emerald-950/40 border border-sky-200/90 dark:border-sky-400/25 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            Recommended Next Study Move
          </p>
          <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
            {nextStudyMove.headline}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {nextStudyMove.reason}
          </p>
        </div>
        <button
          type="button"
          onClick={handleNextMoveClick}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800/90 hover:bg-sky-50 dark:hover:bg-slate-700 border border-sky-200 dark:border-sky-400/35 text-sky-700 dark:text-sky-300 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          {nextStudyMove.ctaLabel}
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Key Footprint Metric Row (Clean Hairline Surfaces, Tabular Numerals) */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            Total Focus
          </p>
          <p className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
            {formatStudyHours(profile.totalStudyMinutes)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {profile.sessionsCompleted} session{profile.sessionsCompleted === 1 ? '' : 's'} logged
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
            Study Streak
          </p>
          <p className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
            {profile.streakDays} {profile.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {totalWeeklyPlannedHours}h/wk in timetable
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            Task Mastery
          </p>
          <p className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
            {taskSummary.completionRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {taskSummary.completed}/{taskSummary.total} tasks completed
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Notes &amp; Circle
          </p>
          <p className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
            #{rankComparison.userRank}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
            {userNotesCount} notes · {bookmarksCount} links · {groupsCount} groups
          </p>
        </div>
      </div>

      {/* 4-Chart Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* CHART 1: Task Completion Donut + Priority Breakdown */}
        <article className="lg:col-span-5 p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Task Completion &amp; Priority
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed vs remaining workload
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer shrink-0"
            >
              Tasks
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Donut SVG */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 120 120"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={`Task completion chart: ${taskSummary.completionRate}% completed`}
              >
                <circle
                  cx="60"
                  cy="60"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="12"
                  className="stroke-sky-100 dark:stroke-slate-800"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference - completedArc}
                  className="stroke-emerald-500 dark:stroke-emerald-400 transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {taskSummary.completionRate}%
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {taskSummary.completed}/{taskSummary.total}
                </span>
              </div>
            </div>

            {/* Priority Stacked Bars */}
            <div className="w-full flex-1 space-y-2.5">
              {priorityBreakdown.map((item) => {
                const donePct = item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0;
                const barColor =
                  item.priority === 'high'
                    ? 'bg-rose-500 dark:bg-rose-400'
                    : item.priority === 'medium'
                    ? 'bg-sky-500 dark:bg-sky-400'
                    : 'bg-slate-400 dark:bg-slate-500';
                return (
                  <div key={item.priority} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {item.label} Priority
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.completed}/{item.total} done
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all duration-300`}
                        style={{ width: `${donePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </article>

        {/* CHART 2: Weekly Study Rhythm (Planned Timetable Hours & Task Activity Mon-Sun) */}
        <article className="lg:col-span-7 p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Weekly Study Rhythm (Mon – Sun)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scheduled study hours vs tasks logged this week · Tap any day
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 dark:bg-sky-400" />
                Timetable hrs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 dark:bg-emerald-400" />
                Tasks logged
              </span>
            </div>
          </div>

          {/* Interactive SVG Column Chart */}
          <div className="w-full pt-1">
            <div
              className="grid grid-cols-7 gap-1 sm:gap-2.5 items-end h-32 sm:h-36 pt-3"
              role="group"
              aria-label="Weekly study rhythm chart"
            >
              {weeklyRhythm.map((day, idx) => {
                const hoursPct = Math.round((day.plannedHours / maxWeeklyMetric) * 100);
                const tasksPct = Math.round((day.tasksCreated / maxWeeklyMetric) * 100);
                const isSelected = idx === selectedDayIndex;
                return (
                  <button
                    key={day.dayCode}
                    type="button"
                    onClick={() => setSelectedDayIndex(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${day.label}: ${day.plannedHours} scheduled hours, ${day.tasksCreated} tasks`}
                    className={`h-full flex flex-col items-center justify-end gap-1.5 rounded-xl p-1 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50/90 dark:bg-sky-500/15 ring-1 ring-sky-300 dark:ring-sky-400/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center gap-1 px-1">
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-sky-500 dark:bg-sky-400 transition-all duration-300"
                        style={{ height: `${Math.max(day.plannedHours > 0 ? 16 : 6, hoursPct)}%`, opacity: day.plannedHours > 0 ? 1 : 0.2 }}
                      />
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                        style={{ height: `${Math.max(day.tasksCreated > 0 ? 16 : 6, tasksPct)}%`, opacity: day.tasksCreated > 0 ? 1 : 0.2 }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        day.isToday
                          ? 'text-sky-700 dark:text-sky-300 font-bold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Readout + Quick Timetable Link */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-100 dark:border-white/10 text-xs">
            <p className="text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="font-bold text-slate-900 dark:text-white">
                {activeDay.label}
                {activeDay.isToday ? ' (Today)' : ''}:
              </span>{' '}
              {activeDay.plannedHours}h scheduled · {activeDay.tasksCreated} task{activeDay.tasksCreated === 1 ? '' : 's'} · {activeDay.tasksCompleted} completed
            </p>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              {totalWeeklyPlannedHours === 0 ? 'Set timetable hours' : 'Edit timetable'}
            </button>
          </div>
        </article>

        {/* CHART 3: Chosen Subjects Mastery & Library Readiness */}
        <article className="lg:col-span-6 p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Subject Mastery &amp; Readiness
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Task progress, weekly hours &amp; library materials · Tap to study
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('studies')}
              className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer shrink-0"
            >
              Studies
            </button>
          </div>

          {subjectAnalytics.length > 0 ? (
            <div className="space-y-2.5">
              {subjectAnalytics.map((subj) => {
                // Visual fullness reflects real task completion % when tasks exist, or scheduled/resource readiness baseline
                const visualBarWidth =
                  subj.tasksTotal > 0
                    ? subj.completionPct
                    : subj.scheduledHours > 0
                    ? Math.min(100, subj.scheduledHours * 20)
                    : 0;
                return (
                  <button
                    key={subj.subjectName}
                    type="button"
                    onClick={() => {
                      if (subj.subjectId) {
                        onQuickOpenStudies(subj.studyLevel, subj.subjectId);
                      } else {
                        onNavigate('studies');
                      }
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-sky-50/80 dark:hover:bg-slate-800/70 transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {subj.subjectName}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {subj.tasksTotal > 0
                          ? `${subj.tasksCompleted}/${subj.tasksTotal} tasks (${subj.completionPct}%)`
                          : `${subj.scheduledHours}h/wk`}
                        {' · '}
                        {subj.resourcesCount} notes
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-sky-100/90 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          subj.tasksTotal > 0
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-sky-500 dark:bg-sky-400'
                        }`}
                        style={{ width: `${visualBarWidth}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Select your subjects or add a task below to chart subject progress.
            </div>
          )}
        </article>

        {/* CHART 4: Focus Milestone & Scholar Rank Comparison */}
        <article className="lg:col-span-6 p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/10 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Focus Goal &amp; Scholar Rank
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real study time milestone &amp; peer comparison
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer shrink-0"
            >
              Leaderboard
            </button>
          </div>

          {/* Focus Milestone Meter */}
          <div className="p-3 rounded-xl bg-sky-100/70 dark:bg-slate-800/50 border border-sky-200/80 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                Next Milestone: {focusMilestone.milestoneLabel}
              </span>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                {focusMilestone.progressPct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white dark:bg-slate-900 overflow-hidden border border-sky-100 dark:border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 dark:from-sky-400 dark:to-indigo-400 transition-all duration-500"
                style={{ width: `${focusMilestone.progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {formatStudyHours(focusMilestone.minutesRemaining)} left to unlock {focusMilestone.milestoneLabel}
              {userPostsCount > 0 ? ` · ${userPostsCount} posts (${userPostLikes} likes)` : ''}
            </p>
          </div>

          {/* Peer Study Minutes Bar Comparison */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Study Time vs Peers
              </span>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                {rankComparison.nextPeerName
                  ? `${rankComparison.minutesBehindNext}m behind ${rankComparison.nextPeerName}`
                  : `Rank #1 of ${rankComparison.totalRanked}`}
              </span>
            </div>

            <div className="space-y-2">
              {rankComparison.topPeers.map((entry) => {
                const pct = Math.max(
                  entry.minutes > 0 ? 8 : 2,
                  Math.round((entry.minutes / maxPeerMinutes) * 100)
                );
                return (
                  <div key={entry.uid} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`truncate ${
                          entry.isCurrentUser
                            ? 'font-bold text-sky-700 dark:text-sky-300'
                            : 'font-medium text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        #{entry.rank} {entry.name}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {formatStudyHours(entry.minutes)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          entry.isCurrentUser
                            ? 'bg-sky-600 dark:bg-sky-400'
                            : 'bg-indigo-400/75 dark:bg-indigo-400/60'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
};
