import React from 'react';
import type { AccentTheme, ThemeMode } from '../types/edux';

interface LiveAnimatedBookProps {
  accent?: AccentTheme;
  themeMode?: ThemeMode;
}

const ACCENT_STROKE: Record<
  AccentTheme,
  { primary: string; darkPrimary: string; soft: string; darkSoft: string; ribbon: string }
> = {
  sky: {
    primary: '#0284c7',
    darkPrimary: '#38bdf8',
    soft: 'rgba(14, 165, 233, 0.14)',
    darkSoft: 'rgba(56, 189, 248, 0.18)',
    ribbon: '#0ea5e9',
  },
  indigo: {
    primary: '#4f46e5',
    darkPrimary: '#818cf8',
    soft: 'rgba(99, 102, 241, 0.14)',
    darkSoft: 'rgba(129, 140, 248, 0.18)',
    ribbon: '#6366f1',
  },
  emerald: {
    primary: '#059669',
    darkPrimary: '#34d399',
    soft: 'rgba(16, 185, 129, 0.14)',
    darkSoft: 'rgba(52, 211, 153, 0.18)',
    ribbon: '#10b981',
  },
  rose: {
    primary: '#e11d48',
    darkPrimary: '#fb7185',
    soft: 'rgba(244, 63, 94, 0.14)',
    darkSoft: 'rgba(251, 113, 133, 0.18)',
    ribbon: '#f43f5e',
  },
};

interface FloatingLeafSpec {
  id: string;
  leafClass: string;
  shadowClass: string;
  frontTitle: string;
  frontPage: string;
  frontFormula: string;
  backTitle: string;
  backPage: string;
  backFormula: string;
  variant: 'calculus' | 'chemistry' | 'optics';
}

const FLOATING_LEAVES: readonly FloatingLeafSpec[] = [
  {
    id: 'leaf-1',
    leafClass: 'book-floating-leaf-1',
    shadowClass: 'leaf-cast-shadow-1',
    frontTitle: 'Calculus · §2.4',
    frontPage: '144',
    frontFormula: '∫ u dv = uv − ∫ v du',
    backTitle: 'Wave Optics · §4.1',
    backPage: '145',
    backFormula: 'λ = v / f · d sinθ = nλ',
    variant: 'calculus',
  },
  {
    id: 'leaf-2',
    leafClass: 'book-floating-leaf-2',
    shadowClass: 'leaf-cast-shadow-2',
    frontTitle: 'Chemistry · Organic',
    frontPage: '146',
    frontFormula: 'Kp = Kc(RT)^Δn',
    backTitle: 'Rotational Motion',
    backPage: '147',
    backFormula: 'τ = I · α · L = Iω',
    variant: 'chemistry',
  },
  {
    id: 'leaf-3',
    leafClass: 'book-floating-leaf-3',
    shadowClass: 'leaf-cast-shadow-3',
    frontTitle: 'Thermodynamics',
    frontPage: '148',
    frontFormula: 'ΔU = Q − W · pV = nRT',
    backTitle: 'Electrostatics · §5.3',
    backPage: '149',
    backFormula: 'E = kQ / r²',
    variant: 'optics',
  },
];

export const LiveAnimatedBook: React.FC<LiveAnimatedBookProps> = ({
  accent = 'sky',
  themeMode = 'light',
}) => {
  const palette = ACCENT_STROKE[accent];
  const isDark = themeMode === 'dark';
  const strokeColor = isDark ? palette.darkPrimary : palette.primary;
  const calloutColor = isDark ? palette.darkSoft : palette.soft;

  return (
    <div
      aria-hidden="true"
      data-testid="live-animated-book"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-300"
      style={{
        background: isDark
          ? 'linear-gradient(150deg, #040914 0%, #081326 48%, #0d1e38 100%)'
          : '#ffffff',
      }}
    >
      {/* Ambient studio blooms — soft sky glow over crisp white daylight canvas */}
      <div
        className="absolute -top-28 right-[-6%] w-[720px] h-[720px] rounded-full blur-3xl"
        style={{
          opacity: isDark ? 0.85 : 0.55,
          background: isDark
            ? `radial-gradient(circle, ${palette.darkSoft} 0%, rgba(14, 165, 233, 0.24) 34%, rgba(79, 70, 229, 0.14) 58%, transparent 75%)`
            : `radial-gradient(circle, rgba(125, 211, 252, 0.30) 0%, rgba(186, 230, 253, 0.16) 44%, rgba(255,255,255,0) 74%)`,
        }}
      />
      <div
        className="absolute -bottom-36 left-[-6%] w-[680px] h-[680px] rounded-full blur-3xl"
        style={{
          opacity: isDark ? 0.8 : 0.5,
          background: isDark
            ? 'radial-gradient(circle, rgba(29, 78, 216, 0.28) 0%, rgba(56, 189, 248, 0.16) 42%, rgba(5, 10, 20, 0) 74%)'
            : 'radial-gradient(circle, rgba(186, 230, 253, 0.36) 0%, rgba(224, 242, 254, 0.18) 45%, rgba(255,255,255,0) 74%)',
        }}
      />

      {/* Fine architectural dot-grid — crisp light-blue dots matching Dark Mode character */}
      <div
        className="absolute inset-0"
        style={{
          opacity: isDark ? 0.24 : 0.45,
          backgroundImage: isDark
            ? 'radial-gradient(#38bdf8 1.05px, transparent 1.05px)'
            : 'radial-gradient(#38bdf8 1.35px, transparent 1.35px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Live 3D Animated Open Book Stage */}
      <div className="book-stage absolute inset-0 flex items-center justify-center md:justify-end md:pr-[7vw] pt-10">
        <div className="book-assembly relative w-[min(90vw,330px)] h-[215px] sm:w-[460px] sm:h-[310px] lg:w-[620px] lg:h-[410px] select-none opacity-95">
          {/* Studio Ground Shadow breathing with hover height */}
          <div
            className="book-ground-shadow absolute -bottom-9 left-1/2 w-[92%] h-14 rounded-full blur-2xl"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse, rgba(56, 189, 248, 0.38) 0%, rgba(2, 6, 23, 0.85) 62%, transparent 82%)'
                : 'radial-gradient(ellipse, rgba(2, 132, 199, 0.22) 0%, rgba(56, 189, 248, 0.08) 55%, transparent 80%)',
            }}
          />

          {/* Hardcover Outer Board */}
          <div
            className={`absolute inset-0 rounded-[22px] border p-[10px] sm:p-[14px] ${
              isDark
                ? 'bg-gradient-to-b from-[#172b4d] via-[#10203b] to-[#0a162b] border-sky-400/55 shadow-[0_28px_75px_-18px_rgba(14,165,233,0.42),0_0_52px_rgba(56,189,248,0.16)]'
                : 'bg-gradient-to-b from-sky-200 via-sky-100 to-blue-200/95 border-sky-300/90 shadow-[0_26px_60px_-18px_rgba(2,132,199,0.24)]'
            }`}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Inner Page Block */}
            <div
              className={`relative w-full h-full rounded-[14px] flex overflow-visible shadow-inner ${
                isDark ? 'bg-[#0b1526] ring-1 ring-sky-400/30' : 'bg-sky-100/90 ring-1 ring-sky-200/90'
              }`}
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Left Static Page Stack */}
              <div
                className={`relative w-1/2 h-full rounded-l-[12px] border-r p-5 sm:p-8 overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-r from-[#0e1d36] via-[#142748] to-[#172c50] border-sky-400/30'
                    : 'bg-gradient-to-r from-sky-100/90 via-[#f4faff] to-white border-sky-200/90'
                }`}
              >
                {/* Stacked Paper Thickness Striations */}
                <div
                  className={`absolute left-0 top-1 bottom-1 w-2.5 ${
                    isDark
                      ? 'bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.18)_0px,rgba(56,189,248,0.18)_1px,transparent_1px,transparent_3px)]'
                      : 'bg-[repeating-linear-gradient(90deg,rgba(14,116,184,0.22)_0px,rgba(14,116,184,0.22)_1px,transparent_1px,transparent_3px)]'
                  }`}
                />

                <div className="space-y-2.5 sm:space-y-3 opacity-90 pl-1.5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[9px] sm:text-[11px] font-mono font-semibold ${
                        isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-700'
                      }`}
                    >
                      Ch. IV · Dynamics
                    </span>
                    <span className={`text-[9px] sm:text-[11px] font-mono font-semibold ${isDark ? 'text-sky-400' : 'text-sky-500'}`}>
                      142
                    </span>
                  </div>
                  <div className={`h-[1px] w-full ${isDark ? 'bg-sky-400/30' : 'bg-sky-200/80'}`} />

                  <svg viewBox="0 0 200 72" className="w-full h-14 sm:h-20 my-1" style={{ filter: isDark ? 'drop-shadow(0 0 5px rgba(56, 189, 248, 0.6))' : 'none' }}>
                    <line x1="10" y1="60" x2="190" y2="60" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" />
                    <line x1="22" y1="10" x2="22" y2="65" stroke={isDark ? '#1e3a5f' : '#bae6fd'} strokeWidth="1" />
                    <path
                      d="M 22 45 Q 60 12, 100 38 T 182 24"
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="2"
                      strokeOpacity="0.95"
                    />
                    <circle cx="100" cy="38" r="3.5" fill={strokeColor} fillOpacity="0.95" />
                    <circle cx="145" cy="40" r="2.5" fill={strokeColor} fillOpacity="0.75" />
                  </svg>

                  <div className="space-y-2 pt-1">
                    <div className={`h-2 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-200/70'}`} />
                    <div className={`h-2 w-[84%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/90'}`} />
                    <div className={`h-2 w-[88%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/90'}`} />
                    <div className={`h-2 w-[65%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                  </div>
                  <div className="hidden sm:block space-y-2 pt-3">
                    <div className={`h-2 w-[90%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/90'}`} />
                    <div className={`h-2 w-[78%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                  </div>
                </div>
              </div>

              {/* Right Static Page Stack (subtle corner flutter beneath airborne sheets) */}
              <div
                className={`relative w-1/2 h-full rounded-r-[12px] p-5 sm:p-8 overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-l from-[#0e1d36] via-[#142748] to-[#172c50]'
                    : 'bg-gradient-to-l from-sky-100/90 via-[#f4faff] to-white'
                }`}
              >
                {/* Stacked Paper Right Thickness Striations */}
                <div
                  className={`absolute right-0 top-1 bottom-1 w-2.5 ${
                    isDark
                      ? 'bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.18)_0px,rgba(56,189,248,0.18)_1px,transparent_1px,transparent_3px)]'
                      : 'bg-[repeating-linear-gradient(90deg,rgba(14,116,184,0.22)_0px,rgba(14,116,184,0.22)_1px,transparent_1px,transparent_3px)]'
                  }`}
                />

                <div className="book-corner-flutter space-y-2.5 sm:space-y-3 opacity-90 pr-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[9px] sm:text-[11px] font-mono font-semibold ${isDark ? 'text-sky-400' : 'text-sky-500'}`}>
                      150
                    </span>
                    <span
                      className={`text-[9px] sm:text-[11px] font-mono font-semibold ${
                        isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-700'
                      }`}
                    >
                      Do at it Notes
                    </span>
                  </div>
                  <div className={`h-[1px] w-full ${isDark ? 'bg-sky-400/35' : 'bg-sky-200/80'}`} />

                  <div className="space-y-2 pt-2">
                    <div className={`h-2.5 w-[68%] rounded ${isDark ? 'bg-sky-300/35' : 'bg-sky-200/85'}`} />
                    <div className={`h-2 w-[94%] rounded ${isDark ? 'bg-sky-300/20' : 'bg-sky-100'}`} />
                    <div className={`h-2 w-[89%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/90'}`} />
                  </div>

                  <div
                    className="my-3 rounded-lg border px-3 py-2 sm:py-3"
                    style={{
                      borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : 'rgba(56, 189, 248, 0.35)',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : calloutColor,
                      boxShadow: isDark ? '0 0 16px rgba(56, 189, 248, 0.12)' : 'none',
                    }}
                  >
                    <div className={`h-2 w-[60%] rounded mb-1.5 ${isDark ? 'bg-sky-300/60' : 'bg-sky-500/40'}`} />
                    <div className={`h-2 w-[45%] rounded ${isDark ? 'bg-sky-300/40' : 'bg-sky-500/25'}`} />
                  </div>

                  <div className="hidden sm:block space-y-2 pt-1">
                    <div className={`h-2 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100/90'}`} />
                    <div className={`h-2 w-[84%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                  </div>
                </div>
              </div>

              {/* Dynamic Airborne Spread Cast Shadows (traveling under flying leaves) */}
              {FLOATING_LEAVES.map((leaf) => (
                <div
                  key={`${leaf.id}-shadow`}
                  className={`leaf-cast-shadow ${leaf.shadowClass} absolute left-1/2 top-1 bottom-1 w-1/3 -translate-x-1/2 rounded-xl pointer-events-none z-10 blur-md`}
                  style={{
                    background: isDark
                      ? 'radial-gradient(ellipse at center, rgba(2, 6, 23, 0.72) 0%, transparent 72%)'
                      : 'radial-gradient(ellipse at center, rgba(14, 116, 184, 0.24) 0%, transparent 72%)',
                  }}
                />
              ))}

              {/* Center Book Spine Channel */}
              <div
                className="absolute left-1/2 top-0 bottom-0 w-10 -translate-x-1/2 pointer-events-none z-20"
                style={{
                  background: isDark
                    ? 'linear-gradient(90deg, rgba(2,6,23,0) 0%, rgba(2,6,23,0.62) 48%, rgba(56,189,248,0.22) 50%, rgba(2,6,23,0.62) 52%, rgba(2,6,23,0) 100%)'
                    : 'linear-gradient(90deg, rgba(14,116,184,0) 0%, rgba(14,116,184,0.14) 48%, rgba(2,132,199,0.22) 50%, rgba(14,116,184,0.12) 52%, rgba(14,116,184,0) 100%)',
                }}
              />

              {/* 3 Staggered Double-Sided Floating & Turning Book Leaves */}
              {FLOATING_LEAVES.map((leaf) => (
                <div
                  key={leaf.id}
                  className={`book-floating-leaf ${leaf.leafClass} absolute right-0 top-0 w-1/2 h-full`}
                >
                  {/* FRONT FACE (Visible during right-half & upward arc 0° -> -90°) */}
                  <div
                    className={`backface-hidden absolute inset-0 rounded-r-[12px] border p-5 sm:p-8 flex flex-col justify-between overflow-hidden ${
                      isDark
                        ? 'bg-gradient-to-r from-[#132544] via-[#183058] to-[#11223f] border-sky-400/45 shadow-[-10px_10px_28px_rgba(2,6,23,0.75),0_0_24px_rgba(56,189,248,0.16)]'
                        : 'bg-gradient-to-r from-[#f0f8ff] via-white to-[#e6f3ff] border-sky-300/80 shadow-[-10px_10px_24px_rgba(2,132,199,0.14)]'
                    }`}
                  >
                    {/* Dynamic curved-paper shadow/light overlay */}
                    <div
                      className="leaf-curl-shade absolute inset-0 pointer-events-none"
                      style={{
                        background: isDark
                          ? 'linear-gradient(90deg, rgba(2,6,23,0.45) 0%, rgba(56,189,248,0.16) 45%, rgba(2,6,23,0.22) 100%)'
                          : 'linear-gradient(90deg, rgba(14,116,184,0.12) 0%, rgba(255,255,255,0.65) 48%, rgba(14,116,184,0.10) 100%)',
                      }}
                    />

                    <div className="relative space-y-2.5 opacity-95">
                      <div className={`flex justify-between text-[9px] sm:text-[10px] font-mono font-semibold ${isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-700'}`}>
                        <span>{leaf.frontTitle}</span>
                        <span>{leaf.frontPage}</span>
                      </div>
                      <div className={`h-[1px] ${isDark ? 'bg-sky-400/35' : 'bg-sky-200/90'}`} />
                      <div className={`h-2.5 w-[72%] rounded mt-2 ${isDark ? 'bg-sky-300/30' : 'bg-sky-200/80'}`} />
                      <div className={`h-2 w-[92%] rounded ${isDark ? 'bg-sky-300/20' : 'bg-sky-100'}`} />
                      <div className={`h-2 w-[84%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/90'}`} />
                      {leaf.variant === 'calculus' && (
                        <svg viewBox="0 0 180 56" className="w-full h-11 sm:h-15 mt-2">
                          <path
                            d="M 10 46 C 45 8, 95 50, 170 12"
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="1.9"
                            strokeDasharray="4 3"
                          />
                          <circle cx="95" cy="31" r="3.2" fill={strokeColor} fillOpacity="0.95" />
                        </svg>
                      )}
                      {leaf.variant === 'chemistry' && (
                        <svg viewBox="0 0 140 58" className="w-full h-11 sm:h-15 mt-2">
                          <polygon
                            points="70,6 96,19 96,43 70,54 44,43 44,19"
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="1.7"
                          />
                          <circle cx="70" cy="30" r="11" fill="none" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="3 2" />
                        </svg>
                      )}
                      {leaf.variant === 'optics' && (
                        <svg viewBox="0 0 180 56" className="w-full h-11 sm:h-15 mt-2">
                          <path
                            d="M 12 28 Q 34 6, 56 28 T 100 28 T 144 28 T 172 28"
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="1.8"
                          />
                        </svg>
                      )}
                    </div>

                    <div className={`relative flex justify-between text-[8px] sm:text-[9px] font-mono border-t pt-1.5 ${isDark ? 'text-sky-300/75 border-sky-400/20' : 'text-sky-700/70 border-sky-200/80'}`}>
                      <span>{leaf.frontFormula}</span>
                      <span>A/L</span>
                    </div>
                  </div>

                  {/* BACK FACE (Visible as leaf flips past -90° and parachutes onto left stack) */}
                  <div
                    className={`backface-hidden absolute inset-0 rounded-l-[12px] border p-5 sm:p-8 flex flex-col justify-between overflow-hidden ${
                      isDark
                        ? 'bg-gradient-to-l from-[#132544] via-[#183058] to-[#11223f] border-sky-400/45 shadow-[10px_10px_28px_rgba(2,6,23,0.75),0_0_24px_rgba(56,189,248,0.16)]'
                        : 'bg-gradient-to-l from-[#f0f8ff] via-white to-[#e6f3ff] border-sky-300/80 shadow-[10px_10px_24px_rgba(2,132,199,0.14)]'
                    }`}
                    style={{ transform: 'rotateY(180deg)' }}
                  >
                    <div
                      className="leaf-curl-shade absolute inset-0 pointer-events-none"
                      style={{
                        background: isDark
                          ? 'linear-gradient(270deg, rgba(2,6,23,0.45) 0%, rgba(56,189,248,0.16) 45%, rgba(2,6,23,0.22) 100%)'
                          : 'linear-gradient(270deg, rgba(14,116,184,0.12) 0%, rgba(255,255,255,0.65) 48%, rgba(14,116,184,0.10) 100%)',
                      }}
                    />

                    <div className="relative space-y-2.5 opacity-95">
                      <div className={`flex justify-between text-[9px] sm:text-[10px] font-mono font-semibold ${isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-700'}`}>
                        <span>{leaf.backPage}</span>
                        <span>{leaf.backTitle}</span>
                      </div>
                      <div className={`h-[1px] ${isDark ? 'bg-sky-400/35' : 'bg-sky-200/90'}`} />
                      <div className={`h-2.5 w-[68%] rounded mt-2 ${isDark ? 'bg-sky-300/30' : 'bg-sky-200/80'}`} />
                      <div className={`h-2 w-[90%] rounded ${isDark ? 'bg-sky-300/20' : 'bg-sky-100'}`} />
                      <div className={`h-2 w-[78%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/90'}`} />
                      <svg viewBox="0 0 180 54" className="w-full h-11 sm:h-15 mt-2">
                        <path
                          d="M 14 44 C 46 40, 74 12, 114 18 C 138 22, 152 10, 166 8 L 166 44 Z"
                          fill={calloutColor}
                        />
                        <path
                          d="M 14 44 C 46 40, 74 12, 114 18 C 138 22, 152 10, 166 8"
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="1.8"
                        />
                      </svg>
                    </div>

                    <div className={`relative flex justify-between text-[8px] sm:text-[9px] font-mono border-t pt-1.5 ${isDark ? 'text-sky-300/75 border-sky-400/20' : 'text-sky-700/70 border-sky-200/80'}`}>
                      <span>O/L · A/L</span>
                      <span>{leaf.backFormula}</span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Woven Bookmark Ribbon */}
              <div
                className="book-ribbon absolute left-1/2 -translate-x-1/2 -bottom-7 sm:-bottom-9 w-3.5 sm:w-4 h-12 sm:h-16 z-40 rounded-b-sm"
                style={{
                  backgroundColor: palette.ribbon,
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                  boxShadow: isDark ? '0 0 14px rgba(56, 189, 248, 0.6)' : '0 3px 8px rgba(14, 116, 184, 0.25)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
