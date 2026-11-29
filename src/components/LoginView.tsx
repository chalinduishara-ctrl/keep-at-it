import React, { useState } from 'react';
import { BookOpen, Lock, Moon, ShieldCheck, Sun, Users } from 'lucide-react';
import type { ThemeMode } from '../types/edux';
import { LiveAnimatedBook } from './LiveAnimatedBook';

interface LoginViewProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onGoogleLogin: () => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  themeMode,
  onToggleTheme,
  onGoogleLogin,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const isDark = themeMode === 'dark';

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
    <div className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 text-slate-900 dark:text-slate-100">
      <LiveAnimatedBook accent="sky" themeMode={themeMode} />

      <div className="fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl glass-surface text-sky-700 dark:text-sky-300 inline-flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <main className="relative z-10 w-full max-w-md">
        <div className="glass-surface-strong rounded-2xl sm:rounded-3xl p-6 sm:p-10 space-y-5 sm:space-y-7">
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/35 text-sky-700 dark:text-sky-300 shadow-sm mx-auto">
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Edu<span className="text-sky-600 dark:text-sky-400">X</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in with Google to sync your O/L &amp; A/L notes, study schedule, focus minutes, and peer groups across every device.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/50 border border-sky-100 dark:border-white/10">
              <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 mx-auto mb-1" />
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">Verified Auth</p>
            </div>
            <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/50 border border-sky-100 dark:border-white/10">
              <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400 mx-auto mb-1" />
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">Cloud Sync</p>
            </div>
            <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/50 border border-sky-100 dark:border-white/10">
              <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 mx-auto mb-1" />
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">Study Squads</p>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-2xl px-4 py-3 text-left"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleLoginClick}
            className="w-full py-3.5 px-5 rounded-2xl bg-white dark:bg-slate-900/90 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200 dark:border-white/15 shadow-sm flex items-center justify-center gap-3 text-sm font-bold text-slate-900 dark:text-white transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 w-full">
            <Lock className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>Protected by Google OAuth &amp; strict per-user access rules</span>
          </p>
        </div>
      </main>
    </div>
  );
};
