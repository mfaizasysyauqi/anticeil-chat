import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRenderer, NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export interface ProfileShopItemVisualProps {
  item: ShopItem;
  variant?: 'thumb' | 'rowPreview';
}

export function ProfileShopItemVisual({ item, variant = 'thumb' }: ProfileShopItemVisualProps) {
  const isDeco = item.category === 'avatar_decoration' || item.itemTypes?.includes('avatar_decoration');
  const isNameplate = item.category === 'nameplate' || item.itemTypes?.includes('nameplate');
  const staticUrl = item.staticFrameSrc || item.staticImageUrl || null;
  const mediaUrl = staticUrl || item.previewIcon || item.gifUrl || null;

  if (isDeco) {
    return (
      <div className="relative size-9 shrink-0 flex items-center justify-center">
        <AnticeilAvatarMannequin
          size="xs"
          decorationId={item.id}
          decorationImageUrl={item.animatedUrl || item.gifUrl || item.previewIcon || staticUrl}
          decorationWebpUrl={item.webpUrl}
          decorationStaticUrl={staticUrl}
          statusDot={false}
        />
      </div>
    );
  }
  if (isNameplate) {
    if (variant === 'rowPreview') {
      return (
        <NameplateRowPreview
          nameplateId={item.id}
          imageUrl={item.gifUrl || mediaUrl}
          webpUrl={item.webpUrl}
          staticUrl={staticUrl || mediaUrl}
          avatarSize="xs"
        />
      );
    }
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-scrim/55 border border-border/50 ${NAMEPLATE_LAYOUT.SIZES.thumbnail.containerClass}`}
        style={NAMEPLATE_LAYOUT.ASPECT_STYLE}
      >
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
