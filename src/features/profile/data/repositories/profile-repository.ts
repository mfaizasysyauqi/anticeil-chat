import { profileApi } from '../datasources/profile-api';
import type { ProfileRepository } from '../../domain/repositories/profile-repository';

export const profileRepository: ProfileRepository = {
  getProfile: (userId) => profileApi.getProfile(userId),
  updateProfile: (updates) => profileApi.updateProfile(updates),
  getColonyProfile: (colonyId) => profileApi.getColonyProfile(colonyId),
  updateColonyProfile: (colonyId, updates) => profileApi.updateColonyProfile(colonyId, updates),
};
