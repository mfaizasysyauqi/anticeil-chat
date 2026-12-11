import type { ColonyNotificationSetting } from '../entities/notification';

interface ColonyLike {
  id?: string;
  engagementSettings?: { defaultNotifications?: string };
}

interface ResolveColonyEngagementDefaultParams {
  colonies: ColonyLike[];
  colonyId: string;
}

export function resolveColonyEngagementDefault({
  colonies,
  colonyId,
}: ResolveColonyEngagementDefaultParams): 'all' | 'mentions' {
  const colony = colonies.find((c) => c?.id === colonyId);
  if (colony?.engagementSettings?.defaultNotifications === 'mentions') return 'mentions';
  return 'all';
}

interface BuildOptimisticColonyNotificationParams {
  current: ColonyNotificationSetting;
  updates: Partial<ColonyNotificationSetting>;
  colonyId: string;
}

export function buildOptimisticColonyNotification({
  current,
  updates,
  colonyId,
}: BuildOptimisticColonyNotificationParams): ColonyNotificationSetting {
  return { ...current, ...updates, colonyId };
}

export type { ColonyLike, ResolveColonyEngagementDefaultParams, BuildOptimisticColonyNotificationParams };
