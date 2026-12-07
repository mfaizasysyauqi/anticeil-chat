import React, { useState, useEffect, useMemo } from 'react';
import { Ban, Store, Lock, Sparkles } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { cn, formatUsername } from '@/lib/utils';
import { SplitPaneDialog } from '@/components/ui/split-pane-dialog';
import { CosmeticMedia } from '@/components/ui/smart-gif-image';
import { ProfilePopupSkeleton } from '@/components/ui/profile-popup-skeleton';
import { AvatarDecorationRenderer } from './avatar-decoration-renderer';
import { DisplayNameText } from './display-name-text';
import { ProfileEffectOverlay } from './profile-cosmetic-overlay';
import { shopApi, type ShopItem } from '@/features/shop/api/shop-api';
import { hasNectarThemeAccess } from '@/features/billing/lib/plan-entitlements';
import {
  EFFECT_OPTIONS,
  FRAME_OPTIONS,
  PROFILE_EFFECT_BG_MAP,
  getBuiltinBlenderMedia,
  getProfileFrameClassName,
} from '../data/profile-constants';

export interface ChangeProfileCosmeticDialogProps {
  mode: 'effect' | 'frame';
  open: boolean;
  onClose: () => void;
  currentValue?: string;
  onApply: (id: string) => void;
  userName: string;
  userId?: string;
  displayNameStyle?: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarDecoration?: string;
  nameplate?: string;
  bannerColor?: string;
  bannerUrl?: string | null;
  themePrimary?: string;
  themeAccent?: string;
  profileEffect?: string;
  profileFrame?: string;
  onOpenShop?: (category?: string) => void;
}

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
  nameplate,
  bannerColor,
  bannerUrl,
  themePrimary,
  themeAccent,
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
      window.history.pushState({}, '', '/shop');
      window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
      window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
      window.dispatchEvent(new CustomEvent('anticeil:shop-category', { detail: category }));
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

  const renderTile = (item: ShopItem, badgeType?: 'nectar' | 'lock') => {
    const isSelected = selectedId === item.id;
    const itemMediaUrl =
      item.animatedUrl ||
      item.gifUrl ||
      item.previewIcon ||
      getBuiltinBlenderMedia(item.id)?.apng ||
      null;
    const bgVisual = isEffect
      ? PROFILE_EFFECT_BG_MAP[item.id] || 'bg-gradient-to-br from-primary/20 to-card'
      : 'bg-muted/30';
    const frameBorder = !isEffect ? getProfileFrameClassName(item.id, 'border') || 'border-border' : 'border-border/70';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setSelectedId(item.id)}
        title={item.name}
        className={cn(
          'relative aspect-square rounded-xl border-2 p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer overflow-hidden',
          bgVisual,
          isSelected
            ? 'border-primary ring-2 ring-primary/30 bg-primary/10'
            : cn(frameBorder, 'hover:border-foreground/40'),
        )}
      >
        {badgeType === 'nectar' ? (
          <span className="self-end size-4 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center z-10">
            <Sparkles className="w-2.5 h-2.5 text-primary" />
          </span>
        ) : badgeType === 'lock' ? (
          <span className="self-end size-4 rounded-full bg-background/80 border border-border flex items-center justify-center z-10">
            <Lock className="w-2.5 h-2.5 text-muted-foreground" />
          </span>
        ) : (
          <span className="h-3" />
        )}

        <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden my-0.5">
          <div className="scale-[0.54] origin-center pointer-events-none">
            <ProfilePopupSkeleton
              size="xs"
              playMode="idle"
              effectId={isEffect ? item.id : undefined}
              effectImageUrl={isEffect ? itemMediaUrl : undefined}
              frameId={!isEffect ? item.id : undefined}
              frameImageUrl={!isEffect ? itemMediaUrl : undefined}
            />
          </div>
        </div>

        <span className="text-[10px] font-semibold text-foreground truncate w-full text-center z-10">
          {item.name}
        </span>
      </button>
    );
  };

  return (
    <SplitPaneDialog
      open={open}
      onClose={onClose}
      title={isEffect ? t('Change Profile Effect') : t('Change Profile Frame')}
      cancelLabel={t('Batal')}
      applyLabel={isSelectedOwned ? t('Apply') : t('Lihat di Shop')}
      onApply={handleApply}
      preview={
        (() => {
          const activeEffect = isEffect ? selectedId : profileEffect;
          const activeFrame = isEffect ? profileFrame : selectedId;
          const frameCls =
            activeFrame && activeFrame !== 'none'
              ? getProfileFrameClassName(activeFrame, 'border')
              : 'border border-border';

          return (
            <div className="flex items-center justify-center h-full">
              <div
                className={cn(
                  'relative w-full max-w-[260px] rounded-2xl bg-card overflow-hidden shadow-xl transition-all',
                  frameCls,
                )}
              >
                {activeEffect && activeEffect !== 'none' && (
                  <ProfileEffectOverlay
                    effectId={activeEffect}
                    imageUrl={isEffect ? selectedMediaUrl : null}
                    playMode="always-once"
                    playTrigger={selectedId}
                  />
                )}
                {!isEffect && (selectedMediaUrl || getBuiltinBlenderMedia(activeFrame)?.apng) && (
                  <CosmeticMedia
                    src={selectedMediaUrl || getBuiltinBlenderMedia(activeFrame)?.apng}
                    webpSrc={selectedItemData?.webpUrl || getBuiltinBlenderMedia(activeFrame)?.webp}
                    staticSrc={selectedItemData?.staticFrameSrc || getBuiltinBlenderMedia(activeFrame)?.png}
                    playMode="always-once"
                    playTrigger={selectedId}
                    alt={selectedItemData?.name || 'Frame'}
                    className="absolute inset-0 size-full object-cover pointer-events-none z-20"
                  />
                )}
                {/* Banner */}
                <div
                  className="h-20 w-full bg-cover bg-center"
                  style={{
                    backgroundColor: bannerColor || 'var(--profile-default-banner)',
                    backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                  }}
                />
                {/* Avatar + Info */}
                <div className="relative z-20 px-4 pb-4 -mt-9 space-y-3">
                  <div className="relative size-16 rounded-full border-4 border-card bg-muted overflow-visible">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={userName} className="size-full rounded-full object-cover" />
                    ) : (
                      <div className="size-full rounded-full flex items-center justify-center text-sm font-bold text-foreground bg-primary/20">
                        {userName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    {avatarDecoration && avatarDecoration !== 'none' && (
                      <AvatarDecorationRenderer decorationId={avatarDecoration} size="md" />
                    )}
                    <span className="absolute bottom-0 right-0 size-4 rounded-full bg-status-online border-2 border-card" />
                  </div>
                  <div className="space-y-0.5">
                    <DisplayNameText
                      name={userName}
                      userId={userId}
                      displayNameStyle={displayNameStyle}
                      className="text-sm font-bold text-foreground truncate block"
                    />
                    <div className="text-xs text-muted-foreground truncate">
                      {formatUsername(username || userName.toLowerCase().replace(/\s+/g, ''))}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="w-full h-8 rounded-lg bg-primary text-primary-foreground text-xs font-semibold pointer-events-none"
                  >
                    {t('Example Button')}
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      }
    >
      <div className="space-y-4">
        {/* Your Effects / Frames */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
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
              <Ban className="w-5 h-5 text-muted-foreground" />
              <span className="text-[11px] font-semibold text-foreground">{t('None')}</span>
            </button>

            <button
              type="button"
              onClick={handleShopRedirect}
              className="aspect-square rounded-xl border border-border bg-card hover:bg-muted/60 p-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Store className="w-5 h-5 text-muted-foreground" />
              <span className="text-[11px] font-semibold text-foreground">{t('Shop')}</span>
            </button>

            {ownedItems.map((item) => renderTile(item))}
          </div>
        </div>

        {/* Exclusive to Nectar (for Effects) */}
        {nectarItems.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('Exclusive to Nectar')}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {nectarItems.map((item) => renderTile(item, 'nectar'))}
            </div>
          </div>
        )}

        {/* See What's in Shop */}
        {catalogItems.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {t("See What's in Shop")}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {catalogItems.map((item) => renderTile(item, 'lock'))}
            </div>
          </div>
        )}
      </div>
    </SplitPaneDialog>
  );
};
