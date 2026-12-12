import { Gem, Star, ShieldCheck, Heart } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';

export function ColonyBoostBenefits() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 pt-2">
      <h3 className="text-xl font-bold text-foreground text-center">
        {t('Give your community a Boost & be recognized')}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
          <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
            <Gem className="w-6 h-6 text-info-text" />
          </div>
          <div className="text-xs font-bold text-foreground">
            {t('Display your support with a Member List icon')}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
          <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
            <Star className="w-6 h-6 fill-info/40 text-info-text animate-pulse" />
          </div>
          <div className="text-xs font-bold text-foreground">
            {t('Unlock a profile badge that evolves over time')}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
          <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="text-xs font-bold text-foreground">
            {t('Get an exclusive Booster role')}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-center shadow-xs">
          <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mx-auto shadow-xs">
            <Heart className="w-6 h-6 fill-info/40" />
          </div>
          <div className="text-xs font-bold text-foreground">
            {t('Show support for your community')}
          </div>
        </div>
      </div>
    </div>
  );
}
