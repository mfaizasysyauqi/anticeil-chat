import type { SubscriptionPlanId } from '@/features/billing/domain/entities/index';

export function normalizePlanId(raw?: string | null): SubscriptionPlanId {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'royal_enterprise' || val === 'royal') return 'royal_enterprise';
  if (val === 'nectar_boost' || val === 'nectar' || val === 'nectar_1y') return 'nectar_boost';
  if (val === 'nectar_basic' || val === 'pollen' || val === 'pollen_1m') return 'nectar_basic';
  return 'free';
}
