import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import type { BadgeId } from '../types';

export type BadgeArtworkSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero';

const SIZE_CLASS: Record<BadgeArtworkSize, string> = {
  xs: 'w-4 h-4',
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
  hero: 'w-28 h-28',
};

export interface BadgeArtworkProps {
  badgeId: BadgeId | string;
  tierIndex?: number;
  color?: string;
  size?: BadgeArtworkSize;
  locked?: boolean;
  className?: string;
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
          <linearGradient id={`${uid}-blade`} x1="16" y1="8" x2="52" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--scrim-foreground)" stopOpacity="0.95" />
            <stop offset="35%" stopColor={color} />
            <stop offset="100%" stopColor={color} stopOpacity="0.82" />
          </linearGradient>
        </defs>
        {/* Blade */}
        <path
          d="M52 10L41 12L21 32L29 40L49 20L52 10Z"
          fill={`url(#${uid}-blade)`}
          stroke={color}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M49 13L25 37" stroke="var(--scrim-foreground)" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" />
        {/* Crossguard */}
        <path
          d="M16 30L34 48L31 51L13 33L16 30Z"
          fill="var(--muted-foreground)"
          stroke="var(--scrim)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Grip */}
        <path d="M21 41L14 48L17 51L24 44Z" fill="#78350f" />
        {/* Pommel */}
        <circle cx="13.5" cy="50.5" r="3.5" fill={color} stroke="var(--scrim)" strokeWidth="1.2" />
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
    const numLabel = tierIndex >= 9 ? '10+' : String(Math.max(1, tierIndex + 1));
    if (isHero) {
      return (
        <svg viewBox="0 0 96 96" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-trunk`} x1="36" y1="36" x2="60" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor="#3b0764" />
            </linearGradient>
          </defs>
          {/* Canopy */}
          <ellipse cx="48" cy="24" rx="30" ry="12" fill="#2dd4bf" opacity="0.92" />
          <ellipse cx="26" cy="28" rx="14" ry="8" fill="#14b8a6" />
          <ellipse cx="68" cy="26" rx="15" ry="9" fill="#5eead4" />
          <ellipse cx="48" cy="18" rx="19" ry="8" fill="#99f6e4" opacity="0.8" />
          <ellipse cx="25" cy="40" rx="10" ry="6" fill="#2dd4bf" />
          {/* Gnarled Trunk & Branches */}
          <path
            d="M44 86C44 68 38 52 24 41L29 36C41 44 46 39 46 31H54C54 40 60 44 70 33L74 37C61 50 56 64 58 86H44Z"
            fill={`url(#${uid}-trunk)`}
          />
          <path d="M40 86C34 86 28 83 25 88H72C69 83 62 85 57 86Z" fill={color} opacity="0.85" />
          {/* Little glowing mushroom / spirit accent */}
          <circle cx="29" cy="76" r="4" fill="#38bdf8" />
          <ellipse cx="61" cy="73" rx="6" ry="3.5" fill={color} opacity="0.9" />
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        {tierIndex >= 9 ? (
          <path
            d="M32 6L38.8 20.4L54.6 22.5L43 33.4L46 49.1L32 41.5L18 49.1L21 33.4L9.4 22.5L25.2 20.4Z"
            fill={color}
          />
        ) : (
          <path
            d="M16 42C16 26 24 14 34 14C44 14 50 22 48 34C46 44 37 52 26 50"
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.85"
          />
        )}
        <text
          x="32"
          y={tierIndex >= 9 ? '37' : '40'}
          textAnchor="middle"
          fontSize={tierIndex >= 9 ? '13' : '28'}
          fontWeight="900"
          fill={tierIndex >= 9 ? 'var(--scrim)' : color}
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {numLabel}
        </text>
      </svg>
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
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-nectar`} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isOpal ? 'hsl(var(--tier-nectar-accent))' : rimColor} />
            <stop offset="50%" stopColor={isOpal ? 'hsl(var(--info))' : color} />
            <stop offset="100%" stopColor={isOpal ? 'hsl(var(--tier-nectar-end))' : 'var(--muted-foreground)'} />
          </linearGradient>
        </defs>
        {isHero && <circle cx="32" cy="32" r="28" fill="var(--surface-elevated)" stroke={rimColor} strokeWidth="4" />}
        <path
          d="M14 22H36C44 22 49 27 49 34C49 41 43 46 35 46C27 46 21 41 21 34C21 32 21.5 30 22.5 28H16L14 22Z"
          fill={`url(#${uid}-nectar)`}
        />
        <circle cx="35" cy="34" r="5" fill="var(--scrim)" fillOpacity="0.65" />
        <path d="M12 28H23L20 33H14L12 28Z" fill={`url(#${uid}-nectar)`} opacity="0.85" />
        {tierIndex >= 8 && (
          <path d="M48 16L49.5 19.5L53 21L49.5 22.5L48 26L46.5 22.5L43 21L46.5 19.5Z" fill="hsl(var(--tier-pollen))" />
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
    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <polygon points="32,6 54,19 32,32" fill="#86efac" />
        <polygon points="54,19 54,45 32,32" fill="#38bdf8" />
        <polygon points="54,45 32,58 32,32" fill="#8b5cf6" />
        <polygon points="32,58 10,45 32,32" fill="#6366f1" />
        <polygon points="10,45 10,19 32,32" fill="#ec4899" />
        <polygon points="10,19 32,6 32,32" fill="#f472b6" />
        <polygon points="32,16 45,24 45,40 32,48 19,40 19,24" fill="var(--scrim)" />
        <path
          d="M32 21L35.2 28.8L43 32L35.2 35.2L32 43L28.8 35.2L21 32L28.8 28.8Z"
          fill="var(--scrim-foreground)"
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
    if (isHero) {
      return (
        <svg viewBox="0 0 96 96" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
          {/* Cable */}
          <path
            d="M28 54C16 54 14 68 24 72C34 76 62 76 74 66"
            fill="none"
            stroke="var(--muted-foreground)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <rect x="70" y="56" width="12" height="12" rx="2" fill="var(--muted-foreground)" transform="rotate(-15 76 62)" />
          {/* Base plate */}
          <polygon points="48,38 72,50 48,64 24,50" fill="var(--secondary)" />
          <polygon points="24,50 48,64 48,74 24,60" fill="var(--border)" />
          <polygon points="72,50 48,64 48,74 72,60" fill="var(--muted-foreground)" />
          {/* Sticker accent */}
          <polygon points="48,43 57,48 48,53 39,48" fill="hsl(var(--tier-nectar-accent))" />
          {/* Stem */}
          <rect x="45.5" y="24" width="5" height="24" rx="2.5" fill="#d97706" />
          {/* 8-Ball Handle */}
          <circle cx="48" cy="18" r="11" fill="var(--scrim)" stroke="var(--border)" strokeWidth="1.5" />
          <circle cx="46" cy="16" r="4.5" fill="var(--scrim-foreground)" />
          <text x="46" y="18.2" textAnchor="middle" fontSize="7" fontWeight="900" fill="var(--scrim)">
            8
          </text>
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 64 64" className={cn(sizeClass, dimClass, className)} aria-hidden="true">
        <path
          d="M18 22H46C51.5 22 55 27.5 54 34L52 46C51 50.5 47 52 44 49L39 43H25L20 49C17 52 13 50.5 12 46L10 34C9 27.5 12.5 22 18 22Z"
          fill={color || 'var(--muted-foreground)'}
        />
        <path d="M18 32H26M22 28V36" stroke="var(--scrim)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="42" cy="30" r="2.3" fill="var(--scrim)" />
        <circle cx="46" cy="34" r="2.3" fill="var(--scrim)" />
      </svg>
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
