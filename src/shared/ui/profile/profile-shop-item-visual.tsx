import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export interface ProfileShopItemVisualProps {
  item: ShopItem;
}

export function ProfileShopItemVisual({ item }: ProfileShopItemVisualProps) {
  const isDeco = item.category === 'avatar_decoration' || item.itemTypes?.includes('avatar_decoration');
  const isNameplate = item.category === 'nameplate' || item.itemTypes?.includes('nameplate');
  const staticUrl = item.staticFrameSrc || item.staticImageUrl || null;
  const mediaUrl = staticUrl || item.previewIcon || item.gifUrl || null;

  if (isDeco) {
    return (
      <div className="relative size-9 shrink-0 flex items-center justify-center">
        <AnticeilAvatarMannequin size="xs" decorationId={item.id} statusDot={false} />
      </div>
    );
  }
  if (isNameplate) {
    return (
      <div className="relative w-14 h-6 flex items-center justify-center overflow-hidden rounded bg-scrim/55 border border-border/50 shrink-0">
        <NameplateRenderer
          nameplateId={item.id}
          imageUrl={item.gifUrl || mediaUrl}
          webpUrl={item.webpUrl}
          staticUrl={staticUrl || mediaUrl}
        />
      </div>
    );
  }
  if (mediaUrl) {
    return (
      <img
        src={mediaUrl}
        alt={item.name}
        className="size-9 rounded-lg object-cover border border-border/60 shrink-0"
      />
    );
  }
  return (
    <div className="relative size-9 shrink-0 flex items-center justify-center">
      <AnticeilAvatarMannequin size="xs" statusDot={false} />
    </div>
  );
}
