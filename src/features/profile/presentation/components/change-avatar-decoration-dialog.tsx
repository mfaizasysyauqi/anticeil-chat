import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { AVATAR_DECORATIONS_LIST } from '@/features/profile/data/avatar-decorations';
import { SplitPaneDialog } from '@/shared/ui/split-pane-dialog';
import { shopApi, type ShopItem } from '@/features/shop/data/datasources/shop-api';
import { hasNectarThemeAccess } from '@/features/billing/lib/plan-entitlements';
import {
  buildShopFallback,
  resolveNectarDecorations,
  resolveShopDecorations,
} from '@/features/profile/presentation/components/avatar-decoration-dialog-options';
import { ChangeAvatarDecorationPreview } from '@/features/profile/presentation/components/change-avatar-decoration-preview';
import { ChangeAvatarDecorationSections } from '@/features/profile/presentation/components/change-avatar-decoration-sections';

interface ChangeAvatarDecorationDialogProps {
  open: boolean;
  onClose: () => void;
  currentDecoration?: string;
  onApply: (decorationId: string) => void;
  avatarUrl?: string | null;
  userName?: string;
  onOpenShop?: (category?: string) => void;
}

export const ChangeAvatarDecorationDialog: React.FC<ChangeAvatarDecorationDialogProps> = ({
  open,
  onClose,
  currentDecoration = 'none',
  onApply,
  avatarUrl,
  userName: _userName = 'User',
  onOpenShop,
}) => {
  const { t, locale } = useTranslation();
  const [selectedDecoration, setSelectedDecoration] = useState<string>(currentDecoration);
  const [shopDecorations, setShopDecorations] = useState<ShopItem[]>([]);
  const [ownedDecorations, setOwnedDecorations] = useState<ShopItem[]>([]);
  const [_isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedDecoration(currentDecoration || 'none');
      setIsLoading(true);

      Promise.all([
        shopApi.getItems('avatar_decoration'),
        shopApi.getInventory(),
      ])
        .then(([items, inv]) => {
          if (Array.isArray(items) && items.length > 0) {
            setShopDecorations(items);
          } else {
            // Fallback to static list
            setShopDecorations(buildShopFallback());
          }

          if (Array.isArray(inv)) {
            setOwnedDecorations(inv.filter((i) => i.category === 'avatar_decoration'));
          }
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [open, currentDecoration]);

  const nectarDecorations = resolveNectarDecorations(shopDecorations);

  const displayShopDecorations = resolveShopDecorations(shopDecorations);

  const hasNectarAccess = hasNectarThemeAccess();

  const isSelectedOwned =
    selectedDecoration === 'none' ||
    ownedDecorations.some((d) => d.id === selectedDecoration) ||
    (hasNectarAccess && nectarDecorations.some((d) => d.id === selectedDecoration));

  const selectedDecData =
    ownedDecorations.find((d) => d.id === selectedDecoration) ||
    shopDecorations.find((d) => d.id === selectedDecoration) ||
    AVATAR_DECORATIONS_LIST.find((d) => d.id === selectedDecoration);

  const selectedDecImageUrl =
    selectedDecData && ('gifUrl' in selectedDecData || 'previewIcon' in selectedDecData)
      ? ((selectedDecData as any).gifUrl || (selectedDecData as any).previewIcon || null)
      : null;

  const handleShopRedirect = () => {
    if (onOpenShop) {
      onOpenShop('avatar_decoration');
    } else {
      window.history.pushState({}, '', '/shop');
      window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
      window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
      window.dispatchEvent(new CustomEvent('anticeil:shop-category', { detail: 'avatar_decoration' }));
    }
    onClose();
  };

  const handleApply = () => {
    if (!isSelectedOwned && selectedDecoration !== 'none') {
      handleShopRedirect();
      return;
    }
    onApply(selectedDecoration);
    onClose();
  };

  return (
    <SplitPaneDialog
      open={open}
      onClose={onClose}
      title={t('Change Avatar Decoration')}
      size="2xl"
      onApply={handleApply}
      applyLabel={isSelectedOwned ? t('Apply') : t('Buka di Shop')}
      cancelLabel={t('Cancel')}
      preview={
        <ChangeAvatarDecorationPreview
          avatarUrl={avatarUrl}
          selectedDecoration={selectedDecoration}
          selectedDecImageUrl={selectedDecImageUrl}
          selectedDecData={selectedDecData}
          isSelectedOwned={isSelectedOwned}
          onShopRedirect={handleShopRedirect}
          locale={locale}
          t={t}
        />
      }
      footerActions={
        !isSelectedOwned && selectedDecoration !== 'none' ? (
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
              <ShoppingBag className="w-4 h-4" />
              <span>{t('Buka di Shop')}</span>
            </button>
          </div>
        ) : undefined
      }
    >
      <ChangeAvatarDecorationSections
        ownedDecorations={ownedDecorations}
        nectarDecorations={nectarDecorations}
        displayShopDecorations={displayShopDecorations}
        selectedDecoration={selectedDecoration}
        onSelectDecoration={setSelectedDecoration}
        onShopRedirect={handleShopRedirect}
        avatarUrl={avatarUrl}
        t={t}
      />
    </SplitPaneDialog>
  );
};
