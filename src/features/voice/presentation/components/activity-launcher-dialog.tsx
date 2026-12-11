import { Crown, Check, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import type { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface ActivityLauncherDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeAppId: string | null;
  currentActiveApp?: DiscordAppDefinition | null;
  onLaunchApp: (appId: string) => void;
  onStopActivity: () => void;
  isUpgradeModalOpen: boolean;
  setIsUpgradeModalOpen: (open: boolean) => void;
  onNavigateToBilling?: () => void;
  activeColony?: Colony | null;
}

/**
 * Menangani modal upgrade Nectar (paywall batas peserta panggilan).
 * Launcher aktivitas kini ditangani secara reusable oleh `AppsActivityPopover` di `CallControlsBar`.
 */
export function ActivityLauncherDialog({
  isUpgradeModalOpen,
  setIsUpgradeModalOpen,
  onNavigateToBilling,
}: ActivityLauncherDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={isUpgradeModalOpen} onOpenChange={setIsUpgradeModalOpen}>
      <DialogContent size="md" className="p-0 bg-background border border-border text-foreground overflow-hidden shadow-2xl">
        <div className="relative h-32 bg-gradient-to-br from-tier-nectar via-tier-nectar-mid to-tier-nectar-end p-6 flex flex-col justify-end overflow-hidden">
          <div className="hidden sm:block absolute right-16 -bottom-2 h-36 w-auto pointer-events-none drop-shadow-lg opacity-90">
            <img
              src="/atlas-full.png"
              alt={t('Atlas Mascot')}
              className="h-full w-auto object-contain select-none"
            />
          </div>
          <div className="absolute top-4 right-4 w-9 h-9 rounded-full bg-scrim/50 backdrop-blur-md flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-warning-300 animate-spin-slow" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-scrim/60 text-scrim-foreground backdrop-blur-md w-fit mb-1 border border-scrim-border">
            <Crown className="w-3.5 h-3.5 text-warning-300" /> ANTICEIL NECTAR
          </span>
          <h3 className="text-xl font-extrabold text-tier-nectar-foreground tracking-tight">
            {t('Batas Peserta Tercapai (Free Plan)')}
          </h3>
        </div>

        <div className="p-5 space-y-3.5">
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            {t('Paket')} <strong className="text-foreground">{t('Free')}</strong> {t('mendukung panggilan video & suara 1-on-1 gratis selamanya (maksimal 2 orang). Untuk menghubungkan')} <strong className="text-foreground">{t('3 orang atau lebih')}</strong> {t('dalam group call bersama tim Anda, silakan tingkatkan ke paket')} <strong className="text-primary font-semibold">Anticeil Nectar</strong>.
          </DialogDescription>

          <div className="space-y-2 rounded-xl bg-muted/40 p-3.5 border border-border text-xs">
            <div className="flex items-center gap-2 text-foreground/90">
              <Check className="w-4 h-4 text-primary shrink-0" />
              <span>{t('Group Video & Voice Call hingga 25+ peserta bersamaan')}</span>
            </div>
            <div className="flex items-center gap-2 text-foreground/90">
              <Check className="w-4 h-4 text-primary shrink-0" />
              <span>{t('High-Definition 1080p 60FPS Screen Sharing & Activities')}</span>
            </div>
            <div className="flex items-center gap-2 text-foreground/90">
              <Check className="w-4 h-4 text-primary shrink-0" />
              <span>{t('Anticeil Activity: YouTube Watch Together, Games, & Workflow Canvas')}</span>
            </div>
            <div className="flex items-center gap-2 text-foreground/90">
              <Check className="w-4 h-4 text-primary shrink-0" />
              <span>{t('Tanpa batas durasi panggilan (unlimited minutes)')}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsUpgradeModalOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              {t('Nanti Saja')}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setIsUpgradeModalOpen(false);
                if (onNavigateToBilling) {
                  onNavigateToBilling();
                } else {
                  window.location.href = '/platform/billing';
                }
              }}
              className="bg-gradient-to-r from-tier-nectar via-tier-nectar-mid to-tier-nectar-end hover:opacity-90 text-tier-nectar-foreground font-bold gap-1.5 shadow-md shadow-tier-nectar/25"
            >
              <Sparkles className="w-4 h-4" /> {t('Upgrade ke Nectar Sekarang')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
