import React, { useState, useEffect } from 'react';
import { Ban, Store, Lock, ShoppingBag } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { NAMEPLATES_LIST } from '@/shared/contracts/profile/nameplates';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import {
  getDeclaredNameplateTextTone,
  getNameplateTextClassName,
  useNameplateTextTone,
} from '@/shared/ui/nameplate-text-tone';
import { SplitPaneDialog } from '@/shared/ui/split-pane-dialog';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import { shopNavigation } from '@/shared/utils/shop-navigation';

interface ChangeNameplateDialogProps {
  open: boolean;
  onClose: () => void;
  currentNameplate?: string;
  onApply: (nameplateId: string) => void;
  avatarUrl?: string | null;
  userName?: string;
  avatarDecoration?: string;
  onOpenShop?: (category?: string) => void;
}

export const ChangeNameplateDialog: React.FC<ChangeNameplateDialogProps> = ({
  open,
  onClose,
  currentNameplate = 'none',
  onApply,
  avatarUrl,
  userName = 'User',
  avatarDecoration = 'none',
  onOpenShop,
}) => {
  const { t, locale } = useTranslation();
  const [selectedNameplate, setSelectedNameplate] = useState<string>(currentNameplate);
  const [shopNameplates, setShopNameplates] = useState<ShopItem[]>([]);
  const [ownedNameplates, setOwnedNameplates] = useState<ShopItem[]>([]);
  const [_isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedNameplate(currentNameplate || 'none');
      setIsLoading(true);

      Promise.all([
        shopApi.getItems('nameplate'),
        shopApi.getInventory(),
      ])
        .then(([items, inv]) => {
          if (Array.isArray(items) && items.length > 0) {
            setShopNameplates(items);
          } else {
            // Fallback to static list if offline or empty
            setShopNameplates(
              NAMEPLATES_LIST.map((np) => ({
                id: np.id,
                name: np.name,
                category: 'nameplate',
                collection: 'Anticeil Originals',
                description: np.description,
                priceIdr: 0,
                priceDew: 160,
                allowDew: true,
                animatedUrl: np.animatedUrl,
                gifUrl: np.animatedUrl,
                webpUrl: np.webpUrl,
                staticFrameSrc: np.staticFrameSrc,
                previewIcon: np.staticFrameSrc,
              }))
            );
          }

          if (Array.isArray(inv)) {
            setOwnedNameplates(inv.filter((i) => i.category === 'nameplate'));
          }
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [open, currentNameplate]);

  const isSelectedOwned =
    selectedNameplate === 'none' ||
    ownedNameplates.some((p) => p.id === selectedNameplate);

  const handleShopRedirect = () => {
    if (onOpenShop) {
      onOpenShop('nameplate');
    } else {
      shopNavigation.navigateToShop({ category: 'nameplate' });
      window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
    }
    onClose();
  };

  const handleApply = () => {
    if (!isSelectedOwned && selectedNameplate !== 'none') {
      handleShopRedirect();
      return;
    }
    onApply(selectedNameplate);
    onClose();
  };

  const selectedPlateData =
    NAMEPLATES_LIST.find((n) => n.id === selectedNameplate) ||
    shopNameplates.find((n) => n.id === selectedNameplate);

  const selectedPlateImageUrl =
    selectedPlateData && ('gifUrl' in selectedPlateData || 'previewIcon' in selectedPlateData)
      ? (selectedPlateData as any).gifUrl || (selectedPlateData as any).previewIcon
      : undefined;
  const selectedTextTone = useNameplateTextTone({
    nameplateId: selectedNameplate,
    imageUrl: selectedPlateImageUrl,
  });

  const previewContent = (
    <div className="w-full">
      <div className="text-2xs font-bold text-muted-foreground label-caps mb-3 px-1">
        {t('Preview Member List')}
      </div>

      <div className="rounded-xl bg-background/80 p-4 flex flex-col gap-3 border border-border/60 shadow-inner">
        {/* Dummy Row 1 */}
        <div className="flex items-center gap-3 px-2 py-1 opacity-40">
          <div className="size-8 rounded-full bg-muted-foreground/30 shrink-0" />
          <div className="w-24 h-2.5 rounded-full bg-muted-foreground/25" />
        </div>

        {/* Active User Row 2 (with selected nameplate) */}
        <div
          className={cn(
            'flex items-center gap-3 px-2.5 py-1.5 rounded-xl relative overflow-hidden transition-all',
            selectedNameplate !== 'none'
              ? 'bg-gradient-to-r from-primary/20 via-accent-cyan/15 to-accent-indigo/20 border border-primary/40'
              : 'bg-muted/50 border border-transparent'
          )}
        >
          {selectedNameplate !== 'none' && (
            <NameplateRenderer
              nameplateId={selectedNameplate}
              imageUrl={selectedPlateImageUrl}
              playMode="always-once"
              playTrigger={selectedNameplate}
            />
          )}

          {/* Anticeil Mannequin Avatar with decoration and status dot */}
          <AnticeilAvatarMannequin
            size="md"
            avatarUrl={avatarUrl}
            statusDot
            statusColor="hsl(var(--status-online))"
            decorationId={avatarDecoration}
          />

          {/* Display Name */}
          <span
            className={cn(
              'font-bold text-sm select-none z-10 truncate',
              getNameplateTextClassName(selectedTextTone),
            )}
          >
            {userName}
          </span>
        </div>

        {/* Dummy Row 3 */}
        <div className="flex items-center gap-3 px-2 py-1 opacity-40">
          <div className="size-8 rounded-full bg-muted-foreground/30 shrink-0" />
          <div className="w-20 h-2.5 rounded-full bg-muted-foreground/25" />
        </div>

        {/* Dummy Row 4 */}
        <div className="flex items-center gap-3 px-2 py-1 opacity-40">
          <div className="size-8 rounded-full bg-muted-foreground/30 shrink-0" />
          <div className="w-28 h-2.5 rounded-full bg-muted-foreground/25" />
        </div>
      </div>
    </div>
  );

  return (
    <SplitPaneDialog
      open={open}
      onClose={onClose}
      title={t('Change Nameplate')}
      size="large"
      previewWidth="wide"
      onApply={handleApply}
      applyLabel={isSelectedOwned ? t('Apply') : t('Lihat di Shop')}
      cancelLabel={t('Cancel')}
      preview={previewContent}
      footerActions={
        !isSelectedOwned && selectedNameplate !== 'none' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg font-semibold text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={handleShopRedirect}
              className="px-6 py-2 rounded-lg font-semibold text-sm text-warning-foreground bg-gradient-to-r from-warning-solid to-accent-orange hover:opacity-90 transition-opacity cursor-pointer shadow-md flex items-center gap-1.5"
            >
              <ShoppingBag className="size-4" />
              <span>{t('Buka di Shop')}</span>
            </button>
          </div>
        ) : undefined
      }
    >
      {/* Section: Your Nameplates */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground label-caps mb-2.5">
          {t('Your Nameplates')}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          {/* None Button */}
          <button
            type="button"
            onClick={() => setSelectedNameplate('none')}
            className={cn(
              'size-20 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all border',
              selectedNameplate === 'none'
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
            onClick={handleShopRedirect}
            className="size-20 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer border border-border/70 bg-card hover:bg-muted/60 transition-colors"
          >
            <Store className="size-7 text-muted-foreground" />
            <span className="text-2xs font-semibold text-foreground">{t('Shop')}</span>
          </button>

          {/* User's Owned Nameplates from Database */}
          {ownedNameplates.map((owned) => {
            const isSelected = selectedNameplate === owned.id;
            return (
              <button
                key={owned.id}
                type="button"
                onClick={() => setSelectedNameplate(owned.id)}
                className={cn(
                  'w-28 h-20 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all border relative overflow-hidden p-2 text-left',
                  isSelected
                    ? 'border-primary bg-primary/20 ring-2 ring-primary/40 shadow-md'
                    : 'border-border/70 bg-card hover:bg-muted/60'
                )}
                title={owned.name}
              >
                <NameplateRenderer
                  nameplateId={owned.id}
                  imageUrl={owned.gifUrl || owned.previewIcon}
                />
                <span
                  className={cn(
                    'text-xss font-bold truncate w-full text-center relative z-10',
                    getNameplateTextClassName(getDeclaredNameplateTextTone(owned.id)),
                  )}
                >
                  {owned.name}
                </span>
                <span className="text-3xs text-success-text font-semibold relative z-10">
                  {t('Dimiliki')}
                </span>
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
            onClick={handleShopRedirect}
            className="text-2xs font-semibold text-primary hover:underline cursor-pointer flex items-center gap-1"
          >
            <Store className="size-3" />
            {t('Buka Shop Katalog')}
          </button>
        </div>

        <div className="space-y-2.5">
          {shopNameplates.map((plate) => {
            const isSelected = selectedNameplate === plate.id;
            const isOwned = ownedNameplates.some((o) => o.id === plate.id);

            return (
              <button
                key={plate.id}
                type="button"
                onClick={() => setSelectedNameplate(plate.id)}
                className={cn(
                  'w-full h-12 rounded-xl border flex items-center justify-between px-3 relative overflow-hidden transition-all cursor-pointer group text-left bg-card',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/40 shadow-[0_0_12px_hsl(var(--primary)/0.35)]'
                    : 'border-border/70 hover:border-border'
                )}
                title={`${plate.name} - ${plate.priceDew ? `${plate.priceDew} Dew` : `Rp ${plate.priceIdr?.toLocaleString()}`}`}
              >
                <NameplateRenderer
                  nameplateId={plate.id}
                  imageUrl={plate.animatedUrl || plate.gifUrl || plate.previewIcon}
                  webpUrl={plate.webpUrl}
                  staticUrl={plate.staticFrameSrc}
                />

                {/* Left: Discord Mock Member Pill: Anticeil Mannequin Avatar + Placeholder bar */}
                <div className="flex items-center gap-2.5 relative z-10 pointer-events-none">
                  <AnticeilAvatarMannequin
                    size="xs"
                    statusDot
                    statusColor="hsl(var(--status-online))"
                  />
                  <div className="w-20 sm:w-28 h-2 rounded-full bg-scrim-foreground/20 shrink-0" />
                </div>

                {/* Right: Lock with price or Owned badge */}
                <div className="relative z-10 flex items-center gap-1.5 shrink-0 pointer-events-none">
                  {isOwned ? (
                    <span className="text-xss font-bold text-success-text bg-success/15 px-2 py-0.5 rounded-full border border-success/30">
                      {t('Dimiliki')}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1 bg-scrim/80 backdrop-blur-xs px-2 py-0.5 rounded-full border border-scrim-border text-scrim-muted">
                      <Lock className="size-2.5 text-scrim-muted" />
                      <span className="text-xss font-bold text-scrim-foreground">
                        {plate.priceDew ? `${plate.priceDew} Dew` : `Rp ${plate.priceIdr?.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}`}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </SplitPaneDialog>
  );
};

