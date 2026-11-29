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
          : 'linear-gradient(150deg, #ffffff 0%, #eff6ff 48%, #e6f2ff 100%)',
      }}
    >
      {/* Ambient luminous studio blooms */}
      <div
        className="absolute -top-28 right-[-6%] w-[760px] h-[760px] rounded-full blur-3xl opacity-85"
        style={{
          background: isDark
            ? `radial-gradient(circle, ${palette.darkSoft} 0%, rgba(14, 165, 233, 0.24) 34%, rgba(79, 70, 229, 0.14) 58%, transparent 75%)`
            : `radial-gradient(circle, ${palette.soft} 0%, rgba(219, 234, 254, 0.45) 38%, rgba(255,255,255,0) 72%)`,
        }}
      />
      <div
        className="absolute -bottom-36 left-[-6%] w-[700px] h-[700px] rounded-full blur-3xl opacity-80"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(29, 78, 216, 0.28) 0%, rgba(56, 189, 248, 0.16) 42%, rgba(5, 10, 20, 0) 74%)'
            : 'radial-gradient(circle, rgba(186, 230, 253, 0.42) 0%, rgba(224, 242, 254, 0.25) 45%, rgba(255,255,255,0) 74%)',
        }}
      />

      {/* Fine architectural dot-grid */}
      <div
        className="absolute inset-0"
        style={{
          opacity: isDark ? 0.22 : 0.42,
          backgroundImage: isDark
            ? 'radial-gradient(#38bdf8 1px, transparent 1px)'
            : 'radial-gradient(#93c5fd 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Live 3D Animated Open Book Stage */}
      <div className="book-stage absolute inset-0 flex items-center justify-center md:justify-end md:pr-[7vw] pt-10">
        <div className="book-assembly relative w-[330px] h-[230px] sm:w-[460px] sm:h-[310px] lg:w-[620px] lg:h-[410px] select-none opacity-95">
          {/* Studio Ground Shadow */}
          <div
            className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-[92%] h-14 rounded-full blur-2xl"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse, rgba(56, 189, 248, 0.36) 0%, rgba(2, 6, 23, 0.85) 62%, transparent 82%)'
                : 'rgba(14, 116, 184, 0.14)',
            }}
          />

          {/* Hardcover Outer Board */}
          <div
            className={`absolute inset-0 rounded-[22px] border p-[10px] sm:p-[14px] ${
              isDark
                ? 'bg-gradient-to-b from-[#172b4d] via-[#10203b] to-[#0a162b] border-sky-400/55 shadow-[0_28px_75px_-18px_rgba(14,165,233,0.42),0_0_52px_rgba(56,189,248,0.16)]'
                : 'bg-gradient-to-b from-sky-100 via-blue-100/95 to-sky-200/90 border-sky-300/80 shadow-[0_24px_55px_-18px_rgba(14,116,184,0.2)]'
            }`}
          >
            {/* Inner Page Block */}
            <div
              className={`relative w-full h-full rounded-[14px] flex overflow-visible shadow-inner ${
                isDark ? 'bg-[#0b1526] ring-1 ring-sky-400/30' : 'bg-sky-50/90'
              }`}
            >
              {/* Left Static Page Stack */}
              <div
                className={`relative w-1/2 h-full rounded-l-[12px] border-r p-5 sm:p-8 overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-r from-[#0e1d36] via-[#142748] to-[#172c50] border-sky-400/30'
                    : 'bg-gradient-to-r from-sky-100/70 via-white to-white border-sky-200/80'
                }`}
              >
                <div
                  className={`absolute left-0 top-1 bottom-1 w-2 ${
                    isDark
                      ? 'bg-gradient-to-r from-sky-950/80 to-transparent'
                      : 'bg-gradient-to-r from-sky-200/80 to-transparent'
                  }`}
                />

                {/* Left Page Editorial Content */}
                <div className="space-y-2.5 sm:space-y-3 opacity-90">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[9px] sm:text-[11px] font-mono tracking-widest uppercase font-semibold ${
                        isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-600/75'
                      }`}
                    >
                      Ch. IV · Dynamics
                    </span>
                    <span className={`text-[9px] sm:text-[11px] font-mono font-semibold ${isDark ? 'text-sky-400' : 'text-sky-400'}`}>
                      142
                    </span>
                  </div>
                  <div className={`h-[1px] w-full ${isDark ? 'bg-sky-400/30' : 'bg-sky-200/70'}`} />

                  {/* Fine geometric wave / orbital diagram */}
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
                    <div className={`h-2 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100'}`} />
                    <div className={`h-2 w-[84%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[88%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[65%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/70'}`} />
                  </div>
                  <div className="hidden sm:block space-y-2 pt-3">
                    <div className={`h-2 w-[90%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[78%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/70'}`} />
                    <div className={`h-2 w-[85%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/70'}`} />
                  </div>
                </div>
              </div>

              {/* Right Static Page Stack */}
              <div
                className={`relative w-1/2 h-full rounded-r-[12px] p-5 sm:p-8 overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-l from-[#0e1d36] via-[#142748] to-[#172c50]'
                    : 'bg-gradient-to-l from-sky-100/70 via-white to-white'
                }`}
              >
                <div
                  className={`absolute right-0 top-1 bottom-1 w-2 ${
                    isDark
                      ? 'bg-gradient-to-l from-sky-950/80 to-transparent'
                      : 'bg-gradient-to-l from-sky-200/80 to-transparent'
                  }`}
                />

                <div className="space-y-2.5 sm:space-y-3 opacity-90">
                  <div className="flex items-center justify-between">
                    <span className={`text-[9px] sm:text-[11px] font-mono font-semibold ${isDark ? 'text-sky-400' : 'text-sky-400'}`}>
                      143
                    </span>
                    <span
                      className={`text-[9px] sm:text-[11px] font-mono tracking-widest uppercase font-semibold ${
                        isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-600/75'
                      }`}
                    >
                      EduX Notes
                    </span>
                  </div>
                  <div className={`h-[1px] w-full ${isDark ? 'bg-sky-400/35' : 'bg-sky-200/70'}`} />

                  <div className="space-y-2 pt-2">
                    <div className={`h-2.5 w-[68%] rounded ${isDark ? 'bg-sky-300/35' : 'bg-sky-200/75'}`} />
                    <div className={`h-2 w-[94%] rounded ${isDark ? 'bg-sky-300/20' : 'bg-sky-100/90'}`} />
                    <div className={`h-2 w-[89%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[80%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/80'}`} />
                  </div>

                  {/* Formula callout box sketch */}
                  <div
                    className="my-3 rounded-lg border px-3 py-2 sm:py-3"
                    style={{
                      borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : calloutColor,
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : calloutColor,
                      boxShadow: isDark ? '0 0 16px rgba(56, 189, 248, 0.12)' : 'none',
                    }}
                  >
                    <div className={`h-2 w-[60%] rounded mb-1.5 ${isDark ? 'bg-sky-300/60' : 'bg-sky-400/35'}`} />
                    <div className={`h-2 w-[45%] rounded ${isDark ? 'bg-sky-300/40' : 'bg-sky-400/25'}`} />
                  </div>

                  <div className="hidden sm:block space-y-2 pt-1">
                    <div className={`h-2 w-[92%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100/85'}`} />
                    <div className={`h-2 w-[84%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/75'}`} />
                    <div className={`h-2 w-[72%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/70'}`} />
                  </div>
                </div>
              </div>

              {/* Center Book Spine Shadow */}
              <div
                className="absolute left-1/2 top-0 bottom-0 w-10 -translate-x-1/2 pointer-events-none z-20"
                style={{
                  background: isDark
                    ? 'linear-gradient(90deg, rgba(2,6,23,0) 0%, rgba(2,6,23,0.55) 48%, rgba(56,189,248,0.2) 50%, rgba(2,6,23,0.55) 52%, rgba(2,6,23,0) 100%)'
                    : 'linear-gradient(90deg, rgba(14,116,184,0) 0%, rgba(14,116,184,0.10) 48%, rgba(14,116,184,0.16) 50%, rgba(14,116,184,0.09) 52%, rgba(14,116,184,0) 100%)',
                }}
              />

              {/* Animated Turning Leaf 1 */}
              <div
                className={`book-turning-leaf absolute right-0 top-0 w-1/2 h-full rounded-r-[12px] border p-5 sm:p-8 z-30 backface-hidden ${
                  isDark
                    ? 'bg-gradient-to-r from-[#122444] via-[#162b4f] to-[#0f1f3b] border-sky-400/45 shadow-[-8px_8px_28px_rgba(2,6,23,0.75),0_0_24px_rgba(56,189,248,0.18)]'
                    : 'bg-gradient-to-r from-[#f8fbff] via-white to-[#eff6ff] border-sky-200/90 shadow-[-8px_8px_24px_rgba(14,116,184,0.10)]'
                }`}
              >
                <div className="space-y-2.5 opacity-90">
                  <div className={`flex justify-between text-[9px] font-mono font-semibold ${isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-500'}`}>
                    <span>Calculus · §2.4</span>
                    <span>144</span>
                  </div>
                  <div className={`h-[1px] ${isDark ? 'bg-sky-400/35' : 'bg-sky-200/80'}`} />
                  <div className={`h-2.5 w-[72%] rounded mt-2 ${isDark ? 'bg-sky-300/30' : 'bg-sky-200/70'}`} />
                  <div className={`h-2 w-[94%] rounded ${isDark ? 'bg-sky-300/20' : 'bg-sky-100/85'}`} />
                  <div className={`h-2 w-[88%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/80'}`} />
                  <div className={`h-2 w-[76%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/75'}`} />
                  <svg viewBox="0 0 180 60" className="w-full h-12 sm:h-16 mt-2" style={{ filter: isDark ? 'drop-shadow(0 0 4px rgba(56, 189, 248, 0.65))' : 'none' }}>
                    <path
                      d="M 10 50 C 45 10, 95 55, 170 14"
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                    <circle cx="95" cy="34" r="3.2" fill={strokeColor} fillOpacity="0.9" />
                  </svg>
                  <div className="hidden sm:block space-y-2">
                    <div className={`h-2 w-[90%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[68%] rounded ${isDark ? 'bg-sky-300/15' : 'bg-sky-100/70'}`} />
                  </div>
                </div>
              </div>

              {/* Animated Turning Leaf 2 (staggered loop) */}
              <div
                className={`book-turning-leaf-delayed absolute right-0 top-0 w-1/2 h-full rounded-r-[12px] border p-5 sm:p-8 z-25 backface-hidden ${
                  isDark
                    ? 'bg-gradient-to-r from-[#122444] via-[#162b4f] to-[#0f1f3b] border-sky-400/45 shadow-[-8px_8px_28px_rgba(2,6,23,0.75),0_0_24px_rgba(56,189,248,0.18)]'
                    : 'bg-gradient-to-r from-[#f8fbff] via-white to-[#eff6ff] border-sky-200/90 shadow-[-8px_8px_24px_rgba(14,116,184,0.10)]'
                }`}
              >
                <div className="space-y-2.5 opacity-90">
                  <div className={`flex justify-between text-[9px] font-mono font-semibold ${isDark ? 'text-sky-300 dark-text-glow' : 'text-sky-500'}`}>
                    <span>Chemistry · Organic</span>
                    <span>146</span>
                  </div>
                  <div className={`h-[1px] ${isDark ? 'bg-sky-400/30' : 'bg-sky-200/80'}`} />
                  <div className={`h-2.5 w-[64%] rounded mt-2 ${isDark ? 'bg-sky-400/25' : 'bg-sky-200/70'}`} />
                  <div className={`h-2 w-[90%] rounded ${isDark ? 'bg-sky-400/15' : 'bg-sky-100/85'}`} />
                  <div className={`h-2 w-[85%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                  <div className={`h-2 w-[79%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/75'}`} />
                  <div className="hidden sm:block space-y-2 pt-4">
                    <div className={`h-2 w-[88%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/80'}`} />
                    <div className={`h-2 w-[74%] rounded ${isDark ? 'bg-sky-400/10' : 'bg-sky-100/70'}`} />
                  </div>
                </div>
              </div>

              {/* Woven Bookmark Ribbon */}
              <div
                className="book-ribbon absolute left-1/2 -translate-x-1/2 -bottom-7 sm:-bottom-9 w-3.5 sm:w-4 h-12 sm:h-16 z-40 rounded-b-sm"
                style={{
                  backgroundColor: palette.ribbon,
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                  boxShadow: isDark ? '0 0 14px rgba(56, 189, 248, 0.6)' : '0 2px 6px rgba(14, 116, 184, 0.2)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
