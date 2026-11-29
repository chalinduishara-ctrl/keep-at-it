import React, { useState } from 'react';
import { BookOpen, Check, GraduationCap, Sparkles } from 'lucide-react';
import {
  AL_STREAM_OPTIONS,
  AL_SUBJECTS,
  DEFAULT_OL_SUBJECT_IDS,
  OL_SUBJECTS,
} from '../data/seedData';
import type { StudyLevel, UserProfile } from '../types/edux';

interface StudentOnboardingModalProps {
  profile: UserProfile;
  onComplete: (payload: {
    age: number;
    studyLevel: StudyLevel;
    stream: string;
    selectedSubjects: string[];
  }) => Promise<void>;
}

const QUICK_AGES = [15, 16, 17, 18, 19, 20];

export const StudentOnboardingModal: React.FC<StudentOnboardingModalProps> = ({
  profile,
  onComplete,
}) => {
  const [age, setAge] = useState<number>(profile.age ?? 18);
  const [studyLevel, setStudyLevel] = useState<StudyLevel>(profile.studyLevel ?? 'al');
  const [alStream, setAlStream] = useState<string>(
    AL_STREAM_OPTIONS.some((s) => s.label === profile.stream)
      ? profile.stream
      : AL_STREAM_OPTIONS[0].label
  );
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(() => {
    if (profile.selectedSubjects && profile.selectedSubjects.length > 0) {
      return profile.selectedSubjects;
    }
    return AL_STREAM_OPTIONS[0].defaultSubjectIds;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSelectLevel = (nextLevel: StudyLevel) => {
    setStudyLevel(nextLevel);
    setError('');
    if (nextLevel === 'ol') {
      setSelectedSubjects(DEFAULT_OL_SUBJECT_IDS);
    } else {
      const matched = AL_STREAM_OPTIONS.find((s) => s.label === alStream) ?? AL_STREAM_OPTIONS[0];
      setAlStream(matched.label);
      setSelectedSubjects(matched.defaultSubjectIds);
    }
  };

  const handleSelectAlStream = (streamLabel: string) => {
    setAlStream(streamLabel);
    setError('');
    const preset = AL_STREAM_OPTIONS.find((s) => s.label === streamLabel);
    if (preset) {
      setSelectedSubjects(preset.defaultSubjectIds);
    }
  };

  const toggleSubject = (subjectId: string) => {
    setError('');
    setSelectedSubjects((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : prev.length >= 12
          ? prev
          : [...prev, subjectId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(age) || age < 10 || age > 60) {
      setError('Please enter a valid age between 10 and 60.');
      return;
    }
    if (selectedSubjects.length === 0) {
      setError('Please select at least one subject to personalize your workspace.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onComplete({
        age: Math.round(age),
        studyLevel,
        stream: studyLevel === 'ol' ? 'G.C.E. O/L' : alStream,
        selectedSubjects,
      });
    } catch {
      setError('Could not save your study profile. Please try again.');
      setSaving(false);
    }
  };

  const subjectPool = studyLevel === 'ol' ? OL_SUBJECTS : AL_SUBJECTS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 dark:bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="glass-surface-strong w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
        </div>

        <div className="px-5 pt-3 pb-4 sm:p-6 border-b border-sky-200/70 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="onboarding-title"
                className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight"
              >
                Personalize Your Study Workspace
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Hi {profile.displayName.split(' ')[0]}, tell us your exam &amp; subjects so EduX organizes everything for you.
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 space-y-5">
          {/* 1. Age */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="onboard-age" className="text-sm font-bold text-slate-900 dark:text-white">
                1. Your Age
              </label>
              <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-300">
                {age} years
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_AGES.map((presetAge) => (
                <button
                  key={presetAge}
                  type="button"
                  onClick={() => setAge(presetAge)}
                  className={`min-h-[40px] min-w-[44px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    age === presetAge
                      ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 border-sky-600 dark:border-sky-400'
                      : 'bg-white/85 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-sky-200/80 dark:border-white/10 hover:bg-sky-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {presetAge}
                </button>
              ))}
              <input
                id="onboard-age"
                type="number"
                min={10}
                max={60}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                aria-label="Enter your age"
                className="w-20 min-h-[40px] bg-white dark:bg-slate-900/90 border border-sky-200 dark:border-white/15 rounded-xl px-3 py-1.5 text-base sm:text-sm font-mono font-semibold text-slate-900 dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </section>

          {/* 2. Exam Level */}
          <section className="space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">2. Current Exam Level</p>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Exam level">
              <button
                type="button"
                role="radio"
                aria-checked={studyLevel === 'ol'}
                onClick={() => handleSelectLevel('ol')}
                className={`min-h-[68px] p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  studyLevel === 'ol'
                    ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 dark:border-sky-400 text-white dark:text-slate-950 shadow-sm'
                    : 'bg-white/85 dark:bg-slate-800/55 border-sky-200/80 dark:border-white/10 text-slate-900 dark:text-white hover:bg-sky-50 dark:hover:bg-slate-800'
                }`}
              >
                <p className="text-sm font-extrabold">G.C.E. O/L</p>
                <p className={`text-xs mt-0.5 ${studyLevel === 'ol' ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'}`}>
                  Ordinary Level (Gr. 10–11)
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={studyLevel === 'al'}
                onClick={() => handleSelectLevel('al')}
                className={`min-h-[68px] p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  studyLevel === 'al'
                    ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 dark:border-sky-400 text-white dark:text-slate-950 shadow-sm'
                    : 'bg-white/85 dark:bg-slate-800/55 border-sky-200/80 dark:border-white/10 text-slate-900 dark:text-white hover:bg-sky-50 dark:hover:bg-slate-800'
                }`}
              >
                <p className="text-sm font-extrabold">G.C.E. A/L</p>
                <p className={`text-xs mt-0.5 ${studyLevel === 'al' ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'}`}>
                  Advanced Level (Gr. 12–13)
                </p>
              </button>
            </div>
          </section>

          {/* 3A. A/L Stream Selection */}
          {studyLevel === 'al' && (
            <section className="space-y-2.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">3. Choose Your A/L Stream</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {AL_STREAM_OPTIONS.map((streamOpt) => {
                  const active = alStream === streamOpt.label;
                  return (
                    <button
                      key={streamOpt.id}
                      type="button"
                      onClick={() => handleSelectAlStream(streamOpt.label)}
                      className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/20 border-sky-500 dark:border-sky-400 text-sky-900 dark:text-white'
                          : 'bg-white/85 dark:bg-slate-800/50 border-sky-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:bg-sky-50/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold truncate">{streamOpt.label.replace('A/L ', '')}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {streamOpt.description}
                        </p>
                      </div>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3B / 4. Subject Selection */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                {studyLevel === 'ol' ? '3. Select Your O/L Subjects' : '4. Confirm Your A/L Subjects'}
              </p>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {selectedSubjects.length} selected
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {subjectPool.map((sub) => {
                const picked = selectedSubjects.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => toggleSubject(sub.id)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      picked
                        ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 dark:border-sky-400 text-white dark:text-slate-950 font-semibold'
                        : 'bg-white/85 dark:bg-slate-800/50 border-sky-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-xs sm:text-sm truncate">{sub.name}</span>
                    {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
        </div>

        <div className="px-5 py-4 sm:px-6 border-t border-sky-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-900/75 shrink-0">
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-sky-600/20 cursor-pointer active:scale-[0.99] transition-all disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {saving ? 'Saving Your Study Profile...' : 'Save & Enter Workspace'}
          </button>
        </div>
      </form>
    </div>
  );
};
