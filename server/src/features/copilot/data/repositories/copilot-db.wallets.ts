import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureCopilotTables } from './copilot-db.schema';
import { CopilotPlanTier, UserCopilotWalletRecord } from '../../domain/entities/copilot-db.types';

export async function getWalletFromStore(userId: string): Promise<UserCopilotWalletRecord | null> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at, plan_tier, device_hash, trial_seconds_used, trial_cooldown_until, updated_at
       FROM user_copilot_wallets WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (rows[0]) {
      return {
        userId: rows[0].user_id,
        dewBalanceSeconds: Number(rows[0].dew_balance_seconds || 0),
        warmupSecondsUsedToday: Number(rows[0].warmup_seconds_used_today || 0),
        warmupResetAt: new Date(rows[0].warmup_reset_at || Date.now()).toISOString(),
        planTier: (rows[0].plan_tier || 'free') as CopilotPlanTier,
        deviceHash: rows[0].device_hash || null,
        trialSecondsUsed: Number(rows[0].trial_seconds_used || 0),
        trialCooldownUntil: rows[0].trial_cooldown_until ? new Date(rows[0].trial_cooldown_until).toISOString() : null,
        updatedAt: new Date(rows[0].updated_at || Date.now()).toISOString(),
      };
    }
  } catch {}
  return kvGet<UserCopilotWalletRecord | null>(`copilot_wallet_${userId}`, null);
}

export async function saveWalletToStore(wallet: UserCopilotWalletRecord): Promise<UserCopilotWalletRecord> {
  await ensureCopilotTables();
  try {
    await dbQuery(
      `INSERT INTO user_copilot_wallets (
         user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at,
         plan_tier, device_hash, trial_seconds_used, trial_cooldown_until, updated_at
       )
       VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, $8::timestamptz, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         dew_balance_seconds = EXCLUDED.dew_balance_seconds,
         warmup_seconds_used_today = EXCLUDED.warmup_seconds_used_today,
         warmup_reset_at = EXCLUDED.warmup_reset_at,
         plan_tier = EXCLUDED.plan_tier,
         device_hash = COALESCE(EXCLUDED.device_hash, user_copilot_wallets.device_hash),
         trial_seconds_used = EXCLUDED.trial_seconds_used,
         trial_cooldown_until = EXCLUDED.trial_cooldown_until,
         updated_at = NOW()`,
      [
        wallet.userId,
        Math.max(0, Math.round(wallet.dewBalanceSeconds)),
        Math.max(0, Math.round(wallet.warmupSecondsUsedToday)),
        wallet.warmupResetAt,
        wallet.planTier,
        wallet.deviceHash || null,
        Math.max(0, Math.round(wallet.trialSecondsUsed)),
        wallet.trialCooldownUntil || null,
      ]
    );
  } catch {}
  await kvSet(`copilot_wallet_${wallet.userId}`, wallet);
  return wallet;
}
