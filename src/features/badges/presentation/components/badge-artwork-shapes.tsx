import { cn } from '@/shared/utils/index';

export interface BadgeShapeProps {
  uid: string;
  sizeClass: string;
  dimClass: string;
  className?: string;
  color: string;
  tierIndex: number;
  isHero: boolean;
}

export function AccountAgeBadge({
  uid,
  sizeClass,
  dimClass,
  className,
  color,
  tierIndex,
  isHero,
}: BadgeShapeProps) {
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

export function GameVarietyBadge({
  sizeClass,
  dimClass,
  className,
  color,
  isHero,
}: BadgeShapeProps) {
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
