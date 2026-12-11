import type { UserProfileData } from '../entities/profile';

export function hasProfileContent(profile: UserProfileData | null | undefined): boolean {
  if (!profile) return false;
  return (
    profile.bio !== undefined ||
    Boolean(profile.bannerColor) ||
    profile.statusThought !== undefined ||
    Boolean(profile.displayNameStyle) ||
    Boolean(profile.widgets?.displayNameStyle)
  );
}
