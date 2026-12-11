import { kvGet } from '../../../../core/infrastructure/db';
import {
  DEFAULT_COLONY_SAFETY,
  normalizeSafetySettings,
  type ColonySafetySettingsState,
} from '../../domain/usecases/normalize-safety-settings';
import type { ModerationRuntimeCtx } from './moderation.runtime';

export { DEFAULT_COLONY_SAFETY, normalizeSafetySettings };
export type { ColonySafetySettingsState };

export function buildSafetyUpdateChanges(prevRaw: any, nextRaw: any) {
  const prev = normalizeSafetySettings(prevRaw);
  const next = normalizeSafetySettings(nextRaw);
  const sections: Array<{ key: keyof ColonySafetySettingsState; label: string }> = [
    { key: 'raidProtection', label: 'Proteksi Raid & CAPTCHA' },
    { key: 'dmSpamProtection', label: 'Proteksi DM & Spam' },
    { key: 'autoMod', label: 'AutoMod & Daftar Kata' },
    { key: 'permissions', label: 'Izin & Verifikasi' },
  ];
  const changes: Array<{ field: string; label: string; oldValue: any; newValue: any }> = [];
  for (const sec of sections) {
    if (JSON.stringify(prev[sec.key]) !== JSON.stringify(next[sec.key])) {
      changes.push({
        field: sec.key,
        label: sec.label,
        oldValue: prev[sec.key],
        newValue: next[sec.key],
      });
    }
  }
  return {
    changes,
    summaryFields: changes.map((c) => c.label),
  };
}

export async function loadColonySafetyContext(
  ctx: ModerationRuntimeCtx,
  target: { hubId?: string | null; channelId?: string | null }
): Promise<{
  hubId: string | null;
  hubRow: any | null;
  safety: ColonySafetySettingsState;
}> {
  let hubId = target.hubId || null;

  if (!hubId && target.channelId) {
    if (ctx.ds && ctx.dbReady) {
      try {
        const chRows = await ctx.ds.query(
          'SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
          [target.channelId]
        );
        if (chRows?.[0]?.hub_id) hubId = chRows[0].hub_id;
      } catch {}
    }
    if (!hubId && Array.isArray(ctx.memoryChannels)) {
      const memCh = ctx.memoryChannels.find((c) => c?.id === target.channelId);
      hubId = memCh?.hubId || memCh?.colonyId || null;
    }
  }

  if (!hubId || hubId === 'anticeil') {
    return { hubId: null, hubRow: null, safety: normalizeSafetySettings(null) };
  }

  let hubRow: any | null = null;
  let safetyRaw: any = null;

  if (ctx.ds && ctx.dbReady) {
    try {
      const rows = await ctx.ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
      if (rows?.[0]) {
        hubRow = rows[0];
        safetyRaw = rows[0].safety_settings;
        if (typeof safetyRaw === 'string') {
          try {
            safetyRaw = JSON.parse(safetyRaw);
          } catch {
            safetyRaw = null;
          }
        }
      }
    } catch {}
  }

  if (!hubRow && Array.isArray(ctx.memoryHubs)) {
    hubRow = ctx.memoryHubs.find((h) => h?.id === hubId) || null;
    if (hubRow?.safetySettings) safetyRaw = hubRow.safetySettings;
  }

  if (!safetyRaw || (typeof safetyRaw === 'object' && Object.keys(safetyRaw).length === 0)) {
    const kvSafety = await kvGet<any>(`colony_safety_${hubId}`, null);
    if (kvSafety && typeof kvSafety === 'object') {
      safetyRaw = kvSafety;
    }
  }

  return {
    hubId,
    hubRow,
    safety: normalizeSafetySettings(safetyRaw),
  };
}
