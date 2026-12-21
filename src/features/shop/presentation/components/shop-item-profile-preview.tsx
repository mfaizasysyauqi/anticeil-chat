import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { getProfileEffectPreviewUrl } from '@/shared/contracts/profile/profile-constants';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export interface ShopItemProfilePreviewProps {
  item: ShopItem;
  playTriggerKey: string;
  primaryMedia: string | undefined;
  webpMedia: string | undefined;
  staticMedia: string | undefined;
  userName?: string | null;
  userAvatarUrl?: string | null;
}

export function ShopItemProfilePreview({
  item,
  playTriggerKey,
  primaryMedia,
  webpMedia,
  staticMedia,
  userName,
  userAvatarUrl,
}: ShopItemProfilePreviewProps) {
  const isEffect = item.category === 'profile_effect';

  return (
    <ProfilePopupSkeleton
      size="md"
      effectId={isEffect ? item.id : undefined}
      effectImageUrl={isEffect ? primaryMedia : undefined}
      effectWebpUrl={isEffect ? webpMedia : undefined}
      effectStaticUrl={isEffect ? getProfileEffectPreviewUrl(item.id, staticMedia) : undefined}
      frameId={!isEffect ? item.id : undefined}
      frameImageUrl={!isEffect ? primaryMedia : undefined}
      frameWebpUrl={!isEffect ? webpMedia : undefined}
      frameStaticUrl={!isEffect ? staticMedia : undefined}
      preferWebp={false}
      playMode="always-once"
      playTrigger={playTriggerKey}
      revealUser
      userName={userName}
      userAvatarUrl={userAvatarUrl}
      className="z-10 shadow-2xl"
    />
  );
}
