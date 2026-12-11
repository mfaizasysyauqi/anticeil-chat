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
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_8px_rgba(255,255,255,0.7)]"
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
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_8px_rgba(6,182,212,0.9)]"
          >
            <defs>
              <linearGradient id="synthGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
            </defs>
            <path d={ANTICEIL_LOGO_PATH} fill="url(#synthGrad)" fillRule="evenodd" />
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
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-sm">
            <defs>
              <linearGradient id="holoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="50%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <path d={ANTICEIL_LOGO_PATH} fill="url(#holoGrad)" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'gamer':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#0d1117] border border-emerald-500/50 shadow-md',
            rounded,
            className,
          )}
        >
          {/* Neon Headset frame arc */}
          <div className="absolute top-1 inset-x-2 h-4 border-t-2 border-emerald-400 rounded-t-full pointer-events-none drop-shadow-[0_0_4px_#34d399]" />
          <div className="absolute top-3 left-1 size-2 rounded-full bg-emerald-400 drop-shadow-[0_0_4px_#34d399]" />
          <div className="absolute top-3 right-1 size-2 rounded-full bg-emerald-400 drop-shadow-[0_0_4px_#34d399]" />
          <svg
            viewBox="0 0 516 756"
            className="w-[58%] h-[58%] select-none relative z-10 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#a7f3d0" fillRule="evenodd" />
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
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_8px_rgba(245,158,11,0.9)]"
          >
            <defs>
              <linearGradient id="magmaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>
            <path d={ANTICEIL_LOGO_PATH} fill="url(#magmaGrad)" fillRule="evenodd" />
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

    case 'pride':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-red-500 via-yellow-400 via-emerald-500 to-violet-600 shadow-md',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-md">
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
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
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-sm">
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'pirate':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#451a03] border border-[#78350f] shadow-sm',
            rounded,
            className,
          )}
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, #291002, #291002 6px, #451a03 7px, #451a03 14px)',
          }}
        >
          {/* Eyepatch strap on logo */}
          <div className="absolute top-[38%] left-1 right-1 h-0.5 bg-black rotate-[-15deg] pointer-events-none z-20" />
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-md">
            <path d={ANTICEIL_LOGO_PATH} fill="#fef3c7" fillRule="evenodd" />
          </svg>
        </div>
      );

    default:
      return null;
  }
}
