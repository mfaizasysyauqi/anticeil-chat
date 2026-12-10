import { Palette, Crown, ScreenShare, Sparkles, Gamepad2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { YouTubeIcon } from '@/features/voice/data/voice-activities';

export interface AppVisualInfo {
  name: string;
  bg: string;
  gradient: string;
  type: 'youtube' | 'tradingview' | 'whiteboard' | 'chess' | 'screenshare' | 'platform' | 'wordle' | 'default';
}

export function getAppVisualInfo(appId?: string, fallbackIdentifier?: string): AppVisualInfo {
  const raw = `${appId || ''} ${fallbackIdentifier || ''}`.toLowerCase();
  if (raw.includes('watch-together') || raw.includes('youtube') || raw.includes('▶')) {
    return {
      name: 'Watch Together',
      bg: 'bg-qr-bg',
      gradient: 'from-destructive-solid via-destructive-800 via-70% to-destructive-950 border-destructive/35',
      type: 'youtube',
    };
  }
  if (raw.includes('tradingview') || raw.includes('trading') || raw.includes('chart') || raw.includes('📈')) {
    return {
      name: 'TradingView Charts',
      bg: 'bg-brand-tradingview-surface',
      gradient: 'from-brand-tradingview-surface via-info-900/75 via-70% to-info-950 border-info/30',
      type: 'tradingview',
    };
  }
  if (raw.includes('whiteboard') || raw.includes('jamspace') || raw.includes('🎨')) {
    return {
      name: 'Jamspace Whiteboard',
      bg: 'bg-info-solid',
      gradient: 'from-info-solid via-info-800 via-70% to-info-950 border-info/35',
      type: 'whiteboard',
    };
  }
  if (raw.includes('chess') || raw.includes('catur') || raw.includes('👑') || raw.includes('♟')) {
    return {
      name: 'Anticeil Chess',
      bg: 'bg-warning-solid',
      gradient: 'from-warning-solid via-warning-800 via-70% to-warning-950 border-warning/35',
      type: 'chess',
    };
  }
  if (raw.includes('screenshare') || raw.includes('screen') || raw.includes('layar') || raw.includes('🖥')) {
    return {
      name: 'Share Screen',
      bg: 'bg-accent-purple',
      gradient: 'from-accent-purple via-accent-indigo via-70% to-info-950 border-accent-purple/35',
      type: 'screenshare',
    };
  }
  if (raw.includes('flow') || raw.includes('platform') || raw.includes('anticeil') || raw.includes('✨')) {
    return {
      name: 'Anticeil Flow',
      bg: 'bg-primary',
      gradient: 'from-primary via-accent-indigo via-70% to-info-950 border-primary/35',
      type: 'platform',
    };
  }
  if (raw.includes('wordle')) {
    return {
      name: 'Wordle',
      bg: 'bg-success-solid',
      gradient: 'from-success-solid via-success-800 via-70% to-success-950 border-success/35',
      type: 'wordle',
    };
  }
  return {
    name: 'App Activity',
    bg: 'bg-primary',
    gradient: 'from-muted via-card to-popover border-border/80',
    type: 'default',
  };
}

export function renderAppIcon(type: AppVisualInfo['type'], size: 'xs' | 'sm' | 'md' | 'lg' = 'md') {
  const iconClass = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';
  const ytClass = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';

  if (type === 'youtube') {
    return <YouTubeIcon className={ytClass} />;
  }
  if (type === 'tradingview') {
  return (
      <svg className={cn(iconClass, 'text-brand-tradingview fill-current')} viewBox="0 0 24 24">
        <path d="M15.865 8.279a2.452 2.452 0 1 1-4.904 0a2.452 2.452 0 0 1 4.904 0M9.75 6H0v4.904h4.846v7.269H9.75Zm8.596 0H24l-5.106 12.173H13.24z" />
      </svg>
    );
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
        <div className="w-2.5 h-2.5 grid grid-cols-2 gap-0.5 p-0.5 bg-scrim rounded-[2px]">
          <div className="bg-success-solid" />
          <div className="bg-warning-solid" />
        </div>
      );
    }
  return (
      <div className="w-5 h-5 grid grid-cols-3 gap-0.5 p-0.5 bg-scrim rounded-[3px]">
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-warning-solid rounded-[0.5px]" />
        <div className="bg-muted-foreground rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
      </div>
    );
  }
  return <Gamepad2 className={cn(iconClass, 'text-primary-foreground')} />;
}
