import { profileApi } from '@/shared/api/profile/profile-api';
import type { ProfileRepository } from '@/shared/contracts/profile/profile-repository';

export const profileRepository: ProfileRepository = {
  getProfile: (userId) => profileApi.getProfile(userId),
  updateProfile: (updates) => profileApi.updateProfile(updates),
  getColonyProfile: (colonyId) => profileApi.getColonyProfile(colonyId),
  updateColonyProfile: (colonyId, updates) => profileApi.updateColonyProfile(colonyId, updates),
};

