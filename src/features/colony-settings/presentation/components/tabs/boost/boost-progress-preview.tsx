import {
  ChevronDown,
  Plus,
  LayoutGrid,
  Compass,
  Calendar,
  Hash,
  Volume2,
  Gem,
  PanelLeftClose,
} from 'lucide-react';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';
import { isAnimatedGifUrl } from '@/shared/utils/upload';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

interface BoostProgressPreviewProps {
  activeColony: Colony;
  serverBannerUrl: string;
  boostTier: number;
  boostsCount: number;
  targetBoosts: number;
  showBoostProgressBar: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BoostProgressPreview({
  activeColony,
  serverBannerUrl,
  boostTier,
  boostsCount,
  targetBoosts,
  showBoostProgressBar,
  t,
}: BoostProgressPreviewProps) {
  const { t: tx } = useTranslation();

  return (
    <div className="w-full sm:w-[320px] shrink-0">
      <div className="rounded-2xl border border-border/80 bg-sidebar shadow-2xl overflow-hidden flex h-[296px] select-none">
        {/* Left miniature Anticeil Mini Rail */}
        <div className="w-12 bg-background flex flex-col items-center py-2.5 gap-2 border-r border-sidebar-border shrink-0">
          <div className="size-8 rounded-[10px] bg-sidebar-accent flex items-center justify-center">
            <AnticeilLogo className="w-4 h-4" />
          </div>
          <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
            <LayoutGrid className="w-3.5 h-3.5" />
          </div>
          <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
            <Compass className="w-3.5 h-3.5" />
          </div>
          <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
            <Plus className="w-3.5 h-3.5" />
          </div>
          <div className="w-5 h-px bg-sidebar-border my-0.5" />
          <div className="relative flex items-center justify-center w-full">
            <div className="absolute left-0 w-[3px] h-5 bg-foreground rounded-r-full" />
            <ColonyAvatar hub={activeColony} size="sm" className="size-8 rounded-[10px]" />
          </div>
        </div>

        {/* Right Anticeil Colony Sidebar Preview */}
        <div className="flex-1 bg-sidebar flex flex-col min-w-0">
          {/* Colony Header (Static at LVL 1+, GIF at LVL 2+) */}
          {serverBannerUrl &&
          boostTier >= (isAnimatedGifUrl(serverBannerUrl) ? 2 : 1) ? (
            <div className="h-24 p-2.5 relative flex items-start justify-between border-b border-sidebar-border overflow-hidden">
              <SmartGifImage
                src={serverBannerUrl}
                alt={activeColony?.name || t('Colony')}
                showGifBadge={false}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-scrim via-scrim/25 to-scrim/50 pointer-events-none" />
              <div className="relative z-10 flex items-center gap-1.5 min-w-0 text-scrim-foreground">
                <ColonyAvatar hub={activeColony} size="sm" className="size-5 rounded-md text-[9px]" />
                <span className="text-xs font-bold truncate drop-shadow-sm">
                  {activeColony?.name || t('Colony')}
                </span>
              </div>
              <div className="relative z-10 flex items-center gap-1 text-scrim-muted shrink-0">
                <ChevronDown className="w-3.5 h-3.5" />
                <PanelLeftClose className="w-3.5 h-3.5" />
              </div>
            </div>
          ) : (
            <div className="h-10 px-2.5 border-b border-sidebar-border flex items-center justify-between gap-1.5 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <ColonyAvatar hub={activeColony} size="sm" className="size-5 rounded-md text-[9px]" />
                <span className="text-xs font-bold text-foreground truncate">
                  {activeColony?.name || t('Colony')}
                </span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground shrink-0">
                <ChevronDown className="w-3.5 h-3.5" />
                <PanelLeftClose className="w-3.5 h-3.5" />
              </div>
            </div>
          )}

          {/* Dynamic Boost Goal Bar attached under header */}
          {showBoostProgressBar && (
            <div className="px-2.5 py-2 bg-sidebar-accent/60 border-b border-sidebar-border transition-all">
              <div className="flex items-center justify-between text-xss mb-1">
                <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-info-text to-accent-indigo-text">
                  {t('Boost Goal')}
                </span>
                <span className="text-muted-foreground font-semibold">
                  {tx('{{current}}/{{target}} Boosts', {
                    current: boostsCount,
                    target: targetBoosts,
                  })}{' '}
                  &gt;
                </span>
              </div>
              <div className="w-full bg-background rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-accent-pink via-accent-purple to-accent-indigo h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(10, (boostsCount / targetBoosts) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Real Sidebar Items & Channels */}
          <div className="p-2 space-y-2.5 overflow-hidden flex-1 text-xs">
            <div className="space-y-0.5 text-muted-foreground">
              <div className="flex items-center gap-2 px-1.5 py-1 rounded text-2xs font-semibold">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{t('0 Events')}</span>
              </div>
              <div className="flex items-center gap-2 px-1.5 py-1 rounded text-2xs font-semibold">
                <Gem className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Colony Boosts')}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="px-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70">
                {t('TEXT CHANNELS')} (1)
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-sidebar-accent text-foreground text-2xs font-semibold">
                <Hash className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>general</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="px-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70">
                {t('VOICE CHANNELS')} (1)
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md text-muted-foreground text-2xs font-medium">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>General</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
