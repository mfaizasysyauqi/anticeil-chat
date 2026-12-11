import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, getDbUserProfile, kvGet, kvSet } from '../../../../core/infrastructure/db';
import {
  creditPaidDew,
  getEffectiveUserPlan,
  loadUserDewBalance,
  setPaidDewFromWalletSeconds,
  spendPaidDew,
} from '../../../billing/data/repositories/order.service';
import {
  DEFAULT_KOKORO_PRESETS,
  ensureCopilotTables,
  getCopilotSession,
  getWalletFromStore,
  listVoiceProfilesForUser,
  saveWalletToStore,
  upsertCopilotSession,
  type CopilotMode,
  type CopilotPlanTier,
  type CopilotSessionRecord,
  type CopilotTargetApp,
  type UserCopilotWalletRecord,
  type VoiceProfileRecord,
} from './copilot-db';


interface DeviceTrialRecord {
  deviceHash: string;
  firstUserId: string;
  trialSecondsUsed: number;
  cooldownUntil: string | null;
}

export async function getDeviceTrialRecord(deviceHash: string): Promise<DeviceTrialRecord | null> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT device_hash, first_user_id, trial_seconds_used, cooldown_until
       FROM copilot_device_trials WHERE device_hash = $1 LIMIT 1`,
      [deviceHash]
    );
    if (rows[0]) {
      return {
        deviceHash: rows[0].device_hash,
        firstUserId: rows[0].first_user_id,
        trialSecondsUsed: Number(rows[0].trial_seconds_used || 0),
        cooldownUntil: rows[0].cooldown_until ? new Date(rows[0].cooldown_until).toISOString() : null,
      };
    }
  } catch {}
  return kvGet<DeviceTrialRecord | null>(`copilot_device_trial_${deviceHash}`, null);
}

export async function saveDeviceTrialRecord(record: DeviceTrialRecord): Promise<void> {
  await ensureCopilotTables();
  try {
    await dbQuery(
      `INSERT INTO copilot_device_trials (device_hash, first_user_id, trial_seconds_used, cooldown_until, updated_at)
       VALUES ($1, $2, $3, $4::timestamptz, NOW())
       ON CONFLICT (device_hash) DO UPDATE SET
         trial_seconds_used = EXCLUDED.trial_seconds_used,
         cooldown_until = EXCLUDED.cooldown_until,
         updated_at = NOW()`,
      [record.deviceHash, record.firstUserId, record.trialSecondsUsed, record.cooldownUntil || null]
    );
  } catch {}
  await kvSet(`copilot_device_trial_${record.deviceHash}`, record);
}
