import { api } from '@/core/network/api';

export interface QuestItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'activity' | 'game' | 'social' | 'profile';
  promoter: string;
  coverUrl: string;
  badge?: string;
  rewardDew: number;
  rewardIcon?: string;
  target: number;
  unit: string;
  actionLabel?: string;
  appId?: string;
  endsAt?: string;
  status: 'available' | 'in_progress' | 'completed' | 'claimed';
  progress: number;
  acceptedAt?: string | null;
  claimedAt?: string | null;
}

export const FALLBACK_QUESTS: QuestItem[] = [];

function getDeletedQuestIds(): string[] {
  try {
    const raw = localStorage.getItem('anticeil_deleted_quest_ids');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function addDeletedQuestId(id: string) {
  const ids = getDeletedQuestIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem('anticeil_deleted_quest_ids', JSON.stringify(ids));
  }
}

function removeDeletedQuestId(id: string) {
  const ids = getDeletedQuestIds();
  if (ids.includes(id)) {
    localStorage.setItem('anticeil_deleted_quest_ids', JSON.stringify(ids.filter((x) => x !== id)));
  }
}

export const questsApi = {
  async getQuests(): Promise<QuestItem[]> {
    const deletedIds = getDeletedQuestIds();
    try {
      const res = await api.get<any>('/v1/community/quests');
      if (Array.isArray(res)) {
        const clean = res.filter((q: QuestItem) => !deletedIds.includes(q.id));
        localStorage.setItem('anticeil_community_quests', JSON.stringify(clean));
        return clean;
      }
    } catch {}

    const stored = localStorage.getItem('anticeil_community_quests');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const dummyIds = ['quest_watch_together', 'quest_chess_master', 'quest_active_chat', 'quest_jamspace_board', 'quest_profile_styler'];
          return parsed.filter((q: QuestItem) => !deletedIds.includes(q.id) && !dummyIds.includes(q.id));
        }
      } catch {}
    }

    const fallback = FALLBACK_QUESTS.filter((q) => !deletedIds.includes(q.id));
    return fallback;
  },

  async createQuest(data: Partial<QuestItem>): Promise<{ success: boolean; message: string; quest?: QuestItem }> {
    const newQuestId = data.id || `quest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    removeDeletedQuestId(newQuestId);
    const res = await api.request<{ success: boolean; message: string; quest?: QuestItem }>(
      'POST',
      '/v1/community/quests',
      { ...data, id: newQuestId },
    );
    if (res?.quest) {
      const current = await this.getQuests().catch(() => []);
      localStorage.setItem(
        'anticeil_community_quests',
        JSON.stringify([res.quest, ...current.filter((q) => q.id !== res.quest!.id)]),
      );
    }
    return res;
  },

  async updateQuest(questId: string, data: Partial<QuestItem>): Promise<{ success: boolean; message: string; quest?: QuestItem }> {
    const res = await api.request<{ success: boolean; message: string; quest?: QuestItem }>(
      'PUT',
      `/v1/community/quests/${encodeURIComponent(questId)}`,
      data,
    );
    if (res?.quest) {
      const current = await this.getQuests().catch(() => []);
      localStorage.setItem(
        'anticeil_community_quests',
        JSON.stringify(current.map((q) => (q.id === questId ? res.quest! : q))),
      );
    }
    return res;
  },

  async deleteQuest(questId: string): Promise<{ success: boolean; message: string }> {
    addDeletedQuestId(questId);
    const res = await api.request<{ success: boolean; message: string }>(
      'DELETE',
      `/v1/community/quests/${encodeURIComponent(questId)}`,
    );
    try {
      const stored = localStorage.getItem('anticeil_community_quests');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          localStorage.setItem(
            'anticeil_community_quests',
            JSON.stringify(parsed.filter((q: QuestItem) => q.id !== questId)),
          );
        }
      }
    } catch {}
    return res;
  },

  async acceptQuest(questId: string): Promise<{ success: boolean; message: string; quest?: QuestItem }> {
    return api.request<{ success: boolean; message: string; quest?: QuestItem }>(
      'POST',
      '/v1/community/quests/accept',
      { questId },
    );
  },

  async updateProgress(questId: string, amount: number = 1): Promise<{ success: boolean; message: string; quest?: QuestItem }> {
    return api.request<{ success: boolean; message: string; quest?: QuestItem }>(
      'POST',
      '/v1/community/quests/progress',
      { questId, amount },
    );
  },

  async claimQuest(questId: string): Promise<{ success: boolean; message: string; rewardDew?: number; newBalance?: any; quest?: QuestItem }> {
    return api.request<{ success: boolean; message: string; rewardDew?: number; newBalance?: any; quest?: QuestItem }>(
      'POST',
      '/v1/community/quests/claim',
      { questId },
    );
  },

  async getClaimedQuests(): Promise<QuestItem[]> {
    try {
      const res = await api.request<QuestItem[]>('GET', '/v1/community/quests/claimed');
      if (Array.isArray(res)) return res;
    } catch {}
    return [];
  },
};
