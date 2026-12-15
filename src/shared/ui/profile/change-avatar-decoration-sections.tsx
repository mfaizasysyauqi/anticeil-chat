import type { ReactNode } from 'react';
import { Ban, Store, Lock, Sparkles } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import type { DecorationItem } from '@/shared/ui/profile/avatar-decoration-dialog-options.ts';

interface ChangeAvatarDecorationSectionsProps {
  ownedDecorations: DecorationItem[];
  nectarDecorations: DecorationItem[];
  displayShopDecorations: DecorationItem[];
  selectedDecoration: string;
  onSelectDecoration: (id: string) => void;
  onShopRedirect: () => void;
  avatarUrl?: string | null;
  t: (key: string, params?: Record<string, any>) => string;
  afterYourSection?: ReactNode;
}

export function ChangeAvatarDecorationSections({
  ownedDecorations,
  nectarDecorations,
  displayShopDecorations,
  selectedDecoration,
  onSelectDecoration,
  onShopRedirect,
  avatarUrl,
  t,
  afterYourSection,
}: ChangeAvatarDecorationSectionsProps) {
  return (
    <>
      {/* Section: Your Decorations */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground label-caps mb-2.5">
          {t('Your Decorations')}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          {/* None Button */}
          <button
            type="button"
            onClick={() => onSelectDecoration('none')}
            className={cn(
              'size-20 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all border',
              selectedDecoration === 'none'
                ? 'border-primary bg-primary/15 shadow-[0_0_12px_hsl(var(--primary)/0.35)]'
                : 'border-border/70 bg-card hover:bg-muted/60'
            )}
          >
            <Ban className="size-7 text-muted-foreground" />
            <span className="text-2xs font-semibold text-foreground">{t('None')}</span>
          </button>

          {/* Shop Button */}
          <button
            type="button"
            onClick={onShopRedirect}
            className="size-20 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer border border-border/70 bg-card hover:bg-muted/60 transition-colors"
          >
            <Store className="size-7 text-muted-foreground" />
            <span className="text-2xs font-semibold text-foreground">{t('Shop')}</span>
          </button>

          {/* User's Owned Decorations from Database */}
          {ownedDecorations.map((owned) => {
            const isSelected = selectedDecoration === owned.id;
            return (
              <button
                key={owned.id}
                type="button"
                onClick={() => onSelectDecoration(owned.id)}
                className={cn(
                  'size-20 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all border relative overflow-hidden p-2',
                  isSelected
                    ? 'border-primary bg-primary/15 shadow-[0_0_12px_hsl(var(--primary)/0.35)]'
                    : 'border-border/70 bg-card hover:bg-muted/60'
                )}
                title={owned.name}
              >
                <div className="relative size-10 flex items-center justify-center">
                  <AnticeilAvatarMannequin
                    size="md"
                    avatarUrl={avatarUrl}
                    decorationId={owned.id}
                    decorationImageUrl={owned.gifUrl || owned.previewIcon || null}
                  />
                </div>
                <span className="text-xss font-bold text-foreground truncate w-full text-center">
                  {owned.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {afterYourSection}

      {/* Section: Exclusive to Nitro / Nectar */}
      <div>
        <div className="flex items-center gap-1.5 mb-2.5">
          <Sparkles className="size-3.5 text-accent-pink-text" />
          <h3 className="text-xs font-bold text-muted-foreground label-caps">
            {t('Exclusive to Nitro')}
          </h3>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {nectarDecorations.map((item) => {
            const isSelected = selectedDecoration === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDecoration(item.id)}
                className={cn(
                  'aspect-square rounded-xl bg-card hover:bg-muted/70 border flex items-center justify-center relative cursor-pointer group transition-all p-2 overflow-hidden',
                  isSelected
                    ? 'border-primary bg-primary/15 shadow-[0_0_12px_hsl(var(--primary)/0.35)]'
                    : 'border-border/70'
                )}
                title={item.name}
              >
                {/* Top right badge */}
                <span className="absolute top-1.5 right-1.5 size-4 rounded-full bg-accent-pink/85 flex items-center justify-center z-30 shadow-xs">
                  <Sparkles className="size-2.5 text-accent-pink-foreground" />
                </span>

                <div className="relative size-20 sm:size-24 flex items-center justify-center">
                  <AnticeilAvatarMannequin
                    size="lg"
                    className="size-16 sm:size-20"
                    decorationId={item.id}
                    decorationImageUrl={item.animatedUrl || item.gifUrl || item.previewIcon || null}
                    decorationWebpUrl={item.webpUrl || null}
                    decorationStaticUrl={item.staticFrameSrc || null}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section: See What's in Shop (Connected to Database) */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-xs font-bold text-muted-foreground label-caps">
            {t("See What's in Shop")}
          </h3>
          <button
            type="button"
            onClick={onShopRedirect}
            className="text-2xs font-semibold text-primary hover:underline cursor-pointer flex items-center gap-1"
          >
            <Store className="size-3" />
            {t('Buka Shop Katalog')}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {displayShopDecorations.map((item) => {
            const isSelected = selectedDecoration === item.id;
            const isOwned = ownedDecorations.some((o) => o.id === item.id);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDecoration(item.id)}
                className={cn(
                  'aspect-square rounded-xl bg-card hover:bg-muted/70 border flex items-center justify-center relative cursor-pointer group transition-all p-2 overflow-hidden',
                  isSelected
                    ? 'border-primary bg-primary/15 shadow-[0_0_12px_hsl(var(--primary)/0.35)]'
                    : 'border-border/70'
                )}
                title={item.name}
              >
                {/* Lock or Owned badge */}
                {!isOwned && (
                  <span className="absolute top-1.5 right-1.5 size-4 rounded-full bg-scrim/85 flex items-center justify-center z-30 shadow-xs">
                    <Lock className="size-2.5 text-scrim-muted" />
                  </span>
                )}

                <div className="relative size-20 sm:size-24 flex items-center justify-center">
                  <AnticeilAvatarMannequin
                    size="lg"
                    className="size-16 sm:size-20"
                    decorationId={item.id}
                    decorationImageUrl={item.animatedUrl || item.gifUrl || item.previewIcon || null}
                    decorationWebpUrl={item.webpUrl || null}
                    decorationStaticUrl={item.staticFrameSrc || null}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
