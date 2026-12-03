import React, { useEffect, useState } from 'react';
import { AlertCircle, Download, Lock, Moon, Smartphone, Sun } from 'lucide-react';
import { fetchAppReleaseStatus, getAppReleaseDownloadUrl } from '../lib/apiClient';
import type { AppReleaseInfo, ThemeMode } from '../types/edux';
import { BookAssemblyAnimation } from './BookAssemblyAnimation';

interface LoginViewProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onGoogleLogin: () => Promise<void>;
}

function formatApkSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}

const WORKSPACE_CHAPTERS = [
  {
    num: '01.',
    title: 'O/L & A/L Notes & Past Papers',
    detail: 'Structured syllabus summaries, formulas, and shared uploads',
  },
  {
    num: '02.',
    title: 'Focus Timer & Weekly Timetable',
    detail: 'Track study sprints and daily subject blocks in real time',
  },
  {
    num: '03.',
    title: 'Scholar Squads & Direct Chat',
    detail: 'Collaborate with verified peers across study groups',
  },
] as const;

export const LoginView: React.FC<LoginViewProps> = ({
  themeMode,
  onToggleTheme,
  onGoogleLogin,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [appRelease, setAppRelease] = useState<AppReleaseInfo | null>(null);
  const isDark = themeMode === 'dark';

  useEffect(() => {
    let active = true;
    void fetchAppReleaseStatus()
      .then((res) => {
        if (active && res.available && res.release) {
          setAppRelease(res.release);
        }
      })
      .catch(() => {
        // Silent fallback on login page if release endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoginClick = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      await onGoogleLogin();
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code ?? '';
      const message = error instanceof Error ? error.message : String(error);
      if (code === 'auth/popup-blocked') {
        setErrorMessage('Browser popups are blocked. Please allow popups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Sign-in was cancelled before completing.');
      } else if (message.includes('Database is closing')) {
        setErrorMessage('Browser storage is resetting. Please refresh the page and try again.');
      } else {
        setErrorMessage(message || 'Unable to sign in with Google right now. Please try again.');
      }
      setLoading(false);
    }
  };

  return (
    <div
      className="h-full w-full overflow-y-auto overflow-x-hidden relative text-slate-900 dark:text-slate-100 transition-colors duration-300"
      style={{
        background: isDark
          ? 'linear-gradient(155deg, #040914 0%, #071225 52%, #0b1b35 100%)'
          : '#ffffff',
      }}
    >
      {/* Subtle Studio Ambient Blooms & Drafting Dot Grid */}
      <div
        aria-hidden="true"
        className="fixed -top-32 left-[-8%] w-[640px] h-[640px] rounded-full pointer-events-none"
        style={{
          opacity: isDark ? 0.85 : 0.52,
          background: isDark
            ? 'radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, rgba(14, 165, 233, 0.05) 42%, transparent 70%)'
            : 'radial-gradient(circle, rgba(125, 211, 252, 0.32) 0%, rgba(186, 230, 253, 0.14) 45%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          opacity: isDark ? 0.24 : 0.45,
          backgroundImage: isDark
            ? 'radial-gradient(#38bdf8 1.05px, transparent 1.05px)'
            : 'radial-gradient(#38bdf8 1.35px, transparent 1.35px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Full-Screen Book Assembly Modal While Signing In */}
      {loading && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 backdrop-blur-md transition-opacity overflow-y-auto"
          style={{
            background: isDark ? 'rgba(4, 9, 20, 0.86)' : 'rgba(255, 255, 255, 0.84)',
          }}
        >
          <div className="glass-surface-strong rounded-3xl p-4 sm:p-10 max-w-lg w-full max-h-[90dvh] overflow-y-auto custom-scrollbar shadow-2xl">
            <BookAssemblyAnimation
              variant="loader"
              themeMode={themeMode}
              title="Connecting to Google..."
              subtitle="Binding your personal study book and syncing your cloud workspace"
            />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="relative z-10 min-h-full max-w-6xl mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 flex flex-col justify-between gap-6 sm:gap-8">
        {/* Clean Minimal Top Bar */}
        <header className="flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Do <span className="text-sky-600 dark:text-sky-400">at it</span>
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] px-3 py-2 rounded-xl glass-surface text-sky-700 dark:text-sky-300 inline-flex items-center gap-2 text-xs font-semibold hover:scale-[1.03] transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </header>

        {/* Two-Zone Editorial Study Stage */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto py-2">
          {/* Left Zone: Interactive Page-by-Page Assembling Book Stage */}
          <section
            aria-label="Study Book Assembly Preview"
            className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left space-y-5"
          >
            <div className="space-y-3 max-w-xl">
              <p className="text-xs sm:text-sm font-medium text-sky-700 dark:text-sky-300 tracking-wide">
                G.C.E. O/L &amp; A/L Scholar Workspace · Cloud Sync
              </p>
              <h1 className="text-3xl sm:text-4xl xl:text-[2.65rem] font-extrabold tracking-tight leading-[1.14] text-slate-900 dark:text-white text-balance">
                Every syllabus note, bound in one study volume.
              </h1>
            </div>

            <div className="w-full pt-1 flex justify-center lg:justify-start">
              <BookAssemblyAnimation
                variant="hero"
                themeMode={themeMode}
                showReplay
              />
            </div>
          </section>

          {/* Right Zone: Clean High-Contrast Sign-In Deck */}
          <section
            aria-label="Sign in to Do at it"
            className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none"
          >
            <div className="glass-surface-strong rounded-3xl p-5 sm:p-9 space-y-5 sm:space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Open your workspace
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Continue with your verified Google account to load your personal timetable, focus progress, and peer study rooms.
                </p>
              </div>

              {/* Clean Editorial Index (No cards-within-cards or pills) */}
              <div className="divide-y divide-slate-200/80 dark:divide-white/10 border-y border-slate-200/80 dark:border-white/10">
                {WORKSPACE_CHAPTERS.map((chapter) => (
                  <div key={chapter.num} className="py-3.5 flex items-baseline gap-3">
                    <span className="font-mono tabular-nums text-xs font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                      {chapter.num}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {chapter.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {chapter.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 rounded-2xl px-4 py-3 text-left"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-300" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleLoginClick}
                className="w-full min-h-[52px] py-3.5 px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 shadow-[0_12px_28px_-8px_rgba(2,132,199,0.45)] flex items-center justify-center gap-3 text-sm font-bold transition-all duration-150 active:scale-[0.99] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                </span>
                <span>Continue with Google</span>
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Protected by Google OAuth · Private per-scholar access</span>
              </p>

              {appRelease && (
                <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        Android App · v{appRelease.version}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                        {formatApkSize(appRelease.sizeBytes)} · APK
                      </p>
                    </div>
                  </div>
                  <a
                    href={getAppReleaseDownloadUrl()}
                    download={appRelease.fileName}
                    className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/90 dark:bg-slate-800/75 hover:bg-sky-50 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Download App</span>
                  </a>
                </div>
              )}
            </div>
          </section>
        </main>

        {/* Quiet Footer */}
        <footer className="text-center sm:text-left text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 pt-2">
          <span>Do at it Academic Workspace</span>
          <span>O/L &amp; A/L Notes · Study Planner · Peer Community</span>
        </footer>
      </div>
    </div>
  );
};
