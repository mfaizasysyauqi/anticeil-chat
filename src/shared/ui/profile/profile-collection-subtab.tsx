import { useState } from 'react';
import { Check, Package, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS, SHOP_BUNDLE_CHILDREN, SHOP_ITEM_SLOT_BY_CATEGORY } from '@/shared/contracts/shop/shop-constants';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import type { UserProfileEquipPatch, UserProfileWidgets } from '@/shared/contracts/profile/profile';
import { ShopItemCardArtwork } from '@/features/shop/presentation/components/shop-item-card-artwork';

export interface CollectionPreviewUser {
  id?: string;
  name?: string;
  avatar?: string;
  imageUrl?: string;
}

export interface ProfileCollectionSubtabProps {
  ownedItems: ShopItem[];
  equippedCosmetics?: UserProfileWidgets;
  currentUser?: CollectionPreviewUser;
  onPreviewShopItem: (item: ShopItem) => void;
  onProfilePatched?: (profile: UserProfileEquipPatch) => void;
  onOpenShop?: () => void;
}

export function ProfileCollectionSubtab({
  ownedItems,
  equippedCosmetics,
  currentUser,
  onPreviewShopItem,
  onProfilePatched,
  onOpenShop,
}: ProfileCollectionSubtabProps) {
  const { t } = useTranslation();
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const groups = groupByCategory(ownedItems);

  const handleEquipToggle = async (item: ShopItem) => {
    const slot = slotOf(item);
    if (!slot) return;
    const isEquipped = isItemEquipped(item, equippedCosmetics);
    setPendingItemId(item.id);
    try {
      if (isEquipped && slot === 'bundle') {
        const unequipped = await unequipBundle(item);
        if (unequipped) {
          toast.success(t('Item berhasil dilepas dari profil Anda!'));
        } else {
          toast.error(t('Gagal memasang item'));
        }
        return;
      }
      const nextItemId = isEquipped ? (slot === 'profileTheme' ? 'default' : 'none') : item.id;
      const res = await shopApi.equipItem(nextItemId, slot);
      if (res.success) {
        patchProfile(res.profile);
        toast.success(
          isEquipped
            ? t('Item berhasil dilepas dari profil Anda!')
            : t('Item berhasil dipasang ke profil Anda!'),
        );
      } else {
        toast.error(t('Gagal memasang item'));
      }
    } finally {
      setPendingItemId(null);
    }
  };

  const patchProfile = (profile?: UserProfileEquipPatch | null) => {
    if (!profile) return;
    try {
      localStorage.setItem('anticeil_user_profile', JSON.stringify(profile));
    } catch {}
    window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: profile }));
    onProfilePatched?.(profile);
  };

  const unequipBundle = async (item: ShopItem): Promise<boolean> => {
    if (!equippedCosmetics) return false;
    const remainingPieces = bundleChildSlots(item).filter(
      ({ itemId, slot }) => equippedIdForSlot(equippedCosmetics, slot) === itemId,
    );
    if (remainingPieces.length === 0) return false;
    let lastProfile: UserProfileEquipPatch | null = null;
    for (const { slot } of remainingPieces) {
      const res = await shopApi.equipItem('none', slot);
      if (!res.success) return false;
      if (res.profile) lastProfile = res.profile;
    }
    patchProfile(lastProfile);
    return true;
  };

  if (ownedItems.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-border/70 bg-card text-center space-y-4 shadow-xs animate-in fade-in duration-150">
        <div className="size-11 rounded-2xl bg-secondary/80 flex items-center justify-center text-xl mx-auto text-sidebar-primary">
          <Package className="size-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">{t('Belum ada item di Koleksi')}</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            {t('Item yang Anda beli di Shop akan muncul di sini.')}
          </p>
        </div>
        {onOpenShop && (
          <Button size="sm" variant="teal" onClick={onOpenShop} className="text-xs h-8 px-4 font-bold cursor-pointer">
            <Sparkles className="size-3.5 mr-1.5" />
            {t('Jelajahi Toko')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {groups.map((group) => (
        <div key={group.category} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-sidebar-primary" />
              {t(categoryLabel(group.category))}
            </span>
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4 font-semibold">
              {group.items.length} {t('Item')}
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {group.items.map((item) => (
              <CollectionItemCard
                key={item.id}
                item={item}
                category={group.category}
                currentUser={currentUser}
                isEquipped={isItemEquipped(item, equippedCosmetics)}
                isPending={pendingItemId === item.id}
                isHovered={hoveredItemId === item.id}
                onHoverChange={(hovered) => setHoveredItemId(hovered ? item.id : null)}
                onPreview={() => onPreviewShopItem(item)}
                onEquipToggle={() => handleEquipToggle(item)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface CollectionItemCardProps {
  item: ShopItem;
  category: string;
  currentUser?: CollectionPreviewUser;
  isEquipped: boolean;
  isPending: boolean;
  isHovered: boolean;
  onHoverChange: (hovered: boolean) => void;
  onPreview: () => void;
  onEquipToggle: () => void;
}

function CollectionItemCard({
  item,
  category,
  currentUser,
  isEquipped,
  isPending,
  isHovered,
  onHoverChange,
  onPreview,
  onEquipToggle,
}: CollectionItemCardProps) {
  const { t } = useTranslation();
  const canEquip = slotOf(item) !== null;

  return (
    <div
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') onHoverChange(true);
      }}
      onPointerLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      className="rounded-xl border border-border/80 bg-card overflow-hidden flex flex-col justify-between hover:border-sidebar-primary/60 transition-colors shadow-2xs"
    >
      <div className="relative">
        <ShopItemCardArtwork item={item} currentUser={currentUser} isCardHovered={isHovered} />
        {isEquipped && (
          <span className="absolute top-2 right-2 z-20 h-5 px-1.5 rounded-full bg-success/15 border border-success/30 text-success-text text-3xs font-bold flex items-center gap-1 backdrop-blur-xs">
            <Check className="size-3 stroke-[3]" />
            {t('Installed')}
          </span>
        )}
      </div>
      <div className="p-2.5 space-y-1">
        <div className="text-xs font-bold text-foreground truncate" title={item.name}>
          {item.name}
        </div>
        <div className="text-xss text-muted-foreground truncate font-medium">
          {item.collection || categoryLabel(category)}
        </div>
      </div>
      <div className="px-2.5 pb-2.5 flex items-center gap-1.5">
        <Button
          size="sm"
          variant="tealGhost"
          onClick={onPreview}
          className="h-6 text-xss flex-1 font-semibold cursor-pointer"
        >
          {t('Preview')}
        </Button>
        {canEquip && (
          <Button
            size="sm"
            variant={isEquipped ? 'tealOutline' : 'teal'}
            loading={isPending}
            onClick={onEquipToggle}
            className="h-6 text-xss flex-1 font-semibold cursor-pointer"
          >
            {isEquipped ? t('Lepas') : t('Pakai')}
          </Button>
        )}
      </div>
    </div>
  );
}

function categoryOf(item: ShopItem): string {
  if (item.category) return item.category;
  return item.itemTypes?.[0] ?? 'other';
}

function slotOf(item: ShopItem): string | null {
  const category = categoryOf(item);
  if (category === 'profile_badge') return null;
  return SHOP_ITEM_SLOT_BY_CATEGORY[category] || 'profileTheme';
}

const SLOT_WIDGET_KEY: Record<string, keyof UserProfileWidgets> = {
  avatarDecoration: 'avatarDecoration',
  nameplate: 'nameplate',
  profileEffect: 'profileEffect',
  profileFrame: 'profileFrame',
  profileTheme: 'profileTheme',
  bannerUrl: 'equippedBannerId',
  avatarUrl: 'equippedAvatarId',
};

function equippedIdForSlot(widgets: UserProfileWidgets, slot: string): string | undefined {
  const widgetKey = SLOT_WIDGET_KEY[slot];
  if (!widgetKey) return undefined;
  const value = widgetKey === 'profileTheme' ? widgets.profileTheme || widgets.theme : widgets[widgetKey];
  return typeof value === 'string' ? value : undefined;
}

function isItemEquipped(item: ShopItem, widgets?: UserProfileWidgets): boolean {
  if (!widgets) return false;
  const slot = slotOf(item);
  if (!slot) return false;
  if (slot === 'bundle') {
    return bundleChildSlots(item).some(
      ({ itemId, slot: childSlot }) => equippedIdForSlot(widgets, childSlot) === itemId,
    );
  }
  return equippedIdForSlot(widgets, slot) === item.id;
}

function bundleChildSlots(item: ShopItem): Array<{ itemId: string; slot: string }> {
  const childIds = SHOP_BUNDLE_CHILDREN[item.id];
  if (!childIds?.length) return [];
  return childIds.map((childId) => ({
    itemId: childId,
    slot: SHOP_ITEM_SLOT_BY_CATEGORY[bundleChildCategory(childId)] || 'profileTheme',
  }));
}

function bundleChildCategory(childId: string): string {
  if (childId.endsWith('_frame')) return 'profile_frame';
  if (childId.endsWith('_plate')) return 'nameplate';
  if (childId.endsWith('_fx')) return 'profile_effect';
  return 'avatar_decoration';
}

function categoryLabel(category: string): string {
  const option = ITEM_TYPE_OPTIONS.find((opt) => opt.id === category);
  if (option) return option.label;
  if (category === 'other') return 'Lainnya';
  return category;
}

function groupByCategory(items: ShopItem[]): Array<{ category: string; items: ShopItem[] }> {
  const groups = new Map<string, ShopItem[]>();
  for (const item of items) {
    const category = categoryOf(item);
    const bucket = groups.get(category);
    if (bucket) {
      bucket.push(item);
    } else {
      groups.set(category, [item]);
    }
  }
  const knownOrder = ITEM_TYPE_OPTIONS.map((option) => option.id);
  return [...groups.entries()]
    .sort(([a], [b]) => {
      const ai = knownOrder.indexOf(a);
      const bi = knownOrder.indexOf(b);
      return (ai === -1 ? knownOrder.length : ai) - (bi === -1 ? knownOrder.length : bi);
    })
    .map(([category, categoryItems]) => ({ category, items: categoryItems }));
}
