import { Gem } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface ColonyBoostColonyListProps {
  coloniesList: Colony[];
  boostedColonies: Record<string, number>;
  onBoostColony: (colony: Colony) => void;
}

export function ColonyBoostColonyList({
  coloniesList,
  boostedColonies,
  onBoostColony,
}: ColonyBoostColonyListProps) {
  const { t } = useTranslation();

  return (
    <div id="my-colonies-boost-section" className="space-y-3 pt-2">
      <h3 className="text-sm font-bold text-foreground">
        {t('Your Boosts & Supported Colonies')}
      </h3>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        {coloniesList.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <div className="text-xs font-bold text-foreground">
              {t('Belum ada Colony yang diikuti')}
            </div>
            <p className="text-2xs text-muted-foreground">
              {t('Buat atau gabung ke sebuah Colony terlebih dahulu untuk menerapkan Colony Boost.')}
            </p>
          </div>
        ) : (
          coloniesList.map((colony) => {
            const userBoostCount = boostedColonies[colony.id] || 0;
            return (
              <div
                key={colony.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-2xl bg-muted/80 border border-border flex items-center justify-center text-sm font-bold text-foreground select-none shadow-2xs">
                    {colony.initials || '🛡️'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">
                        {colony.name}
                      </span>
                      <span className="text-xss font-bold px-1.5 py-0.5 rounded bg-info/10 text-info-text border border-info/20">
                        {t('Level {{level}}', { level: colony.boostTier || 0 })}
                      </span>
                    </div>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      {userBoostCount} {t('boosts aktif bulan ini')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    size="sm"
                    onClick={() => onBoostColony(colony)}
                    className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-xs h-8 px-3 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Gem className="w-3.5 h-3.5 fill-current" />
                    <span>{t('Boost Colony')}</span>
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
