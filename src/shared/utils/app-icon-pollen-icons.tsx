import { ANTICEIL_LOGO_PATH } from '@/shared/ui/anticeil-logo';
import { cn } from '@/shared/utils';
import type { ReactElement } from 'react';

export function renderPollenAppIcon(
  iconId: string,
  rounded: string,
  className?: string,
): ReactElement | null {
  switch (iconId) {
    case 'blurple':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#5865F2] shadow-sm',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-sm">
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'monochrome':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-card border border-border shadow-sm',
            rounded,
            className,
          )}
        >
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none">
            <path d={ANTICEIL_LOGO_PATH} fill="var(--foreground)" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'stealth':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-surface-elevated border border-border shadow-inner',
            rounded,
            className,
          )}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--foreground) 6%, transparent) 1px, transparent 1px)',
            backgroundSize: '4px 4px',
          }}
        >
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none drop-shadow-[0_2px_4px_var(--scrim)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#cbd5e1" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'manga':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-black border border-white/20 shadow-md',
            rounded,
            className,
          )}
        >
          {/* Radial Manga Speed Lines */}
          <svg
            className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
            viewBox="0 0 100 100"
          >
            <polygon points="50,50 0,0 20,0" fill="#ffffff" opacity="0.3" />
            <polygon points="50,50 40,0 60,0" fill="#ffffff" opacity="0.35" />
            <polygon points="50,50 80,0 100,0" fill="#ffffff" opacity="0.3" />
            <polygon points="50,50 100,20 100,40" fill="#ffffff" opacity="0.35" />
            <polygon points="50,50 100,60 100,80" fill="#ffffff" opacity="0.3" />
            <polygon points="50,50 100,100 80,100" fill="#ffffff" opacity="0.35" />
            <polygon points="50,50 60,100 40,100" fill="#ffffff" opacity="0.3" />
            <polygon points="50,50 20,100 0,100" fill="#ffffff" opacity="0.35" />
            <polygon points="50,50 0,80 0,60" fill="#ffffff" opacity="0.3" />
            <polygon points="50,50 0,40 0,20" fill="#ffffff" opacity="0.35" />
          </svg>
          <div className="absolute inset-0 bg-radial from-black/65 via-black/25 to-transparent pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'crt':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#041208] border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.2)]',
            rounded,
            className,
          )}
        >
          {/* Phosphor CRT Scanlines */}
          <div
            className="absolute inset-0 pointer-events-none opacity-40"
            style={{
              backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(16, 185, 129, 0.4) 3px)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_6px_rgba(34,197,94,0.8)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#4ade80" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'camo':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#283618] border border-[#606c38] shadow-sm',
            rounded,
            className,
          )}
        >
          {/* Military Camouflage Patches */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-70" viewBox="0 0 60 60">
            <path d="M0,0 Q15,25 35,10 Q50,0 60,15 L60,0 Z" fill="#606c38" />
            <path d="M10,40 Q25,20 45,35 Q60,50 50,60 L20,60 Z" fill="#3a4f27" />
            <path d="M35,15 Q55,25 40,45 Q20,35 35,15 Z" fill="#785934" />
          </svg>
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-sm">
            <path d={ANTICEIL_LOGO_PATH} fill="#d9f99d" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'sakura':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-[#831843] via-[#be185d] to-[#9d174d] border border-pink-300/60 shadow-sm',
            rounded,
            className,
          )}
        >
          {/* Sakura Petals */}
          <span className="absolute top-1 left-1.5 text-3xs opacity-80 pointer-events-none">🌸</span>
          <span className="absolute bottom-1 right-1.5 text-3xs opacity-80 pointer-events-none">🌸</span>
          <svg viewBox="0 0 516 756" className="w-[62%] h-[62%] select-none drop-shadow-[0_2px_6px_rgba(80,7,36,0.85)] relative z-10">
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'ocean':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#0c4a6e] via-[#0369a1] to-[#164e63] border border-cyan-300/40 shadow-md',
            rounded,
            className,
          )}
        >
          <div
            className="absolute inset-x-0 bottom-0 h-1/3 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(224,242,254,0.7) 0 1px, transparent 1px 7px)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_2px_8px_rgba(8,47,73,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#e0f2fe" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'sunset':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-b from-[#f97316] via-[#db2777] to-[#4c1d95] border border-orange-300/50 shadow-md',
            rounded,
            className,
          )}
        >
          <div className="absolute left-1/2 top-[58%] size-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200/30 blur-md pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-[#2e1065]/80 to-transparent pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_2px_8px_rgba(67,20,7,0.85)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fff7ed" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'forest':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-[#14532d] via-[#166534] to-[#052e16] border border-lime-500/30 shadow-md',
            rounded,
            className,
          )}
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-30" viewBox="0 0 60 60">
            <path d="M8,60 Q14,40 10,24 Q8,14 12,4 Q16,16 16,28 Q18,44 14,60 Z" fill="#86efac" />
            <path d="M46,60 Q40,38 44,20 Q46,10 42,2 Q38,14 38,26 Q36,44 40,60 Z" fill="#4ade80" />
            <path d="M28,60 Q24,44 27,30 Q29,20 26,12 Q23,24 23,34 Q22,48 25,60 Z" fill="#bbf7d0" />
          </svg>
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_2px_6px_rgba(2,44,20,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#dcfce7" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'noir':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-neutral-950 border border-neutral-700 shadow-md',
            rounded,
            className,
          )}
        >
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.18]"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.9) 0.5px, transparent 0.5px)',
              backgroundSize: '3px 3px',
            }}
          />
          <div className="absolute inset-0 bg-radial from-transparent via-black/30 to-black/80 pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_0_10px_rgba(255,255,255,0.35)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#fafafa" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'paper':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#f4efe4] border border-[#d6cbb3] shadow-sm',
            rounded,
            className,
          )}
        >
          <div
            className="absolute inset-0 pointer-events-none opacity-40"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent 0 9px, rgba(120,113,108,0.25) 9px 10px)',
            }}
          />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] relative z-10 select-none drop-shadow-[0_1px_2px_rgba(68,64,60,0.45)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#292524" fillRule="evenodd" />
          </svg>
        </div>
      );

    default:
      return null;
  }
}
