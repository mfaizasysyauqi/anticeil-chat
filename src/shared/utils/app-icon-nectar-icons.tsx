import { ANTICEIL_LOGO_PATH } from '@/shared/ui/anticeil-logo';
import { cn } from '@/shared/utils';
import type { ReactElement } from 'react';

export function renderNectarAppIcon(
  iconId: string,
  rounded: string,
  className?: string,
): ReactElement | null {
  switch (iconId) {
    case 'vice_city':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#831843] via-[#db2777] to-[#ea580c] border border-pink-400/50 shadow-md',
            rounded,
            className,
          )}
        >
          {/* Palm tree silhouettes on sides */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" viewBox="0 0 100 100">
            <path d="M10,100 Q15,70 12,50 Q10,35 15,25 Q18,30 20,40 Q25,30 30,35 Q25,45 20,55 Q22,75 25,100 Z" fill="#000000" />
            <path d="M90,100 Q85,75 88,60 Q90,45 84,35 Q82,40 80,48 Q75,38 70,42 Q75,52 80,62 Q78,80 75,100 Z" fill="#000000" />
          </svg>
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'synthwave':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#2e0854] via-[#701a75] to-[#f97316] border border-cyan-400/40 shadow-[0_0_12px_rgba(236,72,153,0.3)]',
            rounded,
            className,
          )}
        >
          {/* Wireframe Grid Floor at Bottom */}
          <div
            className="absolute bottom-0 inset-x-0 h-4 pointer-events-none opacity-50"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(6,182,212,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(6,182,212,0.6) 1px, transparent 1px)',
              backgroundSize: '6px 3px',
              perspective: '40px',
              transform: 'rotateX(45deg)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_8px_rgba(15,23,42,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'cyberpunk':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#facc15] border-2 border-black shadow-md',
            rounded,
            className,
          )}
        >
          {/* High-voltage hazard caution stripes */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage: 'repeating-linear-gradient(45deg, #000, #000 6px, transparent 6px, transparent 12px)',
            }}
          />
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-md">
            <path d={ANTICEIL_LOGO_PATH} fill="#09090b" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'galaxy':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#0b032d] via-[#1e084a] to-[#4c0519] border border-purple-500/40 shadow-sm',
            rounded,
            className,
          )}
        >
          {/* Stars */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-80" viewBox="0 0 100 100">
            <circle cx="15" cy="20" r="1.5" fill="#ffffff" />
            <circle cx="85" cy="25" r="1" fill="#67e8f9" />
            <circle cx="30" cy="75" r="1.2" fill="#ffffff" />
            <circle cx="75" cy="80" r="1.8" fill="#f472b6" />
            <circle cx="50" cy="15" r="0.8" fill="#ffffff" />
          </svg>
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_8px_rgba(192,132,252,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#e9d5ff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'holo':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-tr from-slate-300 via-indigo-200 to-rose-200 border border-white/60 shadow-md',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-[0_1px_2px_rgba(255,255,255,0.6)]">
            <path d={ANTICEIL_LOGO_PATH} fill="#0f172a" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'gamer':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#0a0412] border border-fuchsia-500/50 shadow-[0_0_14px_rgba(217,70,239,0.35)]',
            rounded,
            className,
          )}
        >
          <div
            className="absolute inset-x-0 bottom-0 h-2/5 pointer-events-none opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(34,211,238,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.55) 1px, transparent 1px)',
              backgroundSize: '10px 8px',
              transform: 'perspective(60px) rotateX(48deg)',
              transformOrigin: 'bottom',
            }}
          />
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_30%,rgba(217,70,239,0.35)_0%,transparent_60%)]" />
          <div className="absolute top-1 inset-x-2 h-4 rounded-t-full border-t-2 border-fuchsia-400 pointer-events-none drop-shadow-[0_0_5px_#e879f9]" />
          <div className="absolute top-3 left-1 size-2 rounded-full bg-fuchsia-400 drop-shadow-[0_0_5px_#e879f9]" />
          <div className="absolute top-3 right-1 size-2 rounded-full bg-fuchsia-400 drop-shadow-[0_0_5px_#e879f9]" />
          <svg
            viewBox="0 0 516 756"
            className="w-[58%] h-[58%] select-none relative z-10 drop-shadow-[0_0_10px_rgba(34,211,238,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#cffafe" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'matrix':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-black border border-emerald-600/60 shadow-md',
            rounded,
            className,
          )}
        >
          {/* Vertical Matrix Code Traces */}
          <div
            className="absolute inset-0 pointer-events-none opacity-40"
            style={{
              backgroundImage: 'repeating-linear-gradient(90deg, rgba(16,185,129,0.2) 0px, transparent 4px, transparent 10px)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_10px_rgba(16,185,129,1)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#10b981" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'magma':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#450a0a] via-[#7f1d1d] to-[#c2410c] border border-amber-500/50 shadow-md',
            rounded,
            className,
          )}
        >
          {/* Embers */}
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_bottom,rgba(245,158,11,0.4)_0%,transparent_70%)]" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fef3c7" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'swirl':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-violet-900 via-fuchsia-800 to-indigo-950 border border-purple-400/40 shadow-sm',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-md">
            <path d={ANTICEIL_LOGO_PATH} fill="#f5d0fe" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'cotton_candy':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-tr from-sky-300 via-purple-300 to-pink-300 border border-white/40 shadow-sm',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-[0_1px_2px_rgba(255,255,255,0.6)]">
            <path d={ANTICEIL_LOGO_PATH} fill="#1e1b4b" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'pirate':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#0d1b2a] border border-amber-500/40 shadow-md',
            rounded,
            className,
          )}
        >
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,rgba(245,158,11,0.22)_0%,transparent_65%)]" />
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-60" viewBox="0 0 60 60">
            <circle cx="30" cy="30" r="17" fill="none" stroke="#fbbf24" strokeWidth="0.5" strokeDasharray="2 3" />
            <path d="M30,11 L33,27 L30,30 L27,27 Z" fill="#fbbf24" />
            <path d="M30,49 L33,33 L30,30 L27,33 Z" fill="#f59e0b" opacity="0.6" />
            <path d="M11,30 L27,33 L30,30 L27,27 Z" fill="#f59e0b" opacity="0.6" />
            <path d="M49,30 L33,27 L30,30 L33,33 Z" fill="#fbbf24" />
          </svg>
          <svg
            viewBox="0 0 516 756"
            className="w-[58%] h-[58%] select-none relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fde68a" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'aurora':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#020617] border border-emerald-400/40 shadow-[0_0_14px_rgba(52,211,153,0.25)]',
            rounded,
            className,
          )}
        >
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(52,211,153,0.45)_0%,transparent_55%)]" />
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_bottom_right,rgba(167,139,250,0.4)_0%,transparent_60%)]" />
          <div className="absolute inset-x-0 top-0 h-1/2 pointer-events-none opacity-40 bg-[linear-gradient(115deg,transparent_20%,rgba(110,231,183,0.7)_35%,transparent_50%,rgba(196,181,253,0.6)_65%,transparent_80%)] blur-sm" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_12px_rgba(110,231,183,0.8)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#d1fae5" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'neon_rose':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#1a0216] border border-pink-500/60 shadow-[0_0_14px_rgba(236,72,153,0.35)]',
            rounded,
            className,
          )}
        >
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,rgba(236,72,153,0.35)_0%,transparent_65%)]" />
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent 0 3px, rgba(251,113,133,0.6) 3px 4px)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_12px_rgba(251,113,133,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fda4af" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'terminal':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#1a1206] border border-amber-500/40 shadow-[0_0_12px_rgba(251,191,36,0.2)]',
            rounded,
            className,
          )}
        >
          <div
            className="absolute inset-0 pointer-events-none opacity-30"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(251,191,36,0.35) 3px)',
            }}
          />
          <span className="absolute left-2 bottom-1.5 font-mono text-3xs text-amber-400/70 pointer-events-none">
            {">_"}
          </span>
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fbbf24" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'frost':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#e0f2fe] via-[#bae6fd] to-[#7dd3fc] border border-white/70 shadow-sm',
            rounded,
            className,
          )}
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" viewBox="0 0 60 60">
            <path d="M10,0 L10,20 M4,6 L16,14 M16,6 L4,14" stroke="#0c4a6e" strokeWidth="0.6" />
            <path d="M50,40 L50,60 M44,46 L56,54 M56,46 L44,54" stroke="#0c4a6e" strokeWidth="0.6" />
            <path d="M48,2 L48,16 M42,6 L54,12 M54,6 L42,12" stroke="#0c4a6e" strokeWidth="0.5" />
          </svg>
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_1px_3px_rgba(255,255,255,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#0c4a6e" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'lunar':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#0b0f1a] border border-slate-500/40 shadow-md',
            rounded,
            className,
          )}
        >
          <div className="absolute -top-1/4 -right-1/4 size-2/3 rounded-full bg-slate-200/10 pointer-events-none" />
          <div className="absolute top-[12%] right-[16%] size-1 rounded-full bg-slate-300/40 pointer-events-none" />
          <div className="absolute top-[26%] right-[30%] size-1.5 rounded-full bg-slate-300/20 pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_8px_rgba(226,232,240,0.5)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#e2e8f0" fillRule="evenodd" />
          </svg>
        </div>
      );

    default:
      return null;
  }
}
