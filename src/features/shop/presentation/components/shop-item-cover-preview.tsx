import * as React from 'react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { CosmeticMedia, type CosmeticPlayMode } from '@/shared/ui/smart-gif-image';
import { cn } from '@/shared/utils/index';

export interface ShopItemCoverPreviewProps {
  imageUrl?: string | null;
  webpUrl?: string | null;
  staticUrl?: string | null;
  videoUrl?: string | null;
  alt?: string;
  preferWebp?: boolean;
  playMode?: CosmeticPlayMode;
  active?: boolean;
  playTrigger?: number | string | null;
  label?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  loading?: 'lazy' | 'eager';
  mediaClassName?: string;
  className?: string;
}

export function ShopItemCoverPreview({
  imageUrl,
  webpUrl,
  staticUrl,
  videoUrl,
  alt = '',
  preferWebp = true,
  playMode = 'on-active',
  active = false,
  playTrigger,
  label,
  title,
  subtitle,
  loading = 'lazy',
  mediaClassName,
  className,
}: ShopItemCoverPreviewProps) {
  const hasMedia = Boolean(imageUrl || webpUrl || staticUrl);

  return (
    <div className={cn('relative overflow-hidden bg-muted/40', className)}>
      {hasMedia ? (
        <CosmeticMedia
          src={imageUrl}
          webpSrc={webpUrl}
          staticSrc={staticUrl}
          videoSrc={videoUrl}
          preferWebp={preferWebp}
          playMode={playMode}
          active={active}
          playTrigger={playTrigger}
          alt={alt}
          className={cn('absolute inset-0 size-full object-cover', mediaClassName)}
          loading={loading}
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-r from-primary via-accent-indigo to-accent-purple opacity-60" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent pointer-events-none" />

      {label && (
        <span className="absolute bottom-2 left-2 text-4xs font-bold text-foreground/80 bg-background/70 px-1.5 py-0.5 rounded backdrop-blur-xs tracking-wider z-10 border border-border/40">
          {label}
        </span>
      )}

      {title && (
        <div className="absolute bottom-3 left-4 flex items-center gap-2.5 z-10">
          <div className="size-8 rounded-full bg-card border border-border/60 backdrop-blur-xs flex items-center justify-center p-1.5 text-muted-foreground shrink-0">
            <AnticeilLogo useGradient={false} className="size-full" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-scrim-foreground drop-shadow-md truncate">{title}</div>
            {subtitle && <div className="text-xss text-scrim-muted">{subtitle}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
