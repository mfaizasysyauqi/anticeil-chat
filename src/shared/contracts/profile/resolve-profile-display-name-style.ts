import type { UserProfileData } from './profile';

export function resolveProfileDisplayNameStyle(
  profile: Pick<UserProfileData, 'displayNameStyle' | 'widgets'>,
): string | undefined {
  return profile.displayNameStyle || profile.widgets?.displayNameStyle;
}
