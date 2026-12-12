import type { ElementType } from 'react';
import { Play, Radio, Edit3 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export interface AppDetailHeroProps {
  currentApp: VoiceAppDefinition;
  AppIcon: ElementType;
  categoryLabel: string;
  canEdit: boolean;
  onOpenEditDialog: () => void;
  onOpenSendToChannel: (app: VoiceAppDefinition) => void;
  onLaunchStandalone: (app: VoiceAppDefinition) => void;
}

export function AppDetailHero({
  currentApp,
  AppIcon,
  categoryLabel,
  canEdit,
  onOpenEditDialog,
  onOpenSendToChannel,
  onLaunchStandalone,
}: AppDetailHeroProps) {
  const { t } = useTranslation();
  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-border shadow-2xl bg-surface-elevated">
      <div
        className={cn(
          'absolute inset-0 bg-cover bg-center overflow-hidden transition-all duration-300',
          currentApp.bannerGradient || 'bg-gradient-to-r from-surface-elevated to-card'
        )}
        style={
          currentApp.bannerImage
            ? { backgroundImage: `url(${currentApp.bannerImage})` }
            : undefined
        }
      >
        <div className="absolute inset-0 bg-gradient-to-t from-background via-scrim/45 to-transparent" />
      </div>

      <div className="h-44 sm:h-56 md:h-64 lg:h-76 w-full pointer-events-none" />

      <div className="px-4 sm:px-6 md:px-8 pb-5 sm:pb-6 pt-0 -mt-8 sm:-mt-11 md:-mt-14 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-5">
        <div className="flex items-end gap-3 sm:gap-4 min-w-0">
          <div
            className={cn(
              'size-16 sm:size-20 md:size-24 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-2xl shrink-0 border-4 border-background overflow-hidden',
              currentApp.logoUrl ? 'bg-card p-0' : 'p-3 sm:p-4',
              !currentApp.logoUrl && (currentApp.iconBg || 'bg-primary'),
              !currentApp.logoUrl && (currentApp.iconColor || 'text-primary-foreground')
            )}
          >
            {currentApp.logoUrl ? (
              <img src={currentApp.logoUrl} alt={currentApp.title} className="w-full h-full object-cover" />
            ) : (
              <AppIcon className="w-full h-full object-contain" />
            )}
          </div>

          <div className="space-y-1 min-w-0 pb-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-foreground tracking-tight truncate">
                {currentApp.title}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">
              {t('Oleh')} <span className="text-foreground font-semibold">{t(currentApp.developer)}</span> • {categoryLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0 pt-1 md:pt-0">
          {canEdit && (
            <Button
              size="default"
              variant="outline"
              onClick={onOpenEditDialog}
              className="h-11 sm:h-10 px-3.5 font-semibold text-xs gap-1.5 cursor-pointer bg-card hover:bg-accent border-border text-muted-foreground hover:text-foreground justify-center shrink-0 shadow-xs"
              title={t('Ubah deskripsi dan metadata aplikasi ini')}
            >
              <Edit3 className="w-3.5 h-3.5 text-primary" />
              <span>{t('Edit Info')}</span>
            </Button>
          )}

          {(() => {
            const canLaunchStandalone =
              !currentApp.voiceOnly || Boolean(currentApp.supportsStandalone);
            return (
              <>
                <Button
                  size="default"
                  variant={canLaunchStandalone ? 'outline' : 'default'}
                  onClick={() => onOpenSendToChannel(currentApp)}
                  className={
                    !canLaunchStandalone
                      ? 'h-11 sm:h-10 px-5 sm:px-6 font-bold text-sm gap-2 cursor-pointer shadow-md transition-transform active:scale-95 justify-center shrink-0 w-full sm:w-auto'
                      : 'h-11 sm:h-10 px-4 font-semibold text-sm gap-2 cursor-pointer bg-card hover:bg-accent border-border text-foreground justify-center shrink-0 shadow-xs w-full sm:w-auto'
                  }
                  title={
                    currentApp.voiceOnly && currentApp.supportsStandalone
                      ? t('Buka di Voice Channel atau pilih Luncurkan untuk mode standalone')
                      : currentApp.voiceOnly
                        ? t('Aplikasi ini hanya dapat dijalankan di Voice Channel')
                        : t('Buka atau kirim undangan aktivitas ke saluran colony')
                  }
                >
                  <Radio className={!canLaunchStandalone ? 'w-4 h-4' : 'w-4 h-4 text-primary'} />
                  <span>{currentApp.voiceOnly ? t('Buka di Voice Channel') : t('Buka di Saluran')}</span>
                </Button>

                {canLaunchStandalone && (
                  <Button
                    size="default"
                    variant="default"
                    onClick={() => onLaunchStandalone(currentApp)}
                    className="h-11 sm:h-10 px-5 sm:px-6 font-bold text-sm gap-2 cursor-pointer shadow-md transition-transform active:scale-95 justify-center shrink-0 w-full sm:w-auto"
                    title={t('Mulai dan jalankan aktivitas ini secara standalone')}
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span>{t('Luncurkan')}</span>
                  </Button>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
