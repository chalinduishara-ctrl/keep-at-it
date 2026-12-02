import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import type { StudyLevel, StudyTask, TaskPriority } from '../types/edux';
import { calculateTaskSummary } from '../utils/studyStats';

interface TodoListProps {
  tasks: StudyTask[];
  selectedSubjects?: string[];
  studyLevel?: StudyLevel;
  onAddTask: (task: StudyTask) => void;
  onToggleTask: (id: string) => void;
  onUpdateTask?: (id: string, patch: Partial<Pick<StudyTask, 'text' | 'subject' | 'priority'>>) => void;
  onDeleteTask: (id: string) => void;
  onClearCompletedTasks?: (completedIds: string[]) => void;
}

type TaskFilter = 'all' | 'active' | 'completed';

const BASE_SUBJECT_OPTIONS = [
  'Physics',
  'Combined Maths',
  'Chemistry',
  'Biology',
  'ICT',
  'Accounting',
  'Economics',
  'Engineering Tech',
  'Logic & Sci. Method',
  'Geography',
  'Mathematics',
  'Science',
  'English Language',
  'Sinhala Language',
  'History',
  'Business & Accounting',
  'General',
];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: 'text-rose-700 dark:text-rose-400',
  medium: 'text-amber-700 dark:text-amber-400',
  low: 'text-slate-500 dark:text-slate-400',
};

export const TodoList: React.FC<TodoListProps> = ({
  tasks,
  selectedSubjects = [],
  studyLevel,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onClearCompletedTasks,
}) => {
  const subjectOptions = useMemo(() => {
    const allCatalog = studyLevel === 'ol'
      ? [...OL_SUBJECTS, ...AL_SUBJECTS]
      : [...AL_SUBJECTS, ...OL_SUBJECTS];
    const selectedNames = selectedSubjects
      .map((id) => allCatalog.find((s) => s.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    const levelNames = (studyLevel === 'ol' ? OL_SUBJECTS : AL_SUBJECTS).map((s) => s.name);
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const name of [...selectedNames, ...levelNames, ...BASE_SUBJECT_OPTIONS]) {
      if (!seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    }
    return ordered;
  }, [selectedSubjects, studyLevel]);

  const [text, setText] = useState('');
  const [subject, setSubject] = useState(() => subjectOptions[0] ?? 'General');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const first = subjectOptions[0];
    if (first && (!subjectOptions.includes(subject) || subject === 'Physics')) {
      setSubject(first);
    }
  }, [subjectOptions]);

  // Inline task editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editSubject, setEditSubject] = useState('General');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');

  const summary = useMemo(() => calculateTaskSummary(tasks), [tasks]);

  const completedIds = useMemo(
    () => tasks.filter((t) => t.completed).map((t) => t.id),
    [tasks]
  );

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filter === 'active' && task.completed) return false;
      if (filter === 'completed' && !task.completed) return false;
      if (q && !task.text.toLowerCase().includes(q) && !task.subject.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tasks, filter, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setFormError('Enter a study task before adding.');
      return;
    }
    onAddTask({
      id: `task-${Date.now()}`,
      text: text.trim(),
      subject: subject.trim() || 'General',
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setText('');
    setFormError('');
  };

  const startEditing = (task: StudyTask) => {
    setEditingId(task.id);
    setEditText(task.text);
    setEditSubject(task.subject || 'General');
    setEditPriority(task.priority);
  };

  const saveEdit = (id: string) => {
    const clean = editText.trim();
    if (!clean) return;
    onUpdateTask?.(id, {
      text: clean,
      subject: editSubject || 'General',
      priority: editPriority,
    });
    setEditingId(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
      <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Study Tasks Planner
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {summary.completed} completed · {summary.pending} remaining · {summary.completionRate}% done
            </p>
          </div>
          <div className="w-full sm:w-48">
            <div className="h-2 bg-sky-100 dark:bg-slate-800 rounded-full overflow-hidden border border-sky-200/70 dark:border-sky-500/25">
              <div
                className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                style={{ width: `${summary.completionRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Add Task Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <input
              type="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="What do you need to revise or solve next?"
              aria-label="New study task description"
              className="flex-1 min-h-[44px] bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-4 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              aria-label="Task subject"
              className="min-h-[44px] bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              aria-label="Task priority"
              className="min-h-[44px] bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600 dark:text-slate-950 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm shadow-sky-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </div>
          {formError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>}
        </form>

        {/* Filter, Clear Completed & Search Bar */}
        <div className="mt-6 pt-5 border-t border-sky-200/70 dark:border-sky-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10 self-start" role="group" aria-label="Filter tasks">
              {(['all', 'active', 'completed'] as TaskFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    filter === tab
                      ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {onClearCompletedTasks && completedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onClearCompletedTasks(completedIds)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200/80 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-semibold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear Completed ({completedIds.length})
              </button>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              aria-label="Filter study tasks"
              className="w-full min-h-[40px] bg-white/80 dark:bg-slate-900/85 border border-slate-200 dark:border-sky-500/30 rounded-xl py-2 pl-9 pr-3 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-2.5">
        {visibleTasks.length > 0 ? (
          visibleTasks.map((task) => {
            const isEditing = editingId === task.id;
            if (isEditing) {
              return (
                <form
                  key={task.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveEdit(task.id);
                  }}
                  className="glass-surface-strong rounded-2xl p-4 space-y-3"
                >
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    aria-label="Edit task description"
                    autoFocus
                    className="w-full min-h-[42px] bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-500/40 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        aria-label="Edit task subject"
                        className="min-h-[38px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        {!subjectOptions.includes(editSubject) && (
                          <option value={editSubject}>{editSubject}</option>
                        )}
                        {subjectOptions.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                        aria-label="Edit task priority"
                        className="min-h-[38px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={task.id}
                className={`glass-surface rounded-2xl p-4 flex items-center justify-between gap-3 transition-opacity ${
                  task.completed ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={task.completed ? `Mark '${task.text}' incomplete` : `Mark '${task.text}' complete`}
                    className="w-11 h-11 -ml-2 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <span
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors ${
                        task.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-transparent hover:border-sky-500'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold leading-snug ${
                        task.completed
                          ? 'line-through text-slate-500 dark:text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {task.text}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {task.subject} ·{' '}
                      <span className={`font-medium ${PRIORITY_STYLE[task.priority]}`}>
                        {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onUpdateTask && (
                    <button
                      type="button"
                      onClick={() => startEditing(task)}
                      aria-label={`Edit '${task.text}'`}
                      className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 transition-colors flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete '${task.text}'`}
                    className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="glass-surface rounded-2xl p-12 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No tasks in this view.</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Add a study task above to track your daily progress.</p>
          </div>
        )}
      </div>
    </div>
  );
};

