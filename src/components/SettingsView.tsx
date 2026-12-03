import React, { useState } from 'react';
import { Bell, Check, Eye, Moon, Palette, Shield, Sliders, Sun } from 'lucide-react';
import type { AccentTheme, AppSettings, ThemeMode } from '../types/edux';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentTheme; label: string; dot: string }> = [
  { id: 'sky', label: 'Sky Blue', dot: 'bg-sky-600 dark:bg-sky-400' },
  { id: 'indigo', label: 'Royal Indigo', dot: 'bg-indigo-600 dark:bg-indigo-400' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-600 dark:bg-emerald-400' },
  { id: 'rose', label: 'Rose Coral', dot: 'bg-rose-600 dark:bg-rose-400' },
];

const THEME_MODES: Array<{
  id: ThemeMode;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Light Glass', subtitle: 'Soft sky-blue & crisp white daylight surface', icon: Sun },
  { id: 'dark', label: 'Dark Glass', subtitle: 'Midnight sapphire glass for night study', icon: Moon },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
}) => {
  const [savedToast, setSavedToast] = useState(false);

  const flashSaved = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1500);
  };

  const toggle = (key: keyof Pick<AppSettings, 'compactMode' | 'soundEffects' | 'publicProfile' | 'showOnlineStatus' | 'autoSave'>) => {
    onUpdateSettings({ [key]: !settings[key] });
    flashSaved();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
      <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-200/70 dark:border-sky-500/20">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Workspace Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Preferences apply immediately across your glass workspace and animated book theme.
            </p>
          </div>
          {savedToast && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              Preferences saved
            </span>
          )}
        </div>

        {/* Light / Dark Appearance Mode */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            {settings.themeMode === 'dark' ? (
              <Moon className="w-4 h-4 text-sky-400" />
            ) : (
              <Sun className="w-4 h-4 text-sky-600" />
            )}
            Appearance Mode
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Appearance mode">
            {THEME_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = settings.themeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    onUpdateSettings({ themeMode: mode.id });
                    flashSaved();
                  }}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-100/85 dark:bg-sky-500/15 border-sky-500 dark:border-sky-400 shadow-sm'
                      : 'bg-sky-50/70 dark:bg-slate-900/65 border-sky-200/80 dark:border-sky-500/20 hover:bg-sky-100/70 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 dark:border-sky-400 text-white'
                        : 'bg-sky-50 dark:bg-slate-800 border-sky-200 dark:border-slate-700 text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{mode.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{mode.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Accent Theme for Live Book & Highlights */}
        <section className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-sky-500/20">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Palette className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Animated Book &amp; Accent Tint
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onUpdateSettings({ accentColor: opt.id });
                  flashSaved();
                }}
                className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  settings.accentColor === opt.id
                    ? 'bg-sky-100/85 dark:bg-sky-500/15 border-sky-500 dark:border-sky-400 shadow-sm'
                    : 'bg-sky-50/70 dark:bg-slate-900/65 border-sky-200/80 dark:border-sky-500/20 hover:bg-sky-100/70 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className={`w-4 h-4 rounded-full shrink-0 ${opt.dot}`} />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{opt.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Interactive Toggles */}
        <section className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-sky-500/20">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Interface &amp; Behaviour
          </h2>

          <div className="divide-y divide-sky-200/60 dark:divide-slate-700/60 bg-sky-50/70 dark:bg-slate-900/55 border border-sky-200/80 dark:border-sky-500/20 rounded-2xl">
            <SettingToggleRow
              icon={<Eye className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
              title="Compact Layout Density"
              description="Tighter spacing across cards and study tables"
              checked={settings.compactMode}
              onChange={() => toggle('compactMode')}
            />
            <SettingToggleRow
              icon={<Bell className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
              title="Focus Timer Completion Chime"
              description="Play a gentle acoustic tone when study sessions finish"
              checked={settings.soundEffects}
              onChange={() => toggle('soundEffects')}
            />
            <SettingToggleRow
              icon={<Shield className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
              title="Public Scholar Profile"
              description="Allow peers in the Study Community to view your academic stream"
              checked={settings.publicProfile}
              onChange={() => toggle('publicProfile')}
            />
            <SettingToggleRow
              icon={<Shield className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
              title="Show Online Status"
              description="Display active presence indicator in Messages"
              checked={settings.showOnlineStatus}
              onChange={() => toggle('showOnlineStatus')}
            />
          </div>
        </section>

        <div className="pt-4 border-t border-slate-200/70 dark:border-sky-500/20 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onResetSettings();
              flashSaved();
            }}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Restore Default Preferences
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingToggleRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  icon,
  title,
  description,
  checked,
  onChange,
}) => (
  <div className="p-4 flex items-center justify-between gap-4">
    <div className="flex items-start gap-3">
      <div className="mt-0.5 w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={onChange}
      className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
        checked ? 'bg-sky-600 dark:bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
