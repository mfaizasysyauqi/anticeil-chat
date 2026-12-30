import { AnticeilLogo, ANTICEIL_LOGO_PATH } from '@/shared/ui/anticeil-logo';
import { cn } from '@/shared/utils';
import { renderNectarAppIcon } from '@/shared/utils/app-icon-nectar-icons';
import { renderPollenAppIcon } from '@/shared/utils/app-icon-pollen-icons';

export interface AnticeilAppIconProps {
  iconId?: string;
  className?: string;
  rounded?: string;
  size?: number | string;
}

/**
 * AnticeilAppIcon
 *
 * Renders the Anticeil insect/geometric logo (ANTICEIL_LOGO_PATH) styled
 * across 30+ Discord-parity aesthetic themes.
 */
export function AnticeilAppIcon({
  iconId = 'default',
  className,
  rounded = 'rounded-xl',
}: AnticeilAppIconProps) {
  const normalizedId = iconId.toLowerCase();

  switch (normalizedId) {
    case 'default':
    default:
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-sidebar-accent shadow-xs',
            rounded,
            className,
          )}
        >
          <AnticeilLogo className="w-[62%] h-[62%]" />
        </div>
      );

    case 'classic_cyan':
    case 'blurple':
    case 'monochrome':
    case 'stealth':
    case 'manga':
    case 'crt':
    case 'camo':
    case 'sakura':
    case 'sunset':
    case 'forest':
    case 'noir':
    case 'paper':
      return renderPollenAppIcon(normalizedId, rounded, className);

    case 'vice_city':
    case 'synthwave':
    case 'cyberpunk':
    case 'galaxy':
    case 'holo':
    case 'gamer':
    case 'matrix':
    case 'magma':
    case 'swirl':
    case 'cotton_candy':
    case 'pirate':
    case 'aurora':
    case 'neon_rose':
    case 'terminal':
    case 'frost':
    case 'lunar':
      return renderNectarAppIcon(normalizedId, rounded, className);

    case 'gold':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-amber-800 via-amber-600 to-yellow-700 border-2 border-yellow-300/80 shadow-[0_0_12px_rgba(234,179,8,0.4)]',
            rounded,
            className,
          )}
        >
          {/* Radiant Shimmer overlay */}
          <div className="absolute inset-0 bg-linear-to-tr from-transparent via-amber-200/20 to-transparent pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ffffff" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'demon':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#180305] border border-red-600/70 shadow-[0_0_14px_rgba(220,38,38,0.4)]',
            rounded,
            className,
          )}
        >
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_10px_rgba(239,68,68,1)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ef4444" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'phantom':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-[#0d0117] border border-violet-500/60 shadow-[0_0_14px_rgba(139,92,246,0.45)]',
            rounded,
            className,
          )}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(139,92,246,0.5)_0%,transparent_60%)] pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_0_10px_rgba(196,181,253,0.9)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ddd6fe" fillRule="evenodd" />
          </svg>
        </div>
      );

    case 'emerald':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-emerald-950 via-emerald-800 to-teal-900 border-2 border-emerald-300/70 shadow-[0_0_12px_rgba(16,185,129,0.4)]',
            rounded,
            className,
          )}
        >
          <div className="absolute inset-0 bg-linear-to-tr from-transparent via-emerald-200/15 to-transparent pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
          >
            <path d={ANTICEIL_LOGO_PATH} fill="#ecfdf5" fillRule="evenodd" />
          </svg>
        </div>
      );

  }
}

export * from '@/shared/utils/app-icon-list';
