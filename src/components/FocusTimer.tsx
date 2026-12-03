import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import type { StudyLevel, ThemeMode } from '../types/edux';
import { formatTimerSeconds } from '../utils/studyStats';

interface FocusTimerProps {
  totalStudyMinutes: number;
  sessionsCompleted: number;
  soundEnabled: boolean;
  themeMode?: ThemeMode;
  selectedSubjects?: string[];
  studyLevel?: StudyLevel;
  onLogStudyMinutes: (minutes: number, completeSession?: boolean) => void;
}

const PRESETS = [
  { id: 'pomodoro', label: 'Pomodoro', short: '25m', minutes: 25 },
  { id: 'deep', label: 'Deep Focus', short: '50m', minutes: 50 },
  { id: 'sprint', label: 'Sprint', short: '15m', minutes: 15 },
  { id: 'break', label: 'Break', short: '5m', minutes: 5 },
];

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.75);
  } catch {
    // Audio playback optional
  }
}

export const FocusTimer: React.FC<FocusTimerProps> = ({
  totalStudyMinutes,
  sessionsCompleted,
  soundEnabled,
  themeMode = 'light',
  selectedSubjects = [],
  studyLevel,
  onLogStudyMinutes,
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
    for (const name of [...selectedNames, ...levelNames, 'O/L Revision', 'General']) {
      if (!seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    }
    return ordered;
  }, [selectedSubjects, studyLevel]);

  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0]);
  const [totalSeconds, setTotalSeconds] = useState(PRESETS[0].minutes * 60);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [subject, setSubject] = useState(() => subjectOptions[0] ?? 'General');
  const [localSound, setLocalSound] = useState(soundEnabled);
  const [sessionLoggedMinutes, setSessionLoggedMinutes] = useState(0);
  const elapsedThisMinuteRef = useRef(0);
  const logStudyMinutesRef = useRef(onLogStudyMinutes);

  useEffect(() => {
    const first = subjectOptions[0];
    if (first && !isRunning && (!subjectOptions.includes(subject) || subject === 'Physics')) {
      setSubject(first);
    }
  }, [subjectOptions, isRunning]);

  useEffect(() => {
    logStudyMinutesRef.current = onLogStudyMinutes;
  }, [onLogStudyMinutes]);

  useEffect(() => {
    setLocalSound(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setIsRunning(false);
          setIsFinished(true);
          if (localSound) playCompletionChime();
          const remainingCredit = elapsedThisMinuteRef.current >= 30 ? 1 : 0;
          elapsedThisMinuteRef.current = 0;
          logStudyMinutesRef.current(remainingCredit, true);
          return 0;
        }
        return prev - 1;
      });

      elapsedThisMinuteRef.current += 1;
      if (elapsedThisMinuteRef.current >= 60) {
        elapsedThisMinuteRef.current = 0;
        setSessionLoggedMinutes((m) => m + 1);
        logStudyMinutesRef.current(1, false);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning, localSound]);

  useEffect(() => {
    const defaultTitle = 'Do at it — Smart Study & Scholar Workspace';
    if (!isRunning) {
      document.title = defaultTitle;
      return;
    }
    const { minutes, seconds } = formatTimerSeconds(secondsLeft);
    document.title = `${minutes}:${seconds} · ${subject} — Do at it`;
  }, [isRunning, secondsLeft, subject]);

  useEffect(() => {
    return () => {
      document.title = 'Do at it — Smart Study & Scholar Workspace';
    };
  }, []);

  const selectPreset = (preset: (typeof PRESETS)[number]) => {
    setIsRunning(false);
    setIsFinished(false);
    setSelectedPreset(preset);
    setTotalSeconds(preset.minutes * 60);
    setSecondsLeft(preset.minutes * 60);
    elapsedThisMinuteRef.current = 0;
  };

  const handleReset = () => {
    setIsRunning(false);
    setIsFinished(false);
    setSecondsLeft(totalSeconds);
    elapsedThisMinuteRef.current = 0;
  };

  const handleQuickLogSession = () => {
    setIsRunning(false);
    setIsFinished(true);
    if (localSound) playCompletionChime();
    onLogStudyMinutes(selectedPreset.minutes, true);
    setSessionLoggedMinutes((m) => m + selectedPreset.minutes);
  };

  const formatted = formatTimerSeconds(secondsLeft);
  const progress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
      <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 border-b border-slate-200/70 dark:border-sky-500/20">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Focus Study Timer
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Minutes studied automatically sync to your Scholar Profile and Leaderboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLocalSound((s) => !s)}
            aria-label={localSound ? 'Mute completion chime' : 'Enable completion chime'}
            className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-sky-500/25 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-2 self-start cursor-pointer"
          >
            {localSound ? <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            {localSound ? 'Chime On' : 'Muted'}
          </button>
        </div>

        {/* Presets & Subject */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:inline-flex gap-1 p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10" role="group" aria-label="Timer presets">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedPreset.id === p.id
                    ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                }`}
              >
                {p.label} ({p.minutes}m)
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="focus-subject" className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Subject:
            </label>
            <select
              id="focus-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="min-h-[40px] flex-1 sm:flex-initial bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Circular Timer Ring */}
        <div className="my-5 sm:my-10 flex flex-col items-center justify-center">
          <div className="relative w-44 h-44 min-[360px]:w-52 min-[360px]:h-52 sm:w-64 sm:h-64 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 256 256" aria-hidden="true">
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke={themeMode === 'dark' ? '#1e293b' : '#dbeafe'}
                strokeWidth="10"
              />
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke={themeMode === 'dark' ? '#38bdf8' : '#0284c7'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{subject}</span>
              <div
                data-testid="timer-display"
                className="text-4xl sm:text-6xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight mt-1"
              >
                {formatted.minutes}:{formatted.seconds}
              </div>
              <span className="text-xs text-slate-400 dark:text-slate-400 mt-1">
                {isFinished ? 'Session Complete' : isRunning ? 'Focusing' : 'Ready'}
              </span>
            </div>
          </div>

          {isFinished && (
            <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 rounded-xl px-4 py-2">
              <CheckCircle2 className="w-4 h-4" />
              Focus session completed and logged to your profile.
            </div>
          )}

          {/* Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset timer"
              className="w-12 h-12 rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsFinished(false);
                setIsRunning((r) => !r);
              }}
              className={`min-h-[48px] px-7 py-3 rounded-2xl text-sm font-semibold text-white inline-flex items-center gap-2.5 shadow-sm shadow-sky-600/20 transition-colors cursor-pointer ${
                isRunning ? 'bg-rose-600 hover:bg-rose-500' : 'bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isRunning ? 'Pause' : 'Start Focus'}
            </button>

            <button
              type="button"
              onClick={handleQuickLogSession}
              className="min-h-[48px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              Complete &amp; Log
            </button>
          </div>
        </div>

        {/* Footer Totals */}
        <div className="pt-5 sm:pt-6 border-t border-slate-200/70 dark:border-sky-500/20 grid grid-cols-3 gap-2 sm:gap-4 text-center">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Logged Today</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {sessionLoggedMinutes} min
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">All-Time Focus</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {totalStudyMinutes} min
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Sessions</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {sessionsCompleted}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
