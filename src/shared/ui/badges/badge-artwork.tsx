import { useId } from 'react';
import { cn } from '@/shared/utils/index';
import type { BadgeId } from '@/shared/contracts/badges/index';
import { AccountAgeBadge, GameVarietyBadge } from '@/shared/ui/badges/badge-artwork-shapes';

export type BadgeArtworkSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero';

const SIZE_CLASS: Record<BadgeArtworkSize, string> = {
  xs: 'size-4',
  sm: 'size-6',
  md: 'size-9',
  lg: 'size-12',
  hero: 'size-28',
};

export interface BadgeArtworkProps {
  badgeId: BadgeId | string;
  tierIndex?: number;
  color?: string;
  size?: BadgeArtworkSize;
  locked?: boolean;
  className?: string;
}

// Shop catalog badge items (dew_apprentice_badge, orbs_apprentice_badge) both
// award the dew_apprentice artwork badge; other ids pass through unchanged.
export function resolveShopBadgeArtworkId(shopItemId?: string | null): BadgeId {
  if (!shopItemId) return 'dew_apprentice';
  if (shopItemId === 'dew_apprentice_badge' || shopItemId === 'orbs_apprentice_badge') {
    return 'dew_apprentice';
  }
  return shopItemId.replace(/_badge$/, '') as BadgeId;
}

export function BadgeArtwork({
  badgeId,
  tierIndex = 0,
  color = 'hsl(var(--success-solid))',
  size = 'md',
  locked = false,
  className,
}: BadgeArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const sizeClass = SIZE_CLASS[size];
  const isHero = size === 'hero';
  const dimClass = locked && size !== 'hero' ? 'opacity-65 grayscale-[20%]' : '';

  if (badgeId === 'game_hours') {
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-blade`} x1="27" y1="6" x2="37" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--scrim-foreground)" stopOpacity="0.95" />
            <stop offset="40%" stopColor={color} />
            <stop offset="100%" stopColor={color} stopOpacity="0.82" />
          </linearGradient>
        </defs>
        <g transform="rotate(45 32 32)">
          {/* Blade */}
          <path
            d="M32 6L37 15V38H27V15L32 6Z"
            fill={`url(#${uid}-blade)`}
            stroke={color}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line
            x1="32"
            y1="12"
            x2="32"
            y2="36"
            stroke="var(--scrim-foreground)"
            strokeOpacity="0.45"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Crossguard */}
          <rect
            x="20"
            y="38"
            width="24"
            height="4.5"
            rx="2"
            fill="var(--muted-foreground)"
            stroke="var(--scrim)"
            strokeWidth="1.4"
          />
          {/* Grip */}
          <rect x="29.5" y="42.5" width="5" height="9.5" rx="1" fill="#78350f" />
          {/* Pommel */}
          <circle cx="32" cy="54" r="3.5" fill={color} stroke="var(--scrim)" strokeWidth="1.2" />
        </g>
        {isHero && (
          <>
            <path d="M17 16L18.5 19.5L22 21L18.5 22.5L17 26L15.5 22.5L12 21L15.5 19.5Z" fill={color} opacity="0.85" />
            <circle cx="48" cy="44" r="2" fill={color} opacity="0.7" />
          </>
        )}
      </svg>
    );
  }

  if (badgeId === 'stream_hours') {
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <rect x="8" y="12" width="48" height="34" rx="5" fill={color} />
        <rect x="13" y="17" width="38" height="22" rx="2.5" fill="var(--scrim)" fillOpacity="0.45" />
        <path d="M16 20H34L22 36H16V20Z" fill="var(--scrim-foreground)" fillOpacity="0.22" />
        <circle cx="47" cy="42.5" r="1.5" fill="var(--scrim-foreground)" fillOpacity="0.75" />
        <rect x="27" y="46" width="10" height="5" fill={color} opacity="0.85" />
        <rect x="20" y="50" width="24" height="4" rx="2" fill={color} />
      </svg>
    );
  }

  if (badgeId === 'account_age') {
    return (
      <AccountAgeBadge
        uid={uid}
        sizeClass={sizeClass}
        dimClass={dimClass}
        className={className}
        color={color}
        tierIndex={tierIndex}
        isHero={isHero}
      />
    );
  }

  if (badgeId === 'legacy_account') {
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill={color || 'hsl(var(--success-solid))'} />
        <path
          d="M27 18L24 46M39 18L36 46M19 26H45M17 38H43"
          stroke="var(--scrim)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (badgeId === 'quest_champion') {
    const laurelColor = color || 'hsl(var(--accent-indigo))';
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <g fill="none" stroke={laurelColor} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 50C15 44 12 29 19 16" />
          <path d="M38 50C49 44 52 29 45 16" />
          <path d="M23 50L32 45L41 50" />
        </g>
        <g fill={laurelColor}>
          <ellipse cx="14" cy="30" rx="4" ry="2.2" transform="rotate(-25 14 30)" />
          <ellipse cx="15" cy="22" rx="4" ry="2.2" transform="rotate(-10 15 22)" />
          <ellipse cx="18" cy="39" rx="4" ry="2.2" transform="rotate(-45 18 39)" />
          <ellipse cx="50" cy="30" rx="4" ry="2.2" transform="rotate(25 50 30)" />
          <ellipse cx="49" cy="22" rx="4" ry="2.2" transform="rotate(10 49 22)" />
          <ellipse cx="46" cy="39" rx="4" ry="2.2" transform="rotate(45 46 39)" />
        </g>
        <circle cx="32" cy="29" r="6" fill={laurelColor} opacity="0.28" />
        <path d="M32 23L34 27.5L38.5 29L34 30.5L32 35L30 30.5L25.5 29L30 27.5Z" fill={laurelColor} />
      </svg>
    );
  }

  if (badgeId === 'nectar_subscriber') {
    const rimColor = tierIndex === 0 ? 'var(--muted-foreground)' : color;
    const isOpal = tierIndex >= 8;
    const nectarGrad = `${uid}-nectar`;
    const coreGrad = `${uid}-nectar-core`;
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <defs>
          <linearGradient id={nectarGrad} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isOpal ? 'hsl(var(--tier-nectar-accent))' : rimColor} />
            <stop offset="55%" stopColor={isOpal ? 'hsl(var(--info))' : color} />
            <stop offset="100%" stopColor={isOpal ? 'hsl(var(--tier-nectar-end))' : rimColor} />
          </linearGradient>
          <linearGradient id={coreGrad} x1="22" y1="18" x2="42" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="45%" stopColor={isOpal ? 'hsl(var(--tier-pollen))' : color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={rimColor} stopOpacity="0.85" />
          </linearGradient>
        </defs>
        {isHero && <circle cx="32" cy="32" r="28" fill="var(--surface-elevated)" stroke={rimColor} strokeWidth="3.5" />}
        {/* Outer honeycomb hex frame */}
        <polygon
          points="32,10 51,21 51,43 32,54 13,43 13,21"
          fill={`url(#${nectarGrad})`}
          fillOpacity="0.22"
          stroke={`url(#${nectarGrad})`}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Inner faceted nectar droplet / crystal */}
        <path
          d="M32 18C32 18 42 29.5 42 36.5C42 42.3 37.5 46.5 32 46.5C26.5 46.5 22 42.3 22 36.5C22 29.5 32 18 32 18Z"
          fill={`url(#${coreGrad})`}
        />
        <path
          d="M27.5 31.5C26.2 34 25.8 36.5 26.4 39"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.85"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {tierIndex >= 8 && (
          <path d="M48 14L49.5 17.5L53 19L49.5 20.5L48 24L46.5 20.5L43 19L46.5 17.5Z" fill="hsl(var(--tier-pollen))" />
        )}
      </svg>
    );
  }

  if (badgeId === 'colony_boosting') {
    const gemColor = color || 'hsl(var(--tier-nectar-accent))';
    const isTriangle = tierIndex === 0;
    const isDiamond = tierIndex === 1 || tierIndex >= 8;
    const isStar = tierIndex >= 5 && tierIndex <= 7;
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-gem`} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--scrim-foreground)" stopOpacity="0.9" />
            <stop offset="40%" stopColor={gemColor} />
            <stop offset="100%" stopColor="#db2777" />
          </linearGradient>
        </defs>
        {isTriangle ? (
          <>
            <polygon points="32,10 54,50 10,50" fill={`url(#${uid}-gem)`} />
            <polygon points="32,24 42,42 22,42" fill="#fce7f3" opacity="0.85" />
          </>
        ) : isDiamond ? (
          <>
            <polygon points="32,8 54,32 32,56 10,32" fill={`url(#${uid}-gem)`} />
            <polygon points="32,18 44,32 32,46 20,32" fill="#fce7f3" opacity="0.8" />
          </>
        ) : isStar ? (
          <>
            <polygon points="32,7 39,23 56,25 43,37 46,54 32,45 18,54 21,37 8,25 25,23" fill={`url(#${uid}-gem)`} />
            <circle cx="32" cy="33" r="8" fill="#fdf2f8" opacity="0.7" />
          </>
        ) : (
          <>
            <polygon points="32,8 50,18 50,46 32,56 14,46 14,18" fill={`url(#${uid}-gem)`} />
            <polygon points="32,18 42,24 42,40 32,46 22,40 22,24" fill="#fce7f3" opacity="0.75" />
          </>
        )}
        {tierIndex >= 4 && (
          <path d="M51 12L52.5 16L56.5 17.5L52.5 19L51 23L49.5 19L45.5 17.5L49.5 16Z" fill="#fde047" />
        )}
      </svg>
    );
  }

  if (badgeId === 'dew_apprentice') {
    const gradId = `dew-grad-${uid}`;
    const sheenId = `dew-sheen-${uid}`;
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="20%" y1="8%" x2="80%" y2="96%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="52%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M32 6C32 6 12 27.5 12 40.5C12 51.5 21 58 32 58C43 58 52 51.5 52 40.5C52 27.5 32 6 32 6Z"
          fill={`url(#${gradId})`}
          stroke="#bae6fd"
          strokeOpacity="0.55"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 24.5C21.5 30 18.5 35.8 18.8 41.2C19.1 45.8 21.8 49.4 25.6 51.2"
          fill="none"
          stroke={`url(#${sheenId})`}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="24" cy="21" r="2.2" fill="#e0f2fe" fillOpacity="0.9" />
        <path
          d="M39.5 35L41 38.8L44.8 40.3L41 41.8L39.5 45.6L38 41.8L34.2 40.3L38 38.8Z"
          fill="#e0f2fe"
          fillOpacity="0.92"
        />
      </svg>
    );
  }

  if (badgeId === 'gifting') {
    const boxColor = color || 'hsl(var(--info))';
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        {/* Bow */}
        <path d="M32 20C25 10 17 14 21 20C24 23 32 21 32 21Z" fill="hsl(var(--accent-teal))" />
        <path d="M32 20C39 10 47 14 43 20C40 23 32 21 32 21Z" fill="hsl(var(--accent-teal))" />
        {/* Lid */}
        <rect x="12" y="20" width="40" height="10" rx="3" fill={boxColor} />
        {/* Box body */}
        <rect x="15" y="29" width="34" height="25" rx="3" fill={boxColor} opacity="0.9" />
        {/* Vertical & horizontal ribbon */}
        <rect x="28" y="20" width="8" height="34" fill="hsl(var(--accent-teal))" />
        <rect x="15" y="29" width="34" height="4" fill="var(--scrim)" fillOpacity="0.25" />
        {/* Sparkle gem */}
        <polygon points="32,34 36,39 32,44 28,39" fill="hsl(var(--tier-nectar-accent))" stroke="var(--scrim-foreground)" strokeWidth="1" />
      </svg>
    );
  }

  if (badgeId === 'game_variety') {
    return (
      <GameVarietyBadge
        uid={uid}
        sizeClass={sizeClass}
        dimClass={dimClass}
        className={className}
        color={color}
        tierIndex={tierIndex}
        isHero={isHero}
      />
    );
  }

  // anticeil_staff / fallback
  return (
    <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
      <path
        d="M32 7L52 15V31C52 44 43.5 53 32 57C20.5 53 12 44 12 31V15L32 7Z"
        fill={color || 'hsl(var(--info))'}
      />
      <path
        d="M32 18L35 28L45 31L35 34L32 44L29 34L19 31L29 28Z"
        fill="var(--scrim)"
        fillOpacity="0.82"
      />
    </svg>
  );
}
