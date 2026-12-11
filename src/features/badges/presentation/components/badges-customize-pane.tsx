import { ArrowUp, ArrowDown, RotateCcw, Check, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { BadgeArtwork } from '@/features/badges/presentation/components/badge-artwork';
import { UserBadgeStrip } from '@/features/badges/presentation/components/user-badge-strip';
import type { UserBadgeItem } from '@/features/badges/domain/entities/index';

export interface BadgesCustomizePaneProps {
  previewCustomizedBadges: UserBadgeItem[];
  orderedCustomizeBadges: UserBadgeItem[];
  draftHidden: string[];
  isSavingPrefs: boolean;
  onMoveOrder: (id: string, dir: -1 | 1) => void;
  onToggleVisible: (id: string) => void;
  onReset: () => void;
  onCancel: () => void;
  onSave: () => void;
}

export function BadgesCustomizePane({
  previewCustomizedBadges,
  orderedCustomizeBadges,
  draftHidden,
  isSavingPrefs,
  onMoveOrder,
  onToggleVisible,
  onReset,
  onCancel,
  onSave,
}: BadgesCustomizePaneProps) {
  const { t } = useTranslation();
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="p-5 sm:p-6 flex-1 overflow-y-auto custom-scrollbar space-y-5">
        <div className="space-y-1 pr-8">
          <h3 className="text-lg font-extrabold tracking-tight text-foreground">
            {t('Customize Your Badges')}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t('Choose which unlocked badges appear on your profile and reorder them.')}
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2">
          <div className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
            {t('Profile Preview')}
          </div>
          {previewCustomizedBadges.some((b) => b.visibleOnProfile) ? (
            <UserBadgeStrip badges={previewCustomizedBadges} maxVisible={12} size="sm" />
          ) : (
            <div className="text-xs text-muted-foreground italic">
              {t('No visible badges selected.')}
            </div>
          )}
        </div>

        <div className="space-y-2">
          {orderedCustomizeBadges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
              {t('Unlock at least one badge first to customize your profile display.')}
            </div>
          ) : (
            orderedCustomizeBadges.map((b, idx) => {
              const isVisible = !draftHidden.includes(b.id);
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/70 bg-card/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-background border border-border/60 flex items-center justify-center shrink-0">
                      <BadgeArtwork
                        badgeId={b.id}
                        tierIndex={Math.max(0, b.currentTierIndex)}
                        color={b.currentTierColor}
                        size="sm"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground truncate">
                        {b.title}
                      </div>
                      <div className="text-2xs text-muted-foreground truncate">
                        {b.category} • {b.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => onMoveOrder(b.id, -1)}
                      className="h-7 w-7 cursor-pointer"
                      title={t('Geser ke atas')}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === orderedCustomizeBadges.length - 1}
                      onClick={() => onMoveOrder(b.id, 1)}
                      className="h-7 w-7 cursor-pointer"
                      title={t('Geser ke bawah')}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                    <Switch
                      checked={isVisible}
                      onCheckedChange={() => onToggleVisible(b.id)}
                      aria-label={b.name}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="p-4 border-t border-border/70 flex items-center justify-between gap-2 bg-card/40 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="text-xs gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('Reset Default')}</span>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSavingPrefs}
            onClick={onSave}
            className="text-xs font-semibold gap-1.5 cursor-pointer"
          >
            {isSavingPrefs ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{t('Simpan')}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
