import React, { useState, useEffect, useMemo } from 'react';
import { Ban, Store } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { SplitPaneDialog, SplitPaneInlinePreview } from '@/shared/ui/split-pane-dialog';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import { shopNavigation } from '@/shared/utils/shop-navigation';
import { hasNectarThemeAccess } from '@/shared/contracts/billing/plan-entitlements';
import {
  EFFECT_OPTIONS,
  FRAME_OPTIONS,
  getBuiltinBlenderMedia,
} from '@/shared/contracts/profile/profile-constants';
import { ChangeProfileCosmeticTile } from '@/shared/ui/profile/change-profile-cosmetic-tile.tsx';
import { ChangeProfileCosmeticPreview } from '@/shared/ui/profile/change-profile-cosmetic-preview.tsx';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import type { ChangeProfileCosmeticDialogProps } from '@/shared/ui/profile/change-profile-cosmetic-dialog-types.ts';

export const ChangeProfileCosmeticDialog: React.FC<ChangeProfileCosmeticDialogProps> = ({
  mode,
  open,
  onClose,
  currentValue = 'none',
  onApply,
  userName,
  userId,
  displayNameStyle,
  username,
  avatarUrl,
  avatarDecoration,
  bannerColor,
  bannerUrl,
  themePrimary: _themePrimary,
  themeAccent: _themeAccent,
  profileEffect,
  profileFrame,
  onOpenShop,
}) => {
  const { t } = useTranslation();
  const isEffect = mode === 'effect';
  const [selectedId, setSelectedId] = useState<string>(currentValue || 'none');
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [ownedItems, setOwnedItems] = useState<ShopItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setSelectedId(currentValue || 'none');
    const category = isEffect ? 'profile_effect' : 'profile_frame';
    const fallbackList = (isEffect ? EFFECT_OPTIONS : FRAME_OPTIONS)
      .filter((item) => item.id !== 'none')
      .map((item, idx) => {
        const media = getBuiltinBlenderMedia(item.id);
        return {
          id: item.id,
          name: item.label,
          category,
          collection: !isEffect && idx === 0 ? 'Nectar Exclusive' : 'Anticeil Originals',
          description: '',
          priceIdr: 0,
          priceDew: 140,
          allowDew: true,
          animatedUrl: media?.apng,
          gifUrl: media?.apng,
          webpUrl: media?.webp,
          staticFrameSrc: media?.png,
          previewIcon: media?.png,
        };
      });

    Promise.all([shopApi.getItems(category), shopApi.getInventory()]).then(([items, inv]) => {
      if (Array.isArray(items) && items.length > 0) {
        setShopItems(items);
      } else {
        setShopItems(fallbackList);
      }
      if (Array.isArray(inv)) {
        setOwnedItems(inv.filter((i) => i.category === category));
      }
    });
  }, [open, currentValue, isEffect]);

  const nectarItems = useMemo(
    () =>
      isEffect
        ? shopItems.filter(
            (item) =>
              item.collection?.toLowerCase().includes('nectar') ||
              item.badge?.toLowerCase().includes('nectar'),
          )
        : [],
    [isEffect, shopItems],
  );

  const catalogItems = useMemo(
    () =>
      shopItems.filter(
        (item) =>
          !nectarItems.some((n) => n.id === item.id) &&
          !ownedItems.some((o) => o.id === item.id),
      ),
    [shopItems, nectarItems, ownedItems],
  );

  const handleShopRedirect = () => {
    const category = isEffect ? 'profile_effect' : 'profile_frame';
    if (onOpenShop) {
      onOpenShop(category);
    } else {
      shopNavigation.navigateToShop({ category });
      window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
    }
    onClose();
  };

  const hasNectarAccess = hasNectarThemeAccess();
  const isSelectedOwned =
    selectedId === 'none' ||
    ownedItems.some((o) => o.id === selectedId) ||
    (hasNectarAccess && nectarItems.some((n) => n.id === selectedId));

  const selectedItemData =
    ownedItems.find((o) => o.id === selectedId) ||
    shopItems.find((s) => s.id === selectedId);
  const selectedMediaUrl =
    selectedItemData?.animatedUrl ||
    selectedItemData?.gifUrl ||
    selectedItemData?.previewIcon ||
    getBuiltinBlenderMedia(selectedId)?.apng ||
    null;

  const handleApply = () => {
    if (!isSelectedOwned && selectedId !== 'none') {
      handleShopRedirect();
      return;
    }
    onApply(selectedId);
    onClose();
  };

  const previewContent = (
    <ChangeProfileCosmeticPreview
      isEffect={isEffect}
      selectedId={selectedId}
      profileEffect={profileEffect}
      profileFrame={profileFrame}
      selectedMediaUrl={selectedMediaUrl}
      bannerColor={bannerColor}
      bannerUrl={bannerUrl}
      avatarUrl={avatarUrl}
      userName={userName}
      avatarDecoration={avatarDecoration}
      userId={userId}
      displayNameStyle={displayNameStyle}
      username={username}
    />
  );

  return (
    <SplitPaneDialog
      open={open}
      onClose={onClose}
      title={isEffect ? t('Change Profile Effect') : t('Change Profile Frame')}
      size="3xl"
      previewWidth={PROFILE_CARD_LAYOUT.PREVIEW_PANE_WIDTH_PX}
      cancelLabel={t('Batal')}
      applyLabel={isSelectedOwned ? t('Apply') : t('Lihat di Shop')}
      onApply={handleApply}
      preview={previewContent}
    >
      <div className="space-y-4">
        {/* Your Effects / Frames */}
        <div className="space-y-2">
          <span className="text-2xs font-bold label-caps text-muted-foreground">
            {isEffect ? t('Your Effects') : t('Your Frames')}
          </span>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSelectedId('none')}
              className={cn(
                'aspect-square rounded-xl border-2 p-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer bg-card',
                selectedId === 'none'
                  ? 'border-primary ring-2 ring-primary/30'
                  : 'border-border hover:border-foreground/40',
              )}
            >
              <Ban className="size-5 text-muted-foreground" />
              <span className="text-2xs font-semibold text-foreground">{t('None')}</span>
            </button>

            <button
              type="button"
              onClick={handleShopRedirect}
              className="aspect-square rounded-xl border border-border bg-card hover:bg-muted/60 p-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Store className="size-5 text-muted-foreground" />
              <span className="text-2xs font-semibold text-foreground">{t('Shop')}</span>
            </button>

            {ownedItems.map((item) => (
              <ChangeProfileCosmeticTile
                key={item.id}
                item={item}
                isEffect={isEffect}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            ))}
          </div>
        </div>

        <SplitPaneInlinePreview previewWidth={PROFILE_CARD_LAYOUT.PREVIEW_PANE_WIDTH_PX}>
          {previewContent}
        </SplitPaneInlinePreview>

        {/* Exclusive to Nectar (for Effects) */}
        {nectarItems.length > 0 && (
          <div className="space-y-2">
            <span className="text-2xs font-bold label-caps text-muted-foreground">
              {t('Exclusive to Nectar')}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {nectarItems.map((item) => (
                <ChangeProfileCosmeticTile
                  key={item.id}
                  item={item}
                  badgeType="nectar"
                  isEffect={isEffect}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              ))}
            </div>
          </div>
        )}

        {/* See What's in Shop */}
        {catalogItems.length > 0 && (
          <div className="space-y-2">
            <span className="text-2xs font-bold label-caps text-muted-foreground">
              {t("See What's in Shop")}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {catalogItems.map((item) => (
                <ChangeProfileCosmeticTile
                  key={item.id}
                  item={item}
                  badgeType="lock"
                  isEffect={isEffect}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </SplitPaneDialog>
  );
};

export type { ChangeProfileCosmeticDialogProps };

