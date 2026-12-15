import { ProfileCardPreview } from '@/shared/ui/profile-card-preview';

interface ChangeProfileCosmeticPreviewProps {
  isEffect: boolean;
  selectedId: string;
  profileEffect?: string;
  profileFrame?: string;
  selectedMediaUrl: string | null;
  bannerColor?: string;
  bannerUrl?: string | null;
  avatarUrl?: string | null;
  userName: string;
  avatarDecoration?: string;
  userId?: string;
  displayNameStyle?: string;
  username?: string | null;
  nameplate?: string;
}

export function ChangeProfileCosmeticPreview({
  isEffect,
  selectedId,
  profileEffect,
  profileFrame,
  selectedMediaUrl,
  bannerColor,
  bannerUrl,
  avatarUrl,
  userName,
  avatarDecoration,
  userId,
  displayNameStyle,
  username,
  nameplate,
}: ChangeProfileCosmeticPreviewProps) {
  const activeEffect = isEffect ? selectedId : profileEffect;
  const activeFrame = isEffect ? profileFrame : selectedId;
  const customCosmeticUrls = selectedMediaUrl
    ? { [isEffect ? 'profileEffect' : 'profileFrame']: selectedMediaUrl }
    : undefined;

  return (
    <div className="flex items-center justify-center">
      <ProfileCardPreview
        displayName={userName}
        username={username}
        userId={userId}
        displayNameStyle={displayNameStyle}
        avatarUrl={avatarUrl}
        avatarDecoration={avatarDecoration}
        bannerColor={bannerColor}
        bannerUrl={bannerUrl}
        nameplate={nameplate}
        profileEffect={activeEffect}
        profileFrame={activeFrame}
        customCosmeticUrls={customCosmeticUrls}
        playTrigger={selectedId}
      />
    </div>
  );
}
