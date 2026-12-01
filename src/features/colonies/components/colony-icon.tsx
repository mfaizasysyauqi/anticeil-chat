import React from 'react';
import { cn } from '@/lib/utils';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import type { Colony } from '@/chat/chat-types';

export interface ColonyIconProps {
  hub: Colony;
  className?: string;
  isActive?: boolean;
}

/**
 * Discord-accurate server initials generator:
 * - Multi-word: takes first letter of each word (e.g. "zmsta's server" -> "zs", "Colony Satu" -> "CS")
 * - CamelCase: takes first letter of each camel block (e.g. "MyColony" -> "MC")
 * - Single-word: if length <= 2 returns the full word, else first letter (e.g. "s" -> "s", "adwad" -> "a")
 * Preserves the exact casing from the colony name.
 */
export function getColonyInitials(name?: string): string {
  if (!name) return 'C';
  const clean = name.trim();
  if (!clean) return 'C';

  // Multi-word split by spaces, hyphens, or underscores
  const words = clean.split(/[\s_-]+/).filter(Boolean);
  if (words.length > 1) {
    return words.slice(0, 3).map((w) => w[0]).join('');
  }

  // CamelCase check (e.g. "MyColony" -> "MC")
  const camelWords = clean.match(/[A-Z][a-z0-9]*/g);
  if (camelWords && camelWords.length > 1) {
    return camelWords.slice(0, 3).map((w) => w[0]).join('');
  }

  // Single word
  return clean.length <= 2 ? clean : clean[0];
}

export function ColonyIcon({ hub, className, isActive }: ColonyIconProps) {
  // Direct Messages / Anticeil system colony uses the adaptive Anticeil logo
  if (
    hub.id === 'anticeil' ||
    hub.iconType === 'logo' ||
    hub.iconUrl?.includes('logo.png') ||
    hub.iconUrl?.includes('logo.svg')
  ) {
    return (
      <AnticeilLogo
        className={cn(
          'size-6 transition-colors duration-150',
          isActive ? 'text-primary' : 'text-foreground',
          className
        )}
      />
    );
  }

  if (hub.iconUrl) {
    return (
      <img
        src={hub.iconUrl}
        alt={hub.name}
        className={cn('w-full h-full object-cover rounded-[14px]', className)}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }

  const initials = getColonyInitials(hub.name || hub.initials);

  return (
    <span
      className={cn(
        'font-medium select-none leading-none tracking-normal flex items-center justify-center transition-colors duration-200',
        isActive ? 'text-primary' : 'text-foreground',
        initials.length >= 3 ? 'text-xs' : 'text-sm font-semibold',
        className,
      )}
    >
      {initials}
    </span>
  );
}

export interface ColonyAvatarProps {
  hub: Colony;
  size?: 'xs' | 'sm' | 'md';
  isActive?: boolean;
  className?: string;
}

export function ColonyAvatar({ hub, size = 'md', isActive = false, className }: ColonyAvatarProps) {
  const hasCustomIcon = Boolean(hub.iconUrl);
  const sizeClass =
    size === 'xs'
      ? 'size-4 rounded-[5px]'
      : size === 'sm'
      ? 'w-7 h-7 rounded-[10px]'
      : 'size-10 rounded-[14px]';
  return (
    <div
      className={cn(
        'relative flex items-center justify-center font-bold text-xs transition-all duration-200 shrink-0 overflow-hidden',
        sizeClass,
        isActive
          ? hasCustomIcon
            ? 'ring-1 ring-primary/30 shadow-xs'
            : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
          : 'bg-sidebar-accent text-sidebar-foreground group-hover:bg-sidebar-accent/80 group-hover:text-foreground',
        className,
      )}
    >
      <ColonyIcon
        hub={hub}
        isActive={isActive}
        className={
          size === 'xs'
            ? 'rounded-[5px] text-[9px]'
            : size === 'sm'
            ? 'rounded-[10px]'
            : undefined
        }
      />
    </div>
  );
}

export interface GroupDmAvatarProps {
  name?: string;
  imageUrl?: string | null;
  size?: number | 'xs' | 'sm' | 'md' | 'lg';
  isActive?: boolean;
  className?: string;
}

/**
 * Reusable circular Group DM avatar.
 * Mirrors ColonyAvatar's empty/initials styling, rendered as a circle (`rounded-full`).
 */
export function GroupDmAvatar({
  name,
  imageUrl,
  size = 'md',
  isActive = false,
  className,
}: GroupDmAvatarProps) {
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const hasCustomIcon = Boolean(imageUrl) && !imgError;
  const initials = getColonyInitials(name || 'Grup DM');

  const sizeClass =
    typeof size === 'number'
      ? ''
      : size === 'xs'
      ? 'size-5 text-[10px]'
      : size === 'sm'
      ? 'size-7 text-xs'
      : size === 'lg'
      ? 'size-20 text-2xl'
      : 'size-10 text-sm';

  const inlineStyle =
    typeof size === 'number' ? { width: size, height: size } : undefined;

  return (
    <div
      style={inlineStyle}
      className={cn(
        'relative flex items-center justify-center font-semibold transition-all duration-200 shrink-0 overflow-hidden rounded-full select-none',
        sizeClass,
        isActive
          ? hasCustomIcon
            ? 'ring-1 ring-primary/30 shadow-xs'
            : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
          : 'bg-sidebar-accent text-sidebar-foreground group-hover:bg-sidebar-accent/80 group-hover:text-foreground',
        className,
      )}
    >
      {hasCustomIcon ? (
        <img
          src={imageUrl!}
          alt={name || 'Group DM'}
          className="w-full h-full object-cover rounded-full"
          onError={() => setImgError(true)}
        />
      ) : (
        <span
          className={cn(
            'font-medium leading-none tracking-normal flex items-center justify-center transition-colors duration-200',
            isActive ? 'text-primary' : 'text-foreground',
            typeof size === 'number' && size >= 64
              ? 'text-2xl font-bold'
              : typeof size === 'number' && size <= 22
              ? 'text-[10px] font-semibold'
              : initials.length >= 3
              ? 'text-xs'
              : 'text-sm font-semibold',
          )}
        >
          {initials}
        </span>
      )}
    </div>
  );
}

// Backward-compatible aliases
export const ServerIcon = ColonyIcon;
export type ServerIconProps = ColonyIconProps;
export const HubIcon = ColonyIcon;
export type HubIconProps = ColonyIconProps;
