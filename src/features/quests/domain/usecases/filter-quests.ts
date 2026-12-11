import type { QuestItem } from '@/features/quests/domain/entities/index';

export type QuestSortOption = 'suggested' | 'reward_desc' | 'alphabetical';

interface FilterQuestsParams {
  quests: QuestItem[];
  filterCategory: string;
  filterStatus: string;
  showOnlyHighReward: boolean;
  showOnlyFeatured: boolean;
  searchQuery: string;
  sortBy: QuestSortOption;
}

export function filterQuests({
  quests,
  filterCategory,
  filterStatus,
  showOnlyHighReward,
  showOnlyFeatured,
  searchQuery,
  sortBy,
}: FilterQuestsParams): QuestItem[] {
  let list = [...quests];
  if (filterCategory !== 'all') {
    list = list.filter((q) => q.category === filterCategory);
  }
  if (filterStatus !== 'all') {
    list = list.filter((q) => (q.status || 'not_started') === filterStatus);
  }
  if (showOnlyHighReward) {
    list = list.filter((q) => (q.rewardDew || 0) >= 75);
  }
  if (showOnlyFeatured) {
    list = list.filter((q) => Boolean(q.badge));
  }
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    list = list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.promoter.toLowerCase().includes(q),
    );
  }
  if (sortBy === 'reward_desc') {
    list.sort((a, b) => b.rewardDew - a.rewardDew);
  } else if (sortBy === 'alphabetical') {
    list.sort((a, b) => a.title.localeCompare(b.title));
  }
  return list;
}
