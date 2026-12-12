import { Crown, Palette, Play, ScreenShare, Sparkles } from 'lucide-react';
import { ANTICEIL_APPS } from '@/shared/contracts/voice/voice-activities';
import { cn } from '@/shared/utils/index';

export function getAppBrand(appId: string | null | undefined) {
  if (!appId) return null;
  const raw = appId.toLowerCase().trim();
  const def = ANTICEIL_APPS.find((a) => a.id === raw || a.id.toLowerCase() === raw);

  if (raw === 'anticeil-flow' || raw === 'flow' || raw === 'anticeil-platform' || raw === 'platform') {
    return {
      id: 'anticeil-flow',
      title: 'Anticeil Flow',
      renderIcon: () => (
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0 shadow-xs">
          <Sparkles className="w-4 h-4 text-primary-foreground" />
        </div>
      ),
    };
  }

  if (raw === 'watch-together' || raw === 'youtube' || raw.includes('youtube') || raw.includes('watch')) {
    return {
      id: 'watch-together',
      title: 'Watch Together',
      renderIcon: () => (
        <div className="w-8 h-8 rounded-lg bg-qr-bg flex items-center justify-center shrink-0 shadow-xs border border-border">
          <svg className="w-5 h-3.5 fill-brand-youtube" viewBox="0 0 24 24">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
          </svg>
        </div>
      ),
    };
  }

  if (raw === 'whiteboard' || raw === 'jamspace' || raw.includes('whiteboard') || raw.includes('jamspace')) {
    return {
      id: 'whiteboard',
      title: 'Jamspace Whiteboard',
      renderIcon: () => (
        <div className="w-8 h-8 rounded-lg bg-info-solid flex items-center justify-center shrink-0 shadow-xs">
          <Palette className="w-4 h-4 text-info-foreground" />
        </div>
      ),
    };
  }

  if (raw === 'chess' || raw.includes('chess')) {
    return {
      id: 'chess',
      title: 'Anticeil Chess',
      renderIcon: () => (
        <div className="w-8 h-8 rounded-lg bg-warning-solid flex items-center justify-center shrink-0 shadow-xs">
          <Crown className="w-4 h-4 text-warning-foreground" />
        </div>
      ),
    };
  }

  if (raw === 'screenshare' || raw.includes('screen') || raw.includes('share')) {
    return {
      id: 'screenshare',
      title: 'Share Screen',
      renderIcon: () => (
        <div className="w-8 h-8 rounded-lg bg-accent-purple flex items-center justify-center shrink-0 shadow-xs">
          <ScreenShare className="w-4 h-4 text-accent-purple-foreground" />
        </div>
      ),
    };
  }

  if (def) {
    const CustomIcon = def.icon || Play;
    return {
      id: def.id,
      title: def.title,
      renderIcon: () => (
        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs", def.iconBg || 'bg-primary/20', def.iconColor || 'text-primary')}>
          <CustomIcon className="w-4 h-4" />
        </div>
      ),
    };
  }

  return {
    id: raw,
    title: raw.charAt(0).toUpperCase() + raw.slice(1),
    renderIcon: () => (
      <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary border border-primary/30 flex items-center justify-center shrink-0">
        <Play className="w-4 h-4 fill-current" />
      </div>
    ),
  };
}
