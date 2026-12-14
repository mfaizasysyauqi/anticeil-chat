import type { ElementType } from 'react';
import { Palette, Crown, ScreenShare, Sparkles, Gamepad2 } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { YouTubeIcon } from '@/shared/contracts/voice/voice-antapps';
import { getNativeApp, NATIVE_APPS } from '@/shared/contracts/ant-apps/native-apps-registry';

export interface AppVisualInfo {
  name: string;
  bg: string;
  gradient: string;
  icon: ElementType;
  iconColor?: string;
  logoUrl?: string;
  type: 'youtube' | 'whiteboard' | 'chess' | 'screenshare' | 'platform' | 'wordle' | 'default';
}

function findRegistryApp(appId?: string, fallbackIdentifier?: string) {
  const byId = getNativeApp(appId);
  if (byId) return byId;
  const hay = `${appId || ''} ${fallbackIdentifier || ''}`.toLowerCase();
  if (!hay.trim()) return undefined;
  return NATIVE_APPS.find(
    (app) => hay.includes(app.id.toLowerCase()) || hay.includes(app.title.toLowerCase()),
  );
}

export function getAppVisualInfo(appId?: string, fallbackIdentifier?: string): AppVisualInfo {
  const reg = findRegistryApp(appId, fallbackIdentifier);
  if (reg) {
    return {
      name: reg.title,
      bg: 'bg-card',
      gradient: reg.bannerGradient
        ? `${reg.bannerGradient} border-border/60`
        : 'from-muted via-card to-muted border-border/80',
      icon: reg.icon,
      iconColor: reg.iconColor || 'text-primary',
      logoUrl: reg.logoUrl,
      type:
        reg.id === 'watch-together'
          ? 'youtube'
          : reg.id === 'whiteboard'
            ? 'whiteboard'
            : reg.id === 'chess'
              ? 'chess'
              : reg.id === 'screenshare'
                ? 'screenshare'
                : reg.id === 'anticeil-flow'
                  ? 'platform'
                  : 'default',
    };
  }
  const raw = `${appId || ''} ${fallbackIdentifier || ''}`.toLowerCase();
  if (raw.includes('watch-together') || raw.includes('youtube') || raw.includes('▶')) {
    return {
      name: 'Watch Together',
      bg: 'bg-card',
      gradient: 'from-destructive-solid via-destructive-800 via-70% to-destructive-950 border-destructive/35',
      icon: YouTubeIcon,
      iconColor: 'text-brand-youtube',
      type: 'youtube',
    };
  }
  if (raw.includes('whiteboard') || raw.includes('jamspace') || raw.includes('🎨')) {
    return {
      name: 'Jamspace Whiteboard',
      bg: 'bg-card',
      gradient: 'from-info-solid via-info-800 via-70% to-info-950 border-info/35',
      icon: Palette,
      iconColor: 'text-info-text',
      type: 'whiteboard',
    };
  }
  if (raw.includes('chess') || raw.includes('catur') || raw.includes('👑') || raw.includes('♟')) {
    return {
      name: 'Anticeil Chess',
      bg: 'bg-card',
      gradient: 'from-warning-solid via-warning-800 via-70% to-warning-950 border-warning/35',
      icon: Crown,
      iconColor: 'text-warning-text',
      type: 'chess',
    };
  }
  if (raw.includes('screenshare') || raw.includes('screen') || raw.includes('layar') || raw.includes('🖥')) {
    return {
      name: 'Share Screen',
      bg: 'bg-card',
      gradient: 'from-accent-purple via-accent-indigo via-70% to-info-950 border-accent-purple/35',
      icon: ScreenShare,
      iconColor: 'text-accent-purple-text',
      type: 'screenshare',
    };
  }
  if (raw.includes('flow') || raw.includes('platform') || raw.includes('anticeil') || raw.includes('✨')) {
    return {
      name: 'Anticeil Flow',
      bg: 'bg-card',
      gradient: 'from-primary via-accent-indigo via-70% to-info-950 border-primary/35',
      icon: Sparkles,
      iconColor: 'text-primary',
      type: 'platform',
    };
  }
  if (raw.includes('wordle')) {
    return {
      name: 'Wordle',
      bg: 'bg-card',
      gradient: 'from-success-solid via-success-800 via-70% to-success-950 border-success/35',
      icon: Gamepad2,
      iconColor: 'text-success-text',
      type: 'wordle',
    };
  }
  return {
    name: 'App Activity',
    bg: 'bg-card',
    gradient: 'from-muted via-card to-muted border-border/80',
    icon: Gamepad2,
    iconColor: 'text-primary',
    type: 'default',
  };
}

export function renderAppIcon(type: AppVisualInfo['type'], size: 'xs' | 'sm' | 'md' | 'lg' = 'md') {
  const iconClass = size === 'xs' ? 'size-2.5' : size === 'sm' ? 'size-3.5' : size === 'lg' ? 'size-6' : 'size-5';
  const ytClass = size === 'xs' ? 'size-2.5' : size === 'sm' ? 'size-3.5' : size === 'lg' ? 'size-8' : 'size-6';

  if (type === 'youtube') {
    return <YouTubeIcon className={ytClass} />;
  }
  if (type === 'whiteboard') {
    return <Palette className={cn(iconClass, 'text-info-foreground')} />;
  }
  if (type === 'chess') {
    return <Crown className={cn(iconClass, 'text-warning-foreground')} />;
  }
  if (type === 'screenshare') {
    return <ScreenShare className={cn(iconClass, 'text-accent-purple-foreground')} />;
  }
  if (type === 'platform') {
    return <Sparkles className={cn(iconClass, 'text-primary-foreground')} />;
  }
  if (type === 'wordle') {
    if (size === 'xs') {
  return (
        <div className="size-2.5 grid grid-cols-2 gap-0.5 p-0.5 bg-scrim rounded-[2px]">
          <div className="bg-success-solid" />
          <div className="bg-warning-solid" />
        </div>
      );
    }
  return (
      <div className="size-5 grid grid-cols-3 gap-0.5 p-0.5 bg-scrim rounded-[3px]">
        <div className="bg-success-solid rounded-hairline" />
        <div className="bg-success-solid rounded-hairline" />
        <div className="bg-success-solid rounded-hairline" />
        <div className="bg-warning-solid rounded-hairline" />
        <div className="bg-muted-foreground rounded-hairline" />
        <div className="bg-success-solid rounded-hairline" />
      </div>
    );
  }
  return <Gamepad2 className={cn(iconClass, 'text-primary-foreground')} />;
}
