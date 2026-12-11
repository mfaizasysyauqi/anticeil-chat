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
