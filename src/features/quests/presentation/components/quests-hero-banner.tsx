import React from 'react';
import { Check, Sparkles, ArrowRight, Play, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { QuestItem } from '@/features/quests/data/datasources/quests-api';

export interface QuestsHeroBannerProps {
  heroQuest: QuestItem;
  isAdmin: boolean;
  onClaimReward: (quest: QuestItem) => void;
  onProgressQuest: (quest: QuestItem) => void;
  onAcceptQuest: (quest: QuestItem) => void;
  onOpenEditQuest: (quest: QuestItem) => void;
  onDeleteQuest: (e: React.MouseEvent, questId: string) => void;
}

export function QuestsHeroBanner({
  heroQuest,
  isAdmin,
  onClaimReward,
  onProgressQuest,
  onAcceptQuest,
  onOpenEditQuest,
  onDeleteQuest,
}: QuestsHeroBannerProps) {
  const { t } = useTranslation();

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/25 via-card to-background border border-primary/30 p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6 shadow-xl">
      <div className="space-y-2 sm:space-y-2.5 max-w-xl z-10">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary/20 text-primary border border-primary/30">
            <Sparkles className="w-3 h-3" /> {heroQuest.badge || t('QUEST UNGGULAN')}
          </span>
          <span className="text-2xs font-semibold text-muted-foreground">
            {heroQuest.promoter}
          </span>
        </div>

        <h2 className="text-xl sm:text-3xl font-black text-foreground tracking-tight">
          {heroQuest.title}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {heroQuest.subtitle}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <div className="px-2.5 sm:px-3 py-1 rounded-md bg-currency-dew/15 border border-currency-dew/30 text-currency-dew-text text-xs font-black flex items-center gap-1.5 shadow-xs">
            <span>💧</span>
            <span>{t('+{{amount}} Dew (F2P Money)', { amount: heroQuest.rewardDew })}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3 z-10 shrink-0 w-full md:w-auto">
        {heroQuest.status === 'completed' ? (
          <Button
            size="lg"
            onClick={() => onClaimReward(heroQuest)}
            className="flex-1 md:flex-initial font-bold h-10 sm:h-11 px-5 sm:px-6 gap-2 cursor-pointer shadow-lg bg-success-solid hover:bg-success-solid/90 text-success-foreground animate-pulse justify-center"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('Klaim 💧')} {heroQuest.rewardDew} {t('Dew')}</span>
          </Button>
        ) : heroQuest.status === 'in_progress' ? (
          <Button
            size="lg"
            onClick={() => onProgressQuest(heroQuest)}
            className="flex-1 md:flex-initial font-bold h-10 sm:h-11 px-5 sm:px-6 gap-2 cursor-pointer shadow-lg bg-primary hover:bg-primary/90 text-primary-foreground justify-center"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{heroQuest.actionLabel || t('Lanjutkan Quest')}</span>
          </Button>
        ) : heroQuest.status === 'claimed' ? (
          <div className="h-10 sm:h-11 px-4 sm:px-6 rounded-md bg-success/15 border border-success/30 text-success-text font-bold flex items-center gap-2 text-xs sm:text-sm">
            <Check className="w-4 h-4 stroke-[3]" />
            <span>{t('Hadiah Sudah Diklaim')}</span>
          </div>
        ) : (
          <Button
            size="lg"
            onClick={() => onAcceptQuest(heroQuest)}
            className="flex-1 md:flex-initial font-bold h-10 sm:h-11 px-5 sm:px-6 gap-2 cursor-pointer shadow-lg justify-center"
          >
            <span>{t('Terima Quest')}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        )}

        {isAdmin && (
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenEditQuest(heroQuest)}
              className="h-10 sm:h-11 px-3 text-xs font-semibold gap-1 cursor-pointer bg-card/60 backdrop-blur-xs"
              title={t('Edit Quest')}
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => onDeleteQuest(e, heroQuest.id)}
              className="h-10 sm:h-11 px-3 text-xs font-semibold gap-1 cursor-pointer bg-card/80 hover:bg-destructive-solid border border-border/70 hover:border-destructive text-destructive-text hover:text-destructive-foreground backdrop-blur-xs transition-colors shadow-xs"
              title={t('Hapus Quest')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>

      <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-radial from-primary/10 via-transparent to-transparent pointer-events-none" />
    </div>
  );
}
