import { questsApi } from '../datasources/quests-api';
import type { QuestsRepository } from '../../domain/repositories/quests-repository';

export const questsRepository: QuestsRepository = {
  getQuests: () => questsApi.getQuests(),
  createQuest: (data) => questsApi.createQuest(data),
  updateQuest: (questId, data) => questsApi.updateQuest(questId, data),
  deleteQuest: (questId) => questsApi.deleteQuest(questId),
  acceptQuest: (questId) => questsApi.acceptQuest(questId),
  updateProgress: (questId, amount) => questsApi.updateProgress(questId, amount),
  claimQuest: (questId) => questsApi.claimQuest(questId),
  getClaimedQuests: () => questsApi.getClaimedQuests(),
};
