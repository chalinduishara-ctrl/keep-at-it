import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  LogOut,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { NavTab, StudyLevel, StudyResource, StudyTask, ThemeMode } from '../types/edux';
import { searchWorkspaceItems, type QuickSearchResult } from '../utils/quickSearch';

export interface DrawerToolGroup {
  title: string;
  items: Array<{
    id: NavTab;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }>;
}

interface QuickToolsDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: NavTab;
  groups: DrawerToolGroup[];
  resources: StudyResource[];
  tasks: StudyTask[];
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (tab: NavTab) => void;
  onQuickOpenStudies: (level: StudyLevel, subjectId?: string | null) => void;
  onSignOut: () => void;
}

const KIND_LABEL: Record<QuickSearchResult['kind'], string> = {
  tool: 'Tool',
  subject: 'Subject',
  resource: 'Study Material',
  task: 'Task',
};

export const QuickToolsDrawer: React.FC<QuickToolsDrawerProps> = ({
  open,
  onClose,
  activeTab,
  groups,
  resources,
  tasks,
  themeMode,
  onToggleTheme,
  onNavigate,
  onQuickOpenStudies,
  onSignOut,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const searchResults = useMemo(
    () => searchWorkspaceItems(query, resources, tasks, 8),
    [query, resources, tasks]
  );

  if (!open) return null;

  const isDark = themeMode === 'dark';

  const handleSelectResult = (item: QuickSearchResult) => {
    onClose();
    if (item.targetTab === 'studies' && item.studyLevel) {
      onQuickOpenStudies(item.studyLevel, item.studySubjectId ?? null);
    } else {
      onNavigate(item.targetTab);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="All workspace tools and quick search"
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/45 dark:bg-slate-950/75 backdrop-blur-sm p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface-strong w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Mobile grab handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
        </div>

        {/* Header + Global Quick Search */}
        <div className="px-4 sm:px-5 pt-2.5 pb-3.5 md:p-6 border-b border-sky-200/70 dark:border-white/10 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                Find Tools &amp; Study Material
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Jump straight to any feature, subject, note, or task
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tools menu"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-sky-200/80 dark:border-white/15 bg-white/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a tool, subject, or note..."
              aria-label="Search tools, subjects, notes, or tasks"
              className="w-full min-h-[44px] bg-white dark:bg-slate-950/75 border border-sky-200 dark:border-white/15 rounded-2xl pl-10 pr-4 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
            />
          </div>
        </div>

        {/* Scrollable Results OR Categorized All-Tools Grid */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 md:p-6 space-y-5 sm:space-y-6">
          {query.trim().length > 0 ? (
            <div className="space-y-2">
              {searchResults.length > 0 ? (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => handleSelectResult(res)}
                    className="w-full min-h-[56px] text-left p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/60 hover:bg-sky-100/80 dark:hover:bg-sky-500/15 border border-sky-200/80 dark:border-white/10 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{res.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {KIND_LABEL[res.kind]} · {res.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  </button>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching tools, subjects, or notes found for “{query.trim()}”.
                </p>
              )}
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.title} className="space-y-2.5">
                <h3 className="text-xs font-bold text-sky-800 dark:text-sky-300 px-1">
                  {group.title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigate(item.id);
                          onClose();
                        }}
                        className={`min-h-[60px] p-3.5 rounded-2xl border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 dark:border-sky-400 text-white dark:text-slate-950 shadow-sm'
                            : 'bg-sky-50/75 dark:bg-slate-800/50 hover:bg-sky-100/80 dark:hover:bg-slate-800 border-sky-200/80 dark:border-white/10 text-slate-900 dark:text-white'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-white/20 dark:bg-slate-950/15 text-white dark:text-slate-950'
                              : 'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold truncate">{item.label}</p>
                            {item.count !== undefined && (
                              <span
                                className={`text-xs font-mono tabular-nums shrink-0 ${
                                  active ? 'opacity-90' : 'text-sky-700 dark:text-sky-300'
                                }`}
                              >
                                {item.count}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs truncate mt-0.5 ${
                              active
                                ? 'text-sky-100 dark:text-slate-900/80'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Mobile Quick Account Actions Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-sky-200/80 dark:border-white/10 bg-sky-100/60 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-sky-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-sky-400" /> : <Moon className="w-4 h-4 text-sky-600" />}
            {isDark ? 'Light Glass' : 'Dark Glass'}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
