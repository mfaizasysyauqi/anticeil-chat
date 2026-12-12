import { useState } from 'react';
import { Package, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS, SHOP_ITEM_SLOT_BY_CATEGORY } from '@/shared/contracts/shop/shop-constants';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import { ProfileShopItemVisual } from '@/shared/ui/profile/profile-shop-item-visual';

export interface ProfileCollectionSubtabProps {
  ownedItems: ShopItem[];
  onPreviewShopItem: (item: ShopItem) => void;
  onOpenShop?: () => void;
}

export function ProfileCollectionSubtab({ ownedItems, onPreviewShopItem, onOpenShop }: ProfileCollectionSubtabProps) {
  const { t } = useTranslation();
  const [equippingItemId, setEquippingItemId] = useState<string | null>(null);
  const groups = groupByCategory(ownedItems);

  const handleEquip = async (item: ShopItem) => {
    setEquippingItemId(item.id);
    try {
      const slot = SHOP_ITEM_SLOT_BY_CATEGORY[categoryOf(item)] || 'profileTheme';
      const res = await shopApi.equipItem(item.id, slot);
      if (res.success) {
        if (res.profile) {
          try {
            localStorage.setItem('anticeil_user_profile', JSON.stringify(res.profile));
          } catch {}
          window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: res.profile }));
        }
        toast.success(t('Item berhasil dipasang ke profil Anda! ✨'));
      } else {
        toast.error(t('Gagal memasang item'));
      }
    } finally {
      setEquippingItemId(null);
    }
  };

  if (ownedItems.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-border/70 bg-card text-center space-y-4 shadow-xs animate-in fade-in duration-150">
        <div className="size-11 rounded-2xl bg-secondary/80 flex items-center justify-center text-xl mx-auto text-sidebar-primary">
          <Package className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">{t('Belum ada item di Koleksi')}</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            {t('Item yang Anda beli di Shop akan muncul di sini.')}
          </p>
        </div>
        {onOpenShop && (
          <Button size="sm" variant="teal" onClick={onOpenShop} className="text-xs h-8 px-4 font-bold cursor-pointer">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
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
              <Sparkles className="w-3.5 h-3.5 text-sidebar-primary" />
              {t(categoryLabel(group.category))}
            </span>
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4 font-semibold">
              {group.items.length} {t('Item')}
            </Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {group.items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-border/80 bg-card flex flex-col justify-between hover:border-sidebar-primary/60 transition-colors shadow-2xs"
              >
                <div className="flex items-start justify-between">
                  <ProfileShopItemVisual item={item} />
                </div>
                <div className="mt-2 space-y-0.5">
                  <div className="text-xs font-bold text-foreground truncate" title={item.name}>
                    {item.name}
                  </div>
                  <div className="text-xss text-muted-foreground truncate font-medium">
                    {item.collection || categoryLabel(group.category)}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="tealGhost"
                    onClick={() => onPreviewShopItem(item)}
                    className="h-6 text-xss flex-1 font-semibold cursor-pointer"
                  >
                    {t('Preview')}
                  </Button>
                  <Button
                    size="sm"
                    variant="teal"
                    onClick={() => void handleEquip(item)}
                    disabled={equippingItemId === item.id}
                    className="h-6 text-xss flex-1 font-semibold cursor-pointer"
                  >
                    {t('Pakai')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function categoryOf(item: ShopItem): string {
  if (item.category) return item.category;
  return item.itemTypes?.[0] ?? 'other';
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
