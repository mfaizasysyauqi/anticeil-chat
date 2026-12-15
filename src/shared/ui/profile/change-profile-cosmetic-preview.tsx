import { cn, formatUsername } from '@/shared/utils/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { ProfileEffectOverlay, ProfileFrameOverlay } from '@/shared/ui/profile-cosmetic-overlay';
import { getProfileFrameClassName } from '@/shared/contracts/profile/profile-constants';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';

interface ChangeProfileCosmeticPreviewProps {
  isEffect: boolean;
  selectedId: string;
  profileEffect?: string;
  profileFrame?: string;
  selectedMediaUrl: string | null;
  selectedItemData: ShopItem | undefined;
  bannerColor?: string;
  bannerUrl?: string | null;
  avatarUrl?: string | null;
  userName: string;
  avatarDecoration?: string;
  userId?: string;
  displayNameStyle?: string;
  username?: string | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChangeProfileCosmeticPreview({
  isEffect,
  selectedId,
  profileEffect,
  profileFrame,
  selectedMediaUrl,
  selectedItemData,
  bannerColor,
  bannerUrl,
  avatarUrl,
  userName,
  avatarDecoration,
  userId,
  displayNameStyle,
  username,
  t,
}: ChangeProfileCosmeticPreviewProps) {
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
          'relative rounded-2xl bg-card overflow-visible shadow-xl transition-all',
          frameCls,
        )}
        style={PROFILE_CARD_LAYOUT.WIDTH_STYLE}
      >
        {activeEffect && activeEffect !== 'none' && (
          <ProfileEffectOverlay
            effectId={activeEffect}
            imageUrl={isEffect ? selectedMediaUrl : null}
            playMode="always-once"
            playTrigger={selectedId}
          />
        )}
        {!isEffect && (
          <ProfileFrameOverlay
            frameId={activeFrame}
            imageUrl={selectedMediaUrl}
            webpUrl={selectedItemData?.webpUrl}
            staticUrl={selectedItemData?.staticFrameSrc}
            playMode="always-once"
            playTrigger={selectedId}
            alt={selectedItemData?.name || 'Frame'}
          />
        )}
        <div className="relative z-10 overflow-hidden rounded-[inherit]">
        {/* Banner */}
        <div
          className={cn('w-full bg-cover bg-center', PROFILE_CARD_LAYOUT.BANNER_HEIGHT_CLASS)}
          style={{
            backgroundColor: bannerColor || 'var(--profile-default-banner)',
            backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
          }}
        />
        {/* Avatar + Info */}
        <div className="relative z-20 px-4 pb-4 -mt-9 space-y-3">
          <div className="flex items-end justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-0.5 pb-1">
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
            <div className="relative size-16 rounded-full border-4 border-card bg-muted overflow-visible shrink-0">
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
    </div>
  );
}
