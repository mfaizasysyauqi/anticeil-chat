import { Check, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { QuestItem } from '@/features/quests/data/datasources/quests-api';

export interface QuestCardProps {
  quest: QuestItem;
  isAdmin: boolean;
  handleAcceptQuest: (quest: QuestItem) => void;
  handleProgressQuest: (quest: QuestItem) => void;
  handleClaimReward: (quest: QuestItem) => void;
  handleOpenEditQuest: (quest: QuestItem) => void;
  handleDeleteQuest: (e: React.MouseEvent, questId: string) => void;
}

export function QuestCard({
  quest,
  isAdmin,
  handleAcceptQuest,
  handleProgressQuest,
  handleClaimReward,
  handleOpenEditQuest,
  handleDeleteQuest,
}: QuestCardProps) {
  const { t } = useTranslation();
    const percent = Math.min(100, Math.round((quest.progress / quest.target) * 100));

    return (
      <div
        key={quest.id}
        className="rounded-xl border border-border bg-card flex flex-col justify-between overflow-hidden shadow-xs hover:border-primary/50 transition-all group relative"
      >
        {/* Quest Artwork Banner */}
        <div className="relative h-28 sm:h-36 bg-card overflow-hidden">
          <img
            src={quest.coverUrl}
            alt={quest.title}
            className="size-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-70"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/60 to-transparent" />

          {quest.badge && (
            <span className="absolute top-2.5 left-2.5 text-[9px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30 backdrop-blur-md">
              {quest.badge}
            </span>
          )}

          {/* Edit & Delete Buttons (Fullstack CRUD) */}
          {isAdmin && (
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEditQuest(quest);
                }}
                className="size-6 sm:size-7 rounded-md bg-background/80 hover:bg-background border border-border/60 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer shadow-xs backdrop-blur-md"
                title={t('Edit Quest')}
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => handleDeleteQuest(e, quest.id)}
                className="size-6 sm:size-7 rounded-md bg-background/90 hover:bg-destructive-solid border border-border/80 hover:border-destructive text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-all cursor-pointer shadow-sm hover:shadow-destructive/30 backdrop-blur-md"
                title={t('Hapus Quest')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <span className="absolute bottom-2.5 left-2.5 text-[9px] sm:text-xss font-semibold text-muted-foreground uppercase tracking-wider truncate max-w-[70%]">
            {quest.promoter}
          </span>
        </div>

        {/* Quest Body */}
        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="space-y-1">
            <h4 className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
              {quest.title}
            </h4>
            <p className="text-2xs sm:text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {quest.subtitle}
            </p>
          </div>

          {/* Reward Box with Glowing Dew Gem */}
          <div className="p-2 sm:p-2.5 rounded-lg bg-currency-dew/10 border border-currency-dew/30 flex items-center justify-between gap-1.5 sm:gap-2 shadow-xs">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <div className="size-6 sm:size-7 rounded-md bg-currency-dew/20 border border-currency-dew/40 flex items-center justify-center text-xs sm:text-sm shadow-xs shrink-0 animate-pulse">
                💧
              </div>
              <div className="min-w-0">
                <div className="text-2xs sm:text-xs font-black text-currency-dew-text truncate">
                  {t('Claim {{amount}} Dew', { amount: quest.rewardDew })}
                </div>
                <div className="text-[9px] sm:text-xss font-semibold text-muted-foreground truncate">
                  {t('Free-to-Play Currency')}
                </div>
              </div>
            </div>
            <span className="text-[9px] sm:text-xss font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
              1.0x
            </span>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-xss sm:text-2xs font-medium text-muted-foreground">
              <span className="truncate mr-1">
                {quest.progress} / {quest.target} {quest.unit}
              </span>
              <span className="shrink-0">{percent}%</span>
            </div>
            <div className="h-1.5 w-full bg-muted/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 rounded-full"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-1.5 sm:gap-2">
            {quest.status === 'completed' ? (
              <Button
                size="sm"
                onClick={() => handleClaimReward(quest)}
                className="w-full h-8 text-xs font-bold bg-success-solid hover:bg-success-solid/90 text-success-foreground cursor-pointer shadow-md animate-bounce"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1" />
                <span>{t('Klaim 💧')} {quest.rewardDew} {t('Dew')}</span>
              </Button>
            ) : quest.status === 'in_progress' ? (
              <div className="w-full flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleProgressQuest(quest)}
                  className="flex-1 h-8 text-xs font-semibold cursor-pointer"
                >
                  <span>{quest.actionLabel || t('Jalankan')}</span>
                </Button>
                {isAdmin && (
                  <Button
                    size="sm"
                    onClick={() => handleProgressQuest(quest)}
                    className="h-8 px-3 text-xs font-semibold cursor-pointer"
                    title={t('Simulasi Progress (Admin)')}
                  >
                    +1
                  </Button>
                )}
              </div>
            ) : quest.status === 'claimed' ? (
              <div className="w-full h-8 rounded-md bg-muted/50 border border-border/60 text-muted-foreground font-semibold flex items-center justify-center gap-1.5 text-xs">
                <Check className="w-3.5 h-3.5 text-success-text stroke-[3]" />
                <span>{t('Hadiah Telah Diklaim')}</span>
              </div>
            ) : (
              <Button
                size="sm"
                onClick={() => handleAcceptQuest(quest)}
                className="w-full h-8 text-xs font-semibold cursor-pointer shadow-xs"
              >
                <span>{t('Accept Quest')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
}
