import { useState } from 'react';
import { cn } from '@/shared/utils/index';
import { getColonyInitials } from '@/shared/utils/colony-initials';;
import type { CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';
import { AntDefaultAvatar } from '@/shared/ui/ant-avatar-glyph';
import { withMediaThumbnail } from '@/shared/media/media-vault-keys';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui/tooltip';

export interface ChatAvatarProps {
  name: string;
  email?: string;
  imageUrl?: string | null;
  size?: number;
  status?: 'online' | 'idle' | 'offline' | 'dnd';
  className?: string;
  showStatus?: boolean;
  tooltipText?: string;
  variant?: 'circle' | 'squircle';
  isActive?: boolean;
  avatarDecoration?: string | null;
  avatarDecorationUrl?: string | null;
  decorationPlayMode?: CosmeticPlayMode;
  profileFrame?: string | null;
}

export function ChatAvatar({
  name,
  email: _email,
  imageUrl,
  size = 36,
  status,
  className,
  showStatus = false,
  tooltipText,
  variant,
  isActive = false,
  avatarDecoration,
  avatarDecorationUrl,
  decorationPlayMode,
}: ChatAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const [isAvatarHovered, setIsAvatarHovered] = useState(false);
  const effectiveDecorationPlayMode =
    !decorationPlayMode || decorationPlayMode === 'idle' ? 'on-active' : decorationPlayMode;

  const isSquircle =
    variant === 'squircle' ||
    Boolean(
      className?.includes('rounded-[') ||
      className?.includes('rounded-xl') ||
      className?.includes('rounded-2xl') ||
      className?.includes('rounded-lg')
    );

  const roundedClass = isSquircle
    ? size <= 24
      ? 'rounded-tag'
      : size <= 32
        ? 'rounded-control'
        : 'rounded-panel'
    : 'rounded-full';

  const isLogoPlaceholder = Boolean(
    imageUrl &&
      (imageUrl.includes('logo.png') ||
        imageUrl.includes('logo.svg') ||
        imageUrl.includes('brand-assets'))
  );

  const hasImage = Boolean(
    imageUrl &&
      !isLogoPlaceholder &&
      !imageError
  );

  const statusIndicator = showStatus && status && (
    <span
      className={cn(
        'absolute rounded-full ring-2 ring-background z-10 shrink-0 pointer-events-none',
        isSquircle ? '-bottom-0.5 -right-0.5' : 'bottom-0 right-0',
        size >= 36 ? 'size-3' : 'size-2.5',
        status === 'online' && 'bg-status-online',
        status === 'idle' && 'bg-status-idle',
        status === 'dnd' && 'bg-status-dnd',
        status === 'offline' && 'bg-status-offline',
      )}
    />
  );

  const avatarCircle = (
    <div
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setIsAvatarHovered(true);
      }}
      onPointerLeave={() => setIsAvatarHovered(false)}
      className={cn(
        'relative inline-flex shrink-0 aspect-square select-none items-center justify-center',
        roundedClass,
        className,
      )}
      style={{ width: `${size}px`, height: `${size}px`, minWidth: `${size}px`, minHeight: `${size}px` }}
    >
      <div
        className={cn(
          'w-full h-full aspect-square overflow-hidden flex items-center justify-center',
          hasImage ? 'bg-sidebar-accent' : isActive ? 'bg-transparent' : 'bg-sidebar-accent',
          roundedClass,
          '',
        )}
        style={{ width: `${size}px`, height: `${size}px`, minWidth: `${size}px`, minHeight: `${size}px` }}
      >
        {hasImage ? (
          <img
            src={withMediaThumbnail(imageUrl!, Math.ceil(size * 2))}
            alt={name}
            onError={() => setImageError(true)}
            loading="lazy"
            decoding="async"
            style={{ width: `${size}px`, height: `${size}px`, minWidth: `${size}px`, minHeight: `${size}px` }}
            className={cn('w-full h-full object-cover aspect-square', roundedClass)}
          />
        ) : isSquircle ? (
          <div
            className={cn(
              'w-full h-full flex items-center justify-center font-semibold select-none leading-none transition-colors duration-200',
              isActive
                ? 'bg-transparent text-primary'
                : 'text-foreground bg-sidebar-accent border border-sidebar-border',
              roundedClass,
            )}
            style={{ fontSize: `${Math.max(11, Math.floor(size * 0.38))}px` }}
          >
            {getColonyInitials(name)}
          </div>
        ) : (
          <AntDefaultAvatar isActive={isActive} />
        )}
      </div>
      {(avatarDecorationUrl || (avatarDecoration && avatarDecoration !== 'none')) && (
        <AvatarDecorationRenderer
          decorationId={avatarDecoration}
          imageUrl={avatarDecorationUrl}
          playMode={effectiveDecorationPlayMode}
          active={isAvatarHovered}
        />
      )}
      {statusIndicator}
    </div>
  );

  if (tooltipText) {
    return (
      <TooltipProvider>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <div className="cursor-pointer inline-flex shrink-0">{avatarCircle}</div>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-medium">
            {tooltipText}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return avatarCircle;
}

// Backward-compatible alias
export const CommunityAvatar = ChatAvatar;
export type CommunityAvatarProps = ChatAvatarProps;
