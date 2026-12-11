import type { ColonyUserProfile, UserProfileData } from '../entities/profile';

export interface ProfileRepository {
  getProfile: (userId?: string) => Promise<UserProfileData>;
  updateProfile: (updates: Partial<UserProfileData>) => Promise<UserProfileData>;
  getColonyProfile: (colonyId: string) => Promise<ColonyUserProfile>;
  updateColonyProfile: (
    colonyId: string,
    updates: Partial<ColonyUserProfile>,
  ) => Promise<ColonyUserProfile>;
}
