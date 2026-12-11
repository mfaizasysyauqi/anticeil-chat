import type { QuestItem } from '../entities/index';

export interface QuestMutationResult {
  success: boolean;
  message: string;
  quest?: QuestItem;
}

export interface QuestClaimResult {
  success: boolean;
  message: string;
  rewardDew?: number;
  newBalance?: unknown;
  quest?: QuestItem;
}

export interface QuestsRepository {
  getQuests: () => Promise<QuestItem[]>;
  createQuest: (data: Partial<QuestItem>) => Promise<QuestMutationResult>;
  updateQuest: (questId: string, data: Partial<QuestItem>) => Promise<QuestMutationResult>;
  deleteQuest: (questId: string) => Promise<{ success: boolean; message: string }>;
  acceptQuest: (questId: string) => Promise<QuestMutationResult>;
  updateProgress: (questId: string, amount?: number) => Promise<QuestMutationResult>;
  claimQuest: (questId: string) => Promise<QuestClaimResult>;
  getClaimedQuests: () => Promise<QuestItem[]>;
}
