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
 * across 22+ Discord-parity aesthetic themes.
 */
export function AnticeilAppIcon({
  iconId = 'classic',
  className,
  rounded = 'rounded-xl',
}: AnticeilAppIconProps) {
  const normalizedId = iconId.toLowerCase();

  switch (normalizedId) {
    case 'default':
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

    case 'blurple':
    case 'monochrome':
    case 'stealth':
    case 'manga':
    case 'crt':
    case 'camo':
    case 'sakura':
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
    case 'pride':
    case 'cotton_candy':
    case 'pirate':
      return renderNectarAppIcon(normalizedId, rounded, className);

    case 'gold':
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-linear-to-br from-amber-600 via-yellow-400 to-amber-700 border-2 border-yellow-200/80 shadow-[0_0_12px_rgba(234,179,8,0.4)]',
            rounded,
            className,
          )}
        >
          {/* Radiant Shimmer overlay */}
          <div className="absolute inset-0 bg-linear-to-tr from-transparent via-white/30 to-transparent pointer-events-none" />
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none relative z-10 drop-shadow-[0_2px_6px_rgba(113,63,18,0.7)]"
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

    case 'classic':
    default:
      return (
        <div
          className={cn(
            'relative overflow-hidden flex items-center justify-center bg-surface-elevated border border-primary/40 shadow-[0_0_12px_hsl(var(--primary)/0.25)]',
            rounded,
            className,
          )}
        >
          <svg
            viewBox="0 0 516 756"
            className="w-[62%] h-[62%] select-none drop-shadow-[0_2px_8px_hsl(var(--primary)/0.5)]"
          >
            <defs>
              <linearGradient id="classicCyanGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--brand-gradient-1)" />
                <stop offset="40%" stopColor="var(--brand-gradient-2)" />
                <stop offset="70%" stopColor="var(--brand-gradient-4)" />
                <stop offset="100%" stopColor="var(--brand-gradient-5)" />
              </linearGradient>
            </defs>
            <path d={ANTICEIL_LOGO_PATH} fill="url(#classicCyanGrad)" fillRule="evenodd" />
          </svg>
        </div>
      );
  }
}

export * from '@/shared/utils/app-icon-list';
