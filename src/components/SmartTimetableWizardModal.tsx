import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Check,
  Coffee,
  Flame,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  X,
} from 'lucide-react';
import type { StudyLevel, StudyTask, TimetableSlot } from '../types/edux';
import {
  createDefaultSmartTimetableConfig,
  generateSmartTimetable,
  resolveUserSubjectNames,
  TIMETABLE_DAYS,
  type ExtraClassInput,
  type PreferredStudyTime,
  type SmartTimetableConfig,
  type StudyPacing,
  type SubjectPriorityLevel,
  type TimetableDay,
} from '../utils/smartTimetableGenerator';

interface SmartTimetableWizardModalProps {
  studyLevel?: StudyLevel;
  selectedSubjects?: string[];
  tasks: StudyTask[];
  onApply: (slots: Record<string, TimetableSlot>) => void;
  onClose: () => void;
}

const HOUR_OPTIONS = Array.from({ length: 19 }, (_, i) => i + 5); // 05:00 - 23:00

function formatHourLabel(hour: number): string {
  return `${hour.toString().padStart(2, '0')}:00`;
}

export const SmartTimetableWizardModal: React.FC<SmartTimetableWizardModalProps> = ({
  studyLevel,
  selectedSubjects,
  tasks,
  onApply,
  onClose,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [config, setConfig] = useState<SmartTimetableConfig>(() =>
    createDefaultSmartTimetableConfig(studyLevel, selectedSubjects)
  );

  // Tuition class draft row
  const availableSubjects = useMemo(
    () => resolveUserSubjectNames(studyLevel, selectedSubjects),
    [studyLevel, selectedSubjects]
  );
  const [classSubject, setClassSubject] = useState(() => `${availableSubjects[0] ?? 'Physics'} Class`);
  const [classDay, setClassDay] = useState<TimetableDay>('SAT');
  const [classStartHour, setClassStartHour] = useState<number>(9);
  const [classDuration, setClassDuration] = useState<number>(2);

  // Optional custom subject add on step 3
  const [extraSubjectText, setExtraSubjectText] = useState('');

  const preview = useMemo(
    () => generateSmartTimetable(config, tasks),
    [config, tasks]
  );

  const handleAddClass = () => {
    const clean = classSubject.trim();
    if (!clean) return;
    const item: ExtraClassInput = {
      id: `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subject: clean,
      day: classDay,
      startHour: classStartHour,
      durationHours: classDuration,
    };
    setConfig((prev) => ({
      ...prev,
      classes: [...prev.classes, item],
    }));
  };

  const handleRemoveClass = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== id),
    }));
  };

  const handleSetSubjectPriority = (subject: string, priority: SubjectPriorityLevel) => {
    setConfig((prev) => ({
      ...prev,
      subjectPreferences: prev.subjectPreferences.map((s) =>
        s.subject === subject ? { ...s, priority } : s
      ),
    }));
  };

  const handleAddCustomSubject = () => {
    const clean = extraSubjectText.trim();
    if (!clean) return;
    if (
      config.subjectPreferences.some(
        (s) => s.subject.toLowerCase() === clean.toLowerCase()
      )
    ) {
      setExtraSubjectText('');
      return;
    }
    setConfig((prev) => ({
      ...prev,
      subjectPreferences: [
        ...prev.subjectPreferences,
        { subject: clean, priority: 'normal' },
      ],
    }));
    setExtraSubjectText('');
  };

  const handleRemoveSubject = (subject: string) => {
    if (config.subjectPreferences.length <= 1) return;
    setConfig((prev) => ({
      ...prev,
      subjectPreferences: prev.subjectPreferences.filter((s) => s.subject !== subject),
    }));
  };

  const handleApplyPlan = () => {
    onApply(preview.slots);
    onClose();
  };

  const sortedSubjectAllocation = useMemo(
    () =>
      Object.entries(preview.summary.subjectHours).sort((a, b) => b[1] - a[1]),
    [preview.summary.subjectHours]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-timetable-title"
      className="fixed inset-0 z-50 bg-slate-950/55 dark:bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="glass-surface-strong w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden border border-sky-200/80 dark:border-sky-500/25 shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 sm:pb-4 border-b border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="smart-timetable-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate"
              >
                Smart Timetable Builder
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Builds an exam-ready weekly routine around meals, school, tuition &amp; anti-burnout breaks.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close smart timetable builder"
            className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Navigation */}
        <div className="px-3 sm:px-6 py-2.5 sm:py-3 bg-sky-50/70 dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-800 grid grid-cols-3 gap-1.5 sm:gap-2">
          {[
            { num: 1 as const, label: '1. Daily Routine' },
            { num: 2 as const, label: '2. Study Rhythm' },
            { num: 3 as const, label: '3. Exam & Plan' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => setStep(item.num)}
                className={`py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : completed
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-white/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700'
                }`}
              >
                {completed && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-5">
              {/* Sleep & Wake */}
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Wake Up Time
                  </label>
                  <select
                    value={config.wakeHour}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, wakeHour: Number(e.target.value) }))
                    }
                    className="w-full min-h-[42px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
                  >
                    {HOUR_OPTIONS.filter((h) => h >= 5 && h <= 10).map((h) => (
                      <option key={h} value={h}>
                        {formatHourLabel(h)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bedtime (No study after)
                  </label>
                  <select
                    value={config.sleepHour}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, sleepHour: Number(e.target.value) }))
                    }
                    className="w-full min-h-[42px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
                  >
                    {HOUR_OPTIONS.filter((h) => h >= 20 && h <= 23).map((h) => (
                      <option key={h} value={h}>
                        {formatHourLabel(h)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Meals */}
              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <Coffee className="w-4 h-4" />
                  Protected Meal &amp; Family Times
                </div>
                <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Breakfast
                    </label>
                    <select
                      value={config.breakfastHour}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, breakfastHour: Number(e.target.value) }))
                      }
                      className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-500/30 rounded-xl px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      {[6, 7, 8, 9, 10].map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Lunch
                    </label>
                    <select
                      value={config.lunchHour}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, lunchHour: Number(e.target.value) }))
                      }
                      className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-500/30 rounded-xl px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      {[12, 13, 14, 15].map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Dinner
                    </label>
                    <select
                      value={config.dinnerHour}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, dinnerHour: Number(e.target.value) }))
                      }
                      className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-500/30 rounded-xl px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      {[18, 19, 20, 21].map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* School Schedule */}
              <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-sky-900 dark:text-sky-200">
                      Weekday School Hours (Mon–Fri)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Blocks morning school hours so study only fills free windows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, hasSchool: !prev.hasSchool }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      config.hasSchool
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {config.hasSchool ? 'School On' : 'No School'}
                  </button>
                </div>

                {config.hasSchool && (
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Starts At
                      </label>
                      <select
                        value={config.schoolStartHour}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            schoolStartHour: Number(e.target.value),
                          }))
                        }
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-500/30 rounded-xl px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      >
                        {[7, 8, 9].map((h) => (
                          <option key={h} value={h}>
                            {formatHourLabel(h)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Ends At
                      </label>
                      <select
                        value={config.schoolEndHour}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            schoolEndHour: Number(e.target.value),
                          }))
                        }
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-500/30 rounded-xl px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      >
                        {[12, 13, 14, 15].map((h) => (
                          <option key={h} value={h}>
                            {formatHourLabel(h)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Tuition / Extra Classes */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                    Tuition &amp; Extra Classes
                  </p>
                  <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-300">
                    {config.classes.length} added
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_0.8fr_0.8fr_0.7fr_auto] gap-2">
                  <input
                    type="text"
                    value={classSubject}
                    onChange={(e) => setClassSubject(e.target.value)}
                    placeholder="Class name (e.g., Physics Class)"
                    className="min-h-[40px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/30 rounded-xl px-3 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={classDay}
                    onChange={(e) => setClassDay(e.target.value as TimetableDay)}
                    className="min-h-[40px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/30 rounded-xl px-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {TIMETABLE_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={classStartHour}
                    onChange={(e) => setClassStartHour(Number(e.target.value))}
                    className="min-h-[40px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/30 rounded-xl px-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {HOUR_OPTIONS.filter((h) => h <= 21).map((h) => (
                      <option key={h} value={h}>
                        {formatHourLabel(h)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={classDuration}
                    onChange={(e) => setClassDuration(Number(e.target.value))}
                    className="min-h-[40px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/30 rounded-xl px-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3].map((dur) => (
                      <option key={dur} value={dur}>
                        {dur}h
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddClass}
                    className="min-h-[40px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {config.classes.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {config.classes.map((cls) => (
                      <div
                        key={cls.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/85 dark:bg-slate-900/80 border border-indigo-200/70 dark:border-indigo-500/20 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                            {cls.day} · {formatHourLabel(cls.startHour)} ({cls.durationHours}h)
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {cls.subject}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveClass(cls.id)}
                          aria-label={`Remove ${cls.subject}`}
                          className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Peak Focus Window */}
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                  When do you enjoy studying most?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'early_bird' as PreferredStudyTime,
                      title: 'Early Bird',
                      desc: 'Fresh 05:00–07:00 morning sessions + light evening',
                      icon: Sunrise,
                    },
                    {
                      id: 'afternoon' as PreferredStudyTime,
                      title: 'Afternoon Flow',
                      desc: 'Best focus 15:00–18:00 right after school rest',
                      icon: Sun,
                    },
                    {
                      id: 'night_owl' as PreferredStudyTime,
                      title: 'Night Owl',
                      desc: 'Quiet 19:00–22:00 night blocks, skips dawn hours',
                      icon: Moon,
                    },
                    {
                      id: 'balanced' as PreferredStudyTime,
                      title: 'Balanced Rhythm',
                      desc: 'Mixes steady morning/evening + strong weekends',
                      icon: CalendarClock,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = config.preferredTime === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, preferredTime: opt.id }))
                        }
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-500 ring-1 ring-sky-500/40'
                            : 'bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 ${
                              active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'
                            }`}
                          />
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {opt.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Anti-Burnout Pacing */}
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                  Anti-Burnout Pacing (Stops exhausting non-stop cramming)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'gentle' as StudyPacing,
                      title: 'Gentle & Fresh',
                      desc: '1h max at a time + Recharge Break after study',
                    },
                    {
                      id: 'balanced' as StudyPacing,
                      title: 'Balanced Flow',
                      desc: 'Up to 2h blocks, alternating subjects + rest',
                    },
                    {
                      id: 'sprint' as StudyPacing,
                      title: 'Exam Sprint',
                      desc: 'Focused 2–3h bursts with mandatory break gaps',
                    },
                  ].map((opt) => {
                    const active = config.pacing === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, pacing: opt.id }))
                        }
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/40'
                            : 'bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Study Hours Targets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Self-Study on Weekdays
                    </span>
                    <span className="text-xs font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                      {config.weekdayStudyHours}h / day
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    value={config.weekdayStudyHours}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        weekdayStudyHours: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                    <span>1h Light</span>
                    <span>3h Ideal</span>
                    <span>6h Intense</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Self-Study on Weekends
                    </span>
                    <span className="text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                      {config.weekendStudyHours}h / day
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={config.weekendStudyHours}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        weekendStudyHours: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                    <span>1h Relaxed</span>
                    <span>5h Strong</span>
                    <span>8h Max</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              {/* Exam Countdown */}
              <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
                    <Flame className="w-4 h-4" />
                    Upcoming Exam Focus
                  </div>
                  <span className="text-[11px] font-mono font-bold text-rose-700 dark:text-rose-300">
                    {preview.summary.examPhaseLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Exam Name
                    </label>
                    <input
                      type="text"
                      value={config.examName}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, examName: e.target.value }))
                      }
                      placeholder="e.g., Term Test / G.C.E. A/L"
                      className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Days Until Exam
                    </label>
                    <div className="grid grid-cols-5 gap-1 min-[380px]:gap-1.5">
                      {[7, 14, 30, 60, 90].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, daysUntilExam: d }))
                          }
                          className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-mono font-bold border transition-colors cursor-pointer ${
                            config.daysUntilExam === d
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200 dark:border-rose-500/30'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Subject Priorities */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    Subject Weights (More hours go to Needs Boost)
                  </p>
                </div>

                <div className="space-y-2">
                  {config.subjectPreferences.map((sp) => (
                    <div
                      key={sp.subject}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {sp.subject}
                        </span>
                        {config.subjectPreferences.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSubject(sp.subject)}
                            aria-label={`Remove ${sp.subject}`}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="flex gap-1">
                        {[
                          { id: 'weak' as SubjectPriorityLevel, label: 'Needs Boost', activeCls: 'bg-rose-600 text-white border-rose-600' },
                          { id: 'normal' as SubjectPriorityLevel, label: 'Balanced', activeCls: 'bg-sky-600 text-white border-sky-600' },
                          { id: 'strong' as SubjectPriorityLevel, label: 'Strong', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                        ].map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => handleSetSubjectPriority(sp.subject, lvl.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              sp.priority === lvl.id
                                ? lvl.activeCls
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={extraSubjectText}
                    onChange={(e) => setExtraSubjectText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSubject();
                      }
                    }}
                    placeholder="Add another subject (optional)"
                    className="flex-1 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    className="px-3.5 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    + Subject
                  </button>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.prioritizePendingTasks}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        prioritizePendingTasks: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Automatically boost subjects with pending To-Do study tasks
                  </span>
                </label>
              </div>

              {/* Live Algorithm Plan Preview */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50/60 to-emerald-50/60 dark:from-sky-950/50 dark:via-indigo-950/40 dark:to-emerald-950/30 border border-sky-200/80 dark:border-sky-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    Generated Weekly Plan Preview
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {preview.summary.totalStudyHours}h Study · {preview.summary.totalRechargeBreaks} Recharge Breaks
                  </span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {preview.summary.coachNote}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {preview.summary.examStrategy}
                </p>

                {sortedSubjectAllocation.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    {sortedSubjectAllocation.slice(0, 6).map(([sub, hrs]) => (
                      <div
                        key={sub}
                        className="px-2.5 py-2 rounded-xl bg-white/85 dark:bg-slate-900/80 border border-sky-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {sub}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums shrink-0">
                          {hrs}h
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplyPlan}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply Smart Timetable
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
