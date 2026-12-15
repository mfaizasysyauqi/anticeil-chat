import { useEffect, useRef, useState } from 'react';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { resolveProfileThemeSurface } from '@/shared/contracts/profile/profile-constants';
import { ProfileCardBanner, ProfileCardSurface, ProfileNameplateStrip } from '@/shared/ui/profile-card';

const PREVIEW_CARD_HEIGHT_PX =
  (PROFILE_CARD_LAYOUT.WIDTH_PX * PROFILE_CARD_LAYOUT.ASPECT_HEIGHT) /
  PROFILE_CARD_LAYOUT.ASPECT_WIDTH;

const SKELETON_BADGE_WIDTHS = ['w-12', 'w-8', 'w-10', 'w-6'] as const;
const SKELETON_PRESENCE_ITEMS = [0, 1, 2, 3] as const;

export interface ProfileCardPreviewProps {
  displayName: string;
  username?: string | null;
  userId?: string | null;
  displayNameStyle?: string | null;
  avatarUrl?: string | null;
  avatarDecoration?: string | null;
  bannerColor?: string | null;
  bannerUrl?: string | null;
  nameplate?: string | null;
  profileEffect?: string | null;
  profileFrame?: string | null;
  customCosmeticUrls?: Record<string, string> | null;
  playTrigger?: number | string | null;
  showNameplateLabel?: boolean;
}

export function ProfileCardPreview({
  displayName,
  username,
  userId,
  displayNameStyle,
  avatarUrl,
  avatarDecoration,
  bannerColor,
  bannerUrl,
  nameplate,
  profileEffect,
  profileFrame,
  customCosmeticUrls,
  playTrigger,
  showNameplateLabel = true,
}: ProfileCardPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(PROFILE_CARD_LAYOUT.PREVIEW_WIDTH_PX);
  const surface = resolveProfileThemeSurface(undefined, bannerUrl, bannerColor);
  const resolvedUsername = username || displayName.toLowerCase().replace(/\s+/g, '');
  const previewWidth = Math.min(availableWidth, PROFILE_CARD_LAYOUT.PREVIEW_WIDTH_PX);
  const previewScale = previewWidth / PROFILE_CARD_LAYOUT.WIDTH_PX;

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth) setAvailableWidth(nextWidth);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative mx-auto shrink-0 select-none"
      style={{
        ...PROFILE_CARD_LAYOUT.PREVIEW_WIDTH_STYLE,
        height: PREVIEW_CARD_HEIGHT_PX * previewScale,
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: PROFILE_CARD_LAYOUT.WIDTH_PX,
          height: PREVIEW_CARD_HEIGHT_PX,
          transform: `scale(${previewScale})`,
        }}
      >
        <ProfileCardSurface
          profileFrame={profileFrame}
          profileEffect={profileEffect}
          bannerUrl={bannerUrl}
          bannerColor={bannerColor}
          customCosmeticUrls={customCosmeticUrls}
          cosmeticPlayTrigger={playTrigger}
          surface={surface}
          bodyClassName="flex-1 min-h-0"
          className="shadow-xl"
          style={{ width: '100%', height: '100%' }}
        >
          <ProfileCardBanner
            displayName={displayName}
            username={resolvedUsername}
            userId={userId}
            displayNameStyle={displayNameStyle}
            bannerColor={bannerColor}
            bannerUrl={bannerUrl}
            isLightBannerText={surface.isLightBannerText}
            avatarUrl={avatarUrl}
            avatarDecoration={avatarDecoration}
            profileFrame={profileFrame}
            customCosmeticUrls={customCosmeticUrls}
            avatarRingColor={surface.customPrimaryColor}
            avatarSize={PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX}
            showStatus
            status="online"
          />

          <div className="relative flex-1 min-h-0 overflow-hidden px-3.5 pt-2.5 pb-3 space-y-2.5">
            <ProfileNameplateStrip
              nameplate={nameplate}
              displayName={displayName}
              userId={userId}
              displayNameStyle={displayNameStyle}
              customCosmeticUrls={customCosmeticUrls}
              showLabel={showNameplateLabel}
            />

            <div className="flex items-center gap-1.5">
              {SKELETON_BADGE_WIDTHS.map((widthClass) => (
                <span
                  key={widthClass}
                  className={`h-5 rounded-md border border-border/50 bg-muted/60 ${widthClass}`}
                />
              ))}
            </div>

            <div className="h-7 rounded-lg border border-border/40 bg-muted/40" />

            <div className="grid grid-cols-2 gap-1.5">
              {SKELETON_PRESENCE_ITEMS.map((item) => (
                <div
                  key={item}
                  className="h-7 rounded-lg border border-border/40 bg-muted/30"
                />
              ))}
            </div>

            <div className="h-20 rounded-xl border border-border/40 bg-muted/25" />
            <div className="h-12 rounded-xl border border-border/40 bg-muted/20" />
          </div>
        </ProfileCardSurface>
      </div>
    </div>
  );
}
