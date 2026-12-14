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

    default:
      return null;
  }
}
