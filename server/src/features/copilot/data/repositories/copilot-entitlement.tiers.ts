import { env } from '../../../../core/config/env';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export { mapSubscriptionToCopilotTier } from '../../domain/usecases/map-subscription-to-copilot-tier';
export { normalizeDeviceHash } from '../../domain/usecases/normalize-device-hash';
export { getDewRatePerMinute } from '../../domain/usecases/get-dew-rate-per-minute';
export { hasTierAccess } from '../../domain/usecases/has-tier-access';

export function getNextUtcMidnightIso(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

export function getDailySpendKey(): string {
  const day = new Date().toISOString().slice(0, 10);
  return `copilot_daily_spend_${day}`;
}

export async function getCircuitBreakerStatus(): Promise<{
  tripped: boolean;
  spentUsdToday: number;
  capUsd: number;
}> {
  const capUsd = env.copilot.dailySpendCapUsd();
  const rec = await kvGet<{ spentUsd?: number }>(getDailySpendKey(), { spentUsd: 0 });
  const spentUsdToday = Number(rec?.spentUsd || 0);
  return {
    tripped: spentUsdToday >= capUsd,
    spentUsdToday: Number(spentUsdToday.toFixed(4)),
    capUsd,
  };
}

export async function recordCopilotApiSpendUsd(deltaUsd: number): Promise<void> {
  if (!Number.isFinite(deltaUsd) || deltaUsd <= 0) return;
  const key = getDailySpendKey();
  const rec = await kvGet<{ spentUsd?: number }>(key, { spentUsd: 0 });
  const next = Number(rec?.spentUsd || 0) + deltaUsd;
  await kvSet(key, { spentUsd: Number(next.toFixed(6)), updatedAt: new Date().toISOString() });
}
