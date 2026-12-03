import React, { useMemo, useState } from 'react';
import { Clock, MapPin, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { StudyLevel, StudyTask, TimetableSlot } from '../types/edux';
import { isRoutineOrBreakSlot } from '../utils/studyProgressAnalytics';
import { SmartTimetableWizardModal } from './SmartTimetableWizardModal';

interface TimetableProps {
  timetable: Record<string, TimetableSlot>;
  selectedSubjects?: string[];
  studyLevel?: StudyLevel;
  tasks?: StudyTask[];
  onSaveSlot: (slot: TimetableSlot) => void;
  onDeleteSlot: (slotId: string) => void;
  onReplaceTimetable?: (nextTimetable: Record<string, TimetableSlot>) => void;
}

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05:00 - 22:00

const SLOT_COLORS: Record<TimetableSlot['color'], string> = {
  sky: 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-400/35 text-sky-900 dark:text-sky-100',
  indigo: 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/35 text-indigo-900 dark:text-indigo-100',
  emerald: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-100',
  amber: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/35 text-amber-900 dark:text-amber-100',
  rose: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/35 text-rose-900 dark:text-rose-100',
};

const DAY_NAMES_SUNDAY_FIRST = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const Timetable: React.FC<TimetableProps> = ({
  timetable,
  selectedSubjects,
  studyLevel,
  tasks = [],
  onSaveSlot,
  onDeleteSlot,
  onReplaceTimetable,
}) => {
  const [selectedDayMobile, setSelectedDayMobile] = useState(() => DAY_NAMES_SUNDAY_FIRST[new Date().getDay()] ?? 'MON');
  const [editingKey, setEditingKey] = useState<{ day: string; hour: number; id: string } | null>(null);
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [timeLabel, setTimeLabel] = useState('');
  const [color, setColor] = useState<TimetableSlot['color']>('sky');
  const [error, setError] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const studyHoursCount = useMemo(
    () =>
      Object.values(timetable).filter(
        (slot) => slot.subject.trim().length > 0 && !isRoutineOrBreakSlot(slot)
      ).length,
    [timetable]
  );

  const openEditor = (day: string, hour: number) => {
    const id = `${day}-${hour}`;
    const existing = timetable[id];
    setEditingKey({ day, hour, id });
    setSubject(existing?.subject ?? '');
    setRoom(existing?.room ?? '');
    setTimeLabel(existing?.timeLabel ?? `${hour.toString().padStart(2, '0')}:00`);
    setColor(existing?.color ?? 'sky');
    setError('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKey) return;
    if (!subject.trim()) {
      setError('Please enter a subject name.');
      return;
    }
    onSaveSlot({
      id: editingKey.id,
      day: editingKey.day,
      hour: editingKey.hour,
      subject: subject.trim(),
      room: room.trim(),
      timeLabel: timeLabel.trim() || `${editingKey.hour.toString().padStart(2, '0')}:00`,
      color,
    });
    setEditingKey(null);
  };

  const handleDelete = () => {
    if (!editingKey) return;
    onDeleteSlot(editingKey.id);
    setEditingKey(null);
  };

  const totalBlocksCount = Object.keys(timetable).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Weekly Study Timetable
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Build an exam-smart weekly schedule automatically or tap any slot to customize.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums mr-1">
              {studyHoursCount}h study · {totalBlocksCount} blocks
            </span>
            {onReplaceTimetable && (
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Smart Timetable Builder
              </button>
            )}
            {onReplaceTimetable && totalBlocksCount > 0 && (
              confirmClearOpen ? (
                <div className="inline-flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-200">
                    Clear all?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceTimetable({});
                      setConfirmClearOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(false)}
                    className="px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )
            )}
          </div>
        </div>

        {/* Mobile Day Selector */}
        <div className="mt-5 grid grid-cols-7 md:hidden p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10 gap-0.5 min-[360px]:gap-1">
          {DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDayMobile(day)}
              className={`min-h-[40px] py-2 px-0.5 rounded-lg text-[10px] min-[360px]:text-[11px] font-semibold transition-colors cursor-pointer ${
                selectedDayMobile === day
                  ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
              }`}
            >
              {day}
            </button>
          ))}
        </div>

        {/* Mobile Single-Day View */}
        <div className="mt-4 md:hidden space-y-2">
          {HOURS.map((hour) => {
            const id = `${selectedDayMobile}-${hour}`;
            const slot = timetable[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => openEditor(selectedDayMobile, hour)}
                className="w-full min-h-[48px] text-left flex items-center gap-3 p-3 rounded-xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-sky-500/20 hover:bg-white dark:hover:bg-slate-800/85 cursor-pointer"
              >
                <span className="w-14 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {hour.toString().padStart(2, '0')}:00
                </span>
                {slot ? (
                  <div className={`flex-1 rounded-lg border px-3 py-2 ${SLOT_COLORS[slot.color]}`}>
                    <p className="text-sm font-bold">{slot.subject}</p>
                    <p className="text-xs opacity-75">{slot.room || slot.timeLabel}</p>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500">Empty slot · Tap to schedule</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop 7-Day Timetable Grid */}
        <div className="hidden md:block mt-6 overflow-x-auto custom-scrollbar">
          <div className="min-w-[820px] border border-sky-200/80 dark:border-sky-500/25 rounded-2xl overflow-hidden bg-white/80 dark:bg-slate-900/75">
            <div className="grid grid-cols-[76px_repeat(7,1fr)] bg-sky-50/90 dark:bg-slate-800/85 border-b border-sky-200/80 dark:border-sky-500/25">
              <div className="p-3 text-xs font-semibold text-sky-800 dark:text-sky-300 text-center">Time</div>
              {DAYS.map((day) => (
                <div key={day} className="p-3 text-xs font-bold text-slate-700 dark:text-slate-200 text-center border-l border-sky-200/70 dark:border-sky-500/20">
                  {day}
                </div>
              ))}
            </div>

            {HOURS.map((hour) => (
              <div key={hour} className="grid grid-cols-[76px_repeat(7,1fr)] border-b border-slate-200/60 dark:border-slate-800 last:border-b-0">
                <div className="p-2.5 flex items-center justify-center text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums bg-slate-50/50 dark:bg-slate-900/90">
                  {hour.toString().padStart(2, '0')}:00
                </div>
                {DAYS.map((day) => {
                  const id = `${day}-${hour}`;
                  const slot = timetable[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => openEditor(day, hour)}
                      aria-label={slot ? `${day} ${hour}:00 ${slot.subject}` : `Add session on ${day} at ${hour}:00`}
                      className="min-h-[68px] p-1.5 border-l border-slate-200/60 dark:border-slate-800 hover:bg-sky-50/40 dark:hover:bg-sky-500/10 transition-colors text-left group cursor-pointer"
                    >
                      {slot ? (
                        <div className={`h-full rounded-xl border p-2 flex flex-col justify-between ${SLOT_COLORS[slot.color]}`}>
                          <p className="text-xs font-bold leading-tight truncate">{slot.subject}</p>
                          <div className="mt-1 space-y-0.5 text-[10px] opacity-80">
                            {slot.room && (
                              <p className="truncate flex items-center gap-1">
                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{slot.room}</span>
                              </p>
                            )}
                            <p className="font-mono tabular-nums flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5 shrink-0" />
                              {slot.timeLabel}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full w-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Plus className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Slot Modal */}
      {editingKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form onSubmit={handleSave} className="glass-surface-strong w-full sm:max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 id="slot-modal-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Schedule Session ({editingKey.day} · {editingKey.hour.toString().padStart(2, '0')}:00)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                aria-label="Close session editor"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="slot-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject or Topic
              </label>
              <input
                id="slot-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Combined Maths — Vectors"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div>
                <label htmlFor="slot-room" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Room or Notes
                </label>
                <input
                  id="slot-room"
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Hall A / Online"
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="slot-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Display Time
                </label>
                <input
                  id="slot-time"
                  type="text"
                  value={timeLabel}
                  onChange={(e) => setTimeLabel(e.target.value)}
                  placeholder="08:00"
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Color Label</span>
              <div className="flex flex-wrap gap-2">
                {(['sky', 'indigo', 'emerald', 'amber', 'rose'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                      color === c ? 'ring-2 ring-slate-900 dark:ring-white ' : ''
                    }${SLOT_COLORS[c]}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {timetable[editingKey.id] ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Slot
                </button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingKey(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Session
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {wizardOpen && onReplaceTimetable && (
        <SmartTimetableWizardModal
          studyLevel={studyLevel}
          selectedSubjects={selectedSubjects}
          tasks={tasks}
          onApply={onReplaceTimetable}
          onClose={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
};
