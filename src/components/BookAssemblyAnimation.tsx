import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ThemeMode } from '../types/edux';

interface BookAssemblyAnimationProps {
  themeMode?: ThemeMode;
  variant?: 'hero' | 'loader';
  title?: string;
  subtitle?: string;
  showReplay?: boolean;
}

const ASSEMBLY_STEPS = [
  { code: '01', total: '05', label: 'Opening hardcover spine & binding boards' },
  { code: '02', total: '05', label: 'Setting Mechanics & Calculus foundation folios' },
  { code: '03', total: '05', label: 'Binding Chemistry & Wave Optics leaves' },
  { code: '04', total: '05', label: 'Layering Biology & Organic syllabus notes' },
  { code: '05', total: '05', label: 'Setting silk bookmark · Volume ready' },
] as const;

const CYCLE_MS = 8500;

export const BookAssemblyAnimation: React.FC<BookAssemblyAnimationProps> = ({
  themeMode = 'light',
  variant = 'loader',
  title,
  subtitle,
  showReplay = false,
}) => {
  const isDark = themeMode === 'dark';
  const [stepIndex, setStepIndex] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    let start: number | null = null;
    let rafId = 0;
    const tick = (now: number) => {
      if (start === null) {
        start = now;
      }
      const rawElapsed = Math.max(0, now - start);
      const elapsed = rawElapsed % CYCLE_MS;
      const nextIndex = Math.max(
        0,
        Math.min(
          ASSEMBLY_STEPS.length - 1,
          Math.floor((elapsed / CYCLE_MS) * ASSEMBLY_STEPS.length),
        ),
      );
      setStepIndex((prev) => (prev === nextIndex ? prev : nextIndex));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [cycleKey]);

  const handleReplay = () => {
    setCycleKey((prev) => prev + 1);
  };

  const safeStepIndex = Math.max(0, Math.min(ASSEMBLY_STEPS.length - 1, stepIndex));
  const currentStep = ASSEMBLY_STEPS[safeStepIndex] ?? ASSEMBLY_STEPS[0];
  const progressPercent = ((safeStepIndex + 1) / ASSEMBLY_STEPS.length) * 100;

  const stageDimensions =
    variant === 'hero'
      ? 'w-[min(100%,300px)] h-[190px] sm:w-[450px] sm:h-[295px] xl:w-[530px] xl:h-[345px]'
      : 'w-[min(100%,280px)] h-[180px] sm:w-[370px] sm:h-[245px]';

  return (
    <div
      data-testid="book-assembly-animation"
      role={variant === 'loader' ? 'status' : undefined}
      aria-live={variant === 'loader' ? 'polite' : undefined}
      className="flex flex-col items-center justify-center select-none w-full"
    >
      {/* 3D Architectural Book Assembly Stage */}
      <div className={`book-assemble-stage relative ${stageDimensions} my-3 sm:my-5`}>
        {/* Soft Architectural Ground Shadow */}
        <div
          aria-hidden="true"
          className="book-ground-shadow absolute -bottom-7 left-1/2 w-[92%] h-14 rounded-full pointer-events-none"
          style={{
            background: isDark
              ? 'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.24) 0%, rgba(2, 6, 23, 0.65) 45%, transparent 72%)'
              : 'radial-gradient(ellipse at center, rgba(2, 132, 199, 0.20) 0%, rgba(56, 189, 248, 0.08) 48%, transparent 72%)',
          }}
        />

        {/* Animated 3D Book Volume (remounted via cycleKey on replay) */}
        <div
          key={cycleKey}
          className="book-assemble-body relative w-full h-full"
        >
          {/* Hardcover Outer Binding Board */}
          <div
            className={`absolute inset-0 rounded-[20px] border p-2.5 sm:p-3.5 transition-colors ${
              isDark
                ? 'bg-gradient-to-b from-[#172b4d] via-[#10203a] to-[#0b1629] border-sky-400/40 shadow-[0_26px_64px_-16px_rgba(2,6,23,0.92),0_0_32px_rgba(56,189,248,0.12)]'
                : 'bg-gradient-to-b from-sky-200 via-sky-100 to-blue-200 border-sky-300/95 shadow-[0_24px_56px_-16px_rgba(2,132,199,0.22)]'
            }`}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Outer Cover Rim Lines (Tactile hardcover edge) */}
            <div
              className={`relative w-full h-full rounded-[13px] flex overflow-visible ${
                isDark ? 'bg-[#091223] ring-1 ring-sky-400/20' : 'bg-sky-100/90 ring-1 ring-sky-200/90'
              }`}
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Left Static Tray Base */}
              <div
                className={`w-1/2 h-full rounded-l-[12px] border-r ${
                  isDark
                    ? 'bg-[#0c192f] border-sky-400/20'
                    : 'bg-sky-50/90 border-sky-200/80'
                }`}
              />
              {/* Right Static Tray Base */}
              <div
                className={`w-1/2 h-full rounded-r-[12px] ${
                  isDark ? 'bg-[#0c192f]' : 'bg-sky-50/90'
                }`}
              />

              {/* ========================================================== */}
              {/* LAYER 1: FOUNDATION FOLIO LEFT (Mechanics · P. 101)       */}
              {/* ========================================================== */}
              <div
                className={`book-folio-left absolute left-0 top-0 w-1/2 h-full rounded-l-[12px] border-r p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-r from-[#0e1d36] via-[#132544] to-[#172c50] border-sky-400/25 text-sky-100'
                    : 'bg-gradient-to-r from-sky-100/85 via-white to-white border-sky-200 text-slate-800'
                }`}
              >
                {/* Stacked Paper Left Edge */}
                <div
                  className={`absolute left-0 top-1 bottom-1 w-2 ${
                    isDark
                      ? 'bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.12)_0px,rgba(56,189,248,0.12)_1px,transparent_1px,transparent_3px)]'
                      : 'bg-[repeating-linear-gradient(90deg,rgba(14,116,184,0.22)_0px,rgba(14,116,184,0.22)_1px,transparent_1px,transparent_3px)]'
                  }`}
                />
                <div className="space-y-2 sm:space-y-2.5 pl-1.5">
                  <div className="flex items-center justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                    <span className="font-semibold text-sky-700 dark:text-sky-300">
                      01. Mechanics
                    </span>
                    <span className="text-slate-400">101</span>
                  </div>
                  <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />

                  {/* Vector Force & Motion Diagram */}
                  <svg viewBox="0 0 180 62" className="w-full h-11 sm:h-16">
                    <line x1="8" y1="52" x2="172" y2="52" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" />
                    <line x1="18" y1="8" x2="18" y2="56" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" />
                    <path
                      d="M 18 46 Q 58 8, 96 34 T 166 18"
                      fill="none"
                      stroke={isDark ? '#38bdf8' : '#0284c7'}
                      strokeWidth="1.8"
                    />
                    <circle cx="96" cy="34" r="3" fill={isDark ? '#38bdf8' : '#0284c7'} />
                    <line x1="96" y1="34" x2="132" y2="34" stroke={isDark ? '#7dd3fc' : '#0ea5e9'} strokeWidth="1.2" strokeDasharray="3 2" />
                  </svg>

                  <div className="space-y-1.5">
                    <div className={`h-1.5 w-[88%] rounded ${isDark ? 'bg-sky-400/20' : 'bg-sky-200/75'}`} />
                    <div className={`h-1.5 w-[72%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                    <div className={`h-1.5 w-[80%] rounded hidden sm:block ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                  </div>
                </div>

                <div className="pl-1.5 flex items-center justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 dark:text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                  <span>F = dp/dt</span>
                  <span className="tabular-nums">Ch. 01</span>
                </div>
              </div>

              {/* ========================================================== */}
              {/* LAYER 2: FOUNDATION FOLIO RIGHT (Calculus · P. 102)       */}
              {/* ========================================================== */}
              <div
                className={`book-folio-right absolute right-0 top-0 w-1/2 h-full rounded-r-[12px] p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-l from-[#0e1d36] via-[#132544] to-[#172c50] text-sky-100'
                    : 'bg-gradient-to-l from-sky-100/85 via-white to-white text-slate-800'
                }`}
              >
                {/* Stacked Paper Right Edge */}
                <div
                  className={`absolute right-0 top-1 bottom-1 w-2 ${
                    isDark
                      ? 'bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.12)_0px,rgba(56,189,248,0.12)_1px,transparent_1px,transparent_3px)]'
                      : 'bg-[repeating-linear-gradient(90deg,rgba(14,116,184,0.22)_0px,rgba(14,116,184,0.22)_1px,transparent_1px,transparent_3px)]'
                  }`}
                />
                <div className="space-y-2 sm:space-y-2.5 pr-1.5">
                  <div className="flex items-center justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                    <span className="text-slate-400">102</span>
                    <span className="font-semibold text-sky-700 dark:text-sky-300">
                      02. Calculus
                    </span>
                  </div>
                  <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />

                  <div className="space-y-1.5 pt-0.5">
                    <div className={`h-2 w-[66%] rounded ${isDark ? 'bg-sky-300/25' : 'bg-sky-100'}`} />
                    <div className={`h-1.5 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100/90'}`} />
                    <div className={`h-1.5 w-[80%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100/80'}`} />
                  </div>

                  {/* Integral Area Shade Diagram */}
                  <svg viewBox="0 0 180 54" className="w-full h-10 sm:h-14">
                    <path
                      d="M 16 46 C 48 44, 72 14, 114 20 C 138 24, 152 12, 166 10 L 166 46 Z"
                      fill={isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(14, 165, 233, 0.14)'}
                    />
                    <path
                      d="M 16 46 C 48 44, 72 14, 114 20 C 138 24, 152 12, 166 10"
                      fill="none"
                      stroke={isDark ? '#38bdf8' : '#0284c7'}
                      strokeWidth="1.6"
                    />
                    <line x1="12" y1="46" x2="170" y2="46" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" />
                  </svg>
                </div>

                <div className="pr-1.5 flex items-center justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 dark:text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                  <span>∫ u dv = uv − ∫ v du</span>
                  <span className="tabular-nums">Ch. 02</span>
                </div>
              </div>

              {/* Central Book Spine Channel */}
              <div
                aria-hidden="true"
                className="absolute left-1/2 top-0 bottom-0 w-7 -translate-x-1/2 pointer-events-none z-20"
                style={{
                  background: isDark
                    ? 'linear-gradient(90deg, transparent 0%, rgba(2,6,23,0.7) 48%, rgba(56,189,248,0.22) 50%, rgba(2,6,23,0.7) 52%, transparent 100%)'
                    : 'linear-gradient(90deg, transparent 0%, rgba(14,116,184,0.12) 48%, rgba(2,132,199,0.22) 50%, rgba(14,116,184,0.12) 52%, transparent 100%)',
                }}
              />

              {/* ========================================================== */}
              {/* LEAF 1: DUAL-SIDED FLOATING PAGE TURNING RIGHT -> LEFT     */}
              {/* Front: Organic Chemistry -> Back: Wave Optics              */}
              {/* ========================================================== */}
              <div className="book-assemble-leaf book-assemble-leaf-1 absolute right-0 top-0 w-1/2 h-full z-[25]">
                {/* Front Face (Right-facing as it arrives) */}
                <div
                  className={`backface-hidden absolute inset-0 rounded-r-[12px] border p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                    isDark
                      ? 'bg-gradient-to-r from-[#132544] to-[#1a335c] border-sky-400/40 text-sky-100 shadow-[-8px_8px_24px_rgba(2,6,23,0.75)]'
                      : 'bg-gradient-to-r from-[#f0f8ff] via-white to-[#e6f3ff] border-sky-300/85 text-slate-800 shadow-[-8px_8px_22px_rgba(2,132,199,0.14)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                      <span className="text-slate-400">103</span>
                      <span className="font-semibold text-sky-700 dark:text-sky-300">03. Chemistry</span>
                    </div>
                    <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />
                    {/* Benzene Hexagonal Ring Graphic */}
                    <svg viewBox="0 0 120 64" className="w-full h-11 sm:h-16">
                      <polygon
                        points="60,8 84,21 84,45 60,58 36,45 36,21"
                        fill="none"
                        stroke={isDark ? '#38bdf8' : '#0284c7'}
                        strokeWidth="1.6"
                      />
                      <circle cx="60" cy="33" r="11" fill="none" stroke={isDark ? '#7dd3fc' : '#0ea5e9'} strokeWidth="1.2" strokeDasharray="3 2" />
                    </svg>
                    <div className={`h-1.5 w-[82%] rounded ${isDark ? 'bg-sky-400/20' : 'bg-sky-200/75'}`} />
                    <div className={`h-1.5 w-[64%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                  </div>
                  <div className="flex justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                    <span>Kp = Kc(RT)^Δn</span>
                    <span>A/L</span>
                  </div>
                </div>

                {/* Back Face (Visible once folded onto Left Stack) */}
                <div
                  className={`backface-hidden absolute inset-0 rounded-l-[12px] border p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                    isDark
                      ? 'bg-gradient-to-l from-[#132544] to-[#1a335c] border-sky-400/40 text-sky-100 shadow-[8px_8px_24px_rgba(2,6,23,0.75)]'
                      : 'bg-gradient-to-l from-[#f0f8ff] via-white to-[#e6f3ff] border-sky-300/85 text-slate-800 shadow-[8px_8px_22px_rgba(2,132,199,0.14)]'
                  }`}
                  style={{ transform: 'rotateY(180deg)' }}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                      <span className="font-semibold text-sky-700 dark:text-sky-300">04. Wave Optics</span>
                      <span className="text-slate-400">104</span>
                    </div>
                    <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />
                    <svg viewBox="0 0 180 56" className="w-full h-11 sm:h-15">
                      <path
                        d="M 10 28 Q 30 6, 50 28 T 90 28 T 130 28 T 170 28"
                        fill="none"
                        stroke={isDark ? '#38bdf8' : '#0284c7'}
                        strokeWidth="1.8"
                      />
                      <line x1="10" y1="28" x2="170" y2="28" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" strokeDasharray="3 3" />
                    </svg>
                    <div className={`h-1.5 w-[86%] rounded ${isDark ? 'bg-sky-400/20' : 'bg-sky-200/75'}`} />
                    <div className={`h-1.5 w-[70%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                  </div>
                  <div className="flex justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                    <span>λ = v / f</span>
                    <span>Ch. 04</span>
                  </div>
                </div>
              </div>

              {/* ========================================================== */}
              {/* LEAF 2: DUAL-SIDED PAGE TURNING FROM RIGHT TO LEFT         */}
              {/* Front: Thermodynamics -> Back: Rotational Inertia          */}
              {/* ========================================================== */}
              <div className="book-assemble-leaf book-assemble-leaf-2 absolute right-0 top-0 w-1/2 h-full z-30">
                <div
                  className={`backface-hidden absolute inset-0 rounded-r-[12px] border p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                    isDark
                      ? 'bg-gradient-to-r from-[#15294c] to-[#1e3966] border-sky-400/45 text-sky-100 shadow-[-8px_8px_24px_rgba(2,6,23,0.75)]'
                      : 'bg-gradient-to-r from-white via-[#f5faff] to-[#e6f3ff] border-sky-300/85 text-slate-800 shadow-[-8px_8px_22px_rgba(2,132,199,0.14)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                      <span className="text-slate-400">105</span>
                      <span className="font-semibold text-sky-700 dark:text-sky-300">05. Thermo</span>
                    </div>
                    <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />
                    <div className={`h-2 w-[70%] rounded mt-1 ${isDark ? 'bg-sky-300/25' : 'bg-sky-100'}`} />
                    <div className={`h-1.5 w-[90%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-200/75'}`} />
                    <div className={`h-1.5 w-[76%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                    <div className={`h-1.5 w-[84%] rounded hidden sm:block ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                  </div>
                  <div className="flex justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                    <span>ΔU = Q − W</span>
                    <span>Ch. 05</span>
                  </div>
                </div>

                <div
                  className={`backface-hidden absolute inset-0 rounded-l-[12px] border p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                    isDark
                      ? 'bg-gradient-to-l from-[#15294c] to-[#1e3966] border-sky-400/45 text-sky-100 shadow-[8px_8px_24px_rgba(2,6,23,0.75)]'
                      : 'bg-gradient-to-l from-white via-[#f5faff] to-[#e6f3ff] border-sky-300/85 text-slate-800 shadow-[8px_8px_22px_rgba(2,132,199,0.14)]'
                  }`}
                  style={{ transform: 'rotateY(180deg)' }}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                      <span className="font-semibold text-sky-700 dark:text-sky-300">06. Dynamics</span>
                      <span className="text-slate-400">106</span>
                    </div>
                    <div className={`h-[1px] ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/80'}`} />
                    <svg viewBox="0 0 160 56" className="w-full h-11 sm:h-15">
                      <circle cx="80" cy="28" r="18" fill="none" stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth="1.6" />
                      <circle cx="80" cy="28" r="4" fill={isDark ? '#7dd3fc' : '#0ea5e9'} />
                      <line x1="80" y1="28" x2="98" y2="28" stroke={isDark ? '#7dd3fc' : '#0284c7'} strokeWidth="1.3" />
                    </svg>
                    <div className={`h-1.5 w-[85%] rounded ${isDark ? 'bg-sky-400/20' : 'bg-sky-200/75'}`} />
                    <div className={`h-1.5 w-[68%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                  </div>
                  <div className="flex justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 border-t border-sky-200/70 dark:border-sky-400/15 pt-1.5">
                    <span>τ = I · α</span>
                    <span>Ch. 06</span>
                  </div>
                </div>
              </div>

              {/* ========================================================== */}
              {/* LEAF 3: TOP RIGHT FINISHING PAGE (Biology & Study Notes)   */}
              {/* ========================================================== */}
              <div className="book-assemble-leaf book-assemble-leaf-3 absolute right-0 top-0 w-1/2 h-full z-[28]">
                <div
                  className={`backface-hidden absolute inset-0 rounded-r-[12px] border p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden ${
                    isDark
                      ? 'bg-gradient-to-r from-[#162b50] to-[#213e70] border-sky-400/50 text-sky-100 shadow-[-8px_8px_24px_rgba(2,6,23,0.8)]'
                      : 'bg-gradient-to-r from-[#f0f8ff] via-white to-[#e6f3ff] border-sky-300/90 text-slate-800 shadow-[-8px_8px_22px_rgba(2,132,199,0.16)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between text-[8px] sm:text-[10px] font-mono tabular-nums">
                      <span className="text-slate-400">107</span>
                      <span className="font-semibold text-sky-700 dark:text-sky-300">07. Do at it Notes</span>
                    </div>
                    <div className={`h-[1px] ${isDark ? 'bg-sky-400/30' : 'bg-slate-200'}`} />

                    <div className="space-y-1.5 pt-0.5">
                      <div className={`h-2 w-[74%] rounded ${isDark ? 'bg-sky-300/30' : 'bg-sky-100'}`} />
                      <div className={`h-1.5 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-slate-200'}`} />
                      <div className={`h-1.5 w-[84%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-slate-100'}`} />
                    </div>

                    {/* Clean Formula Highlight Box */}
                    <div
                      className={`rounded-lg border px-2.5 py-2 my-1 ${
                        isDark
                          ? 'bg-sky-500/10 border-sky-400/30'
                          : 'bg-sky-50/90 border-sky-200'
                      }`}
                    >
                      <div className="text-[8px] sm:text-[10px] font-mono font-semibold text-sky-700 dark:text-sky-300">
                        E = mc² · pV = nRT
                      </div>
                      <div className={`h-1.5 w-[60%] rounded mt-1 ${isDark ? 'bg-sky-300/25' : 'bg-sky-200/80'}`} />
                    </div>

                    <div className="hidden sm:block space-y-1.5">
                      <div className={`h-1.5 w-[88%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-slate-100'}`} />
                      <div className={`h-1.5 w-[70%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-slate-100'}`} />
                    </div>
                  </div>
                  <div className="flex justify-between text-[7px] sm:text-[9px] font-mono text-slate-400 border-t border-slate-200/70 dark:border-sky-400/15 pt-1.5">
                    <span>O/L · A/L Bound</span>
                    <span className="tabular-nums">Ch. 07</span>
                  </div>
                </div>
              </div>

              {/* ========================================================== */}
              {/* SILK BOOKMARK RIBBON                                       */}
              {/* ========================================================== */}
              <div
                aria-hidden="true"
                className="book-ribbon-settle absolute left-1/2 -translate-x-1/2 -bottom-6 sm:-bottom-8 w-3.5 sm:w-4 h-11 sm:h-14 z-40 rounded-b-sm bg-sky-600 dark:bg-sky-400 shadow-md"
                style={{
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Title & Subtitle (used in full-screen loaders) */}
      {(Boolean(title) || Boolean(subtitle)) && (
        <div className="mt-7 sm:mt-8 text-center max-w-md space-y-1.5">
          {title && (
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Clean Architectural Progress Track & Step Index (No Pills, No Pulsing Dots) */}
      <div className="mt-6 sm:mt-7 w-full max-w-md space-y-2.5 px-2">
        <div className="h-[2px] w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-300 shrink-0">
              {currentStep.code} / {currentStep.total}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="truncate">{currentStep.label}</span>
          </div>

          {showReplay && (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-sky-100 whitespace-nowrap shrink-0 min-h-[36px] px-2 -mr-2 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
