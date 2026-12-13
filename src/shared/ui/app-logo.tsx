import type { ElementType } from 'react';
import { cn } from '@/shared/utils/index';

export interface AppLogoProps {
  icon: ElementType;
  title: string;
  logoUrl?: string;
  iconColor?: string;
  className?: string;
  borderClassName?: string;
  paddingClassName?: string;
  iconClassName?: string;
  imageClassName?: string;
}

export function AppLogo({
  icon: Icon,
  title,
  logoUrl,
  iconColor,
  className,
  borderClassName = 'border',
  paddingClassName = 'p-1',
  iconClassName = 'w-full h-full',
  imageClassName = 'w-full h-full',
}: AppLogoProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-center overflow-hidden shrink-0 bg-card border-border',
        borderClassName,
        paddingClassName,
        className
      )}
    >
      {logoUrl ? (
        <img src={logoUrl} alt={title} className={cn('object-contain', imageClassName)} />
      ) : (
        <Icon className={cn('object-contain', iconColor || 'text-primary', iconClassName)} />
      )}
    </div>
  );
}
