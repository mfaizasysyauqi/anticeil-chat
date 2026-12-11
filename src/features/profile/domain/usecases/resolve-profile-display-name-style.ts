import type { UserProfileData } from '../entities/profile';

export function resolveProfileDisplayNameStyle(
  profile: Pick<UserProfileData, 'displayNameStyle' | 'widgets'>,
): string | undefined {
  return profile.displayNameStyle || profile.widgets?.displayNameStyle;
}
