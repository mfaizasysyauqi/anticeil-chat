import { kvGet } from '../../../../core/infrastructure/db';
import type { ModerationRuntimeCtx } from './moderation.runtime';

export interface ColonySafetySettingsState {
  raidProtection: {
    captchaOnJoin: boolean;
    raidAlerts: boolean;
    autoPauseInvites: boolean;
  };
  dmSpamProtection: {
    filterExplicitMedia: boolean;
    blockKnownSpam: boolean;
    rateLimitNewMembers: boolean;
    warnUnverifiedLinks: boolean;
    filterInvites: boolean;
  };
  autoMod: {
    blockFlaggedWords: boolean;
    blockSevereProfanity: boolean;
    blockSpamRepeated: boolean;
    blockEveryoneMentions: boolean;
    customBlocklist: string[];
  };
  permissions: {
    restrictEveryoneMention: boolean;
    disableUploadsUnverified: boolean;
    require2faModeration: boolean;
  };
}

export const DEFAULT_COLONY_SAFETY: ColonySafetySettingsState = {
  raidProtection: {
    captchaOnJoin: true,
    raidAlerts: true,
    autoPauseInvites: false,
  },
  dmSpamProtection: {
    filterExplicitMedia: true,
    blockKnownSpam: true,
    rateLimitNewMembers: true,
    warnUnverifiedLinks: true,
    filterInvites: true,
  },
  autoMod: {
    blockFlaggedWords: true,
    blockSevereProfanity: false,
    blockSpamRepeated: false,
    blockEveryoneMentions: false,
    customBlocklist: ['free nitro', 'crypto-airdrop', 'steam-gift-card'],
  },
  permissions: {
    restrictEveryoneMention: true,
    disableUploadsUnverified: false,
    require2faModeration: false,
  },
};

/** Merges raw/partial Colony safety settings with platform defaults. */
export function normalizeSafetySettings(raw: any): ColonySafetySettingsState {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    raidProtection: {
      captchaOnJoin: src.raidProtection?.captchaOnJoin ?? DEFAULT_COLONY_SAFETY.raidProtection.captchaOnJoin,
      raidAlerts: src.raidProtection?.raidAlerts ?? DEFAULT_COLONY_SAFETY.raidProtection.raidAlerts,
      autoPauseInvites: src.raidProtection?.autoPauseInvites ?? DEFAULT_COLONY_SAFETY.raidProtection.autoPauseInvites,
    },
    dmSpamProtection: {
      filterExplicitMedia: src.dmSpamProtection?.filterExplicitMedia ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterExplicitMedia,
      blockKnownSpam: src.dmSpamProtection?.blockKnownSpam ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.blockKnownSpam,
      rateLimitNewMembers: src.dmSpamProtection?.rateLimitNewMembers ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.rateLimitNewMembers,
      warnUnverifiedLinks: src.dmSpamProtection?.warnUnverifiedLinks ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.warnUnverifiedLinks,
      filterInvites: src.dmSpamProtection?.filterInvites ?? DEFAULT_COLONY_SAFETY.dmSpamProtection.filterInvites,
    },
    autoMod: {
      blockFlaggedWords: src.autoMod?.blockFlaggedWords ?? DEFAULT_COLONY_SAFETY.autoMod.blockFlaggedWords,
      blockSevereProfanity: src.autoMod?.blockSevereProfanity ?? DEFAULT_COLONY_SAFETY.autoMod.blockSevereProfanity,
      blockSpamRepeated: src.autoMod?.blockSpamRepeated ?? DEFAULT_COLONY_SAFETY.autoMod.blockSpamRepeated,
      blockEveryoneMentions: src.autoMod?.blockEveryoneMentions ?? DEFAULT_COLONY_SAFETY.autoMod.blockEveryoneMentions,
      customBlocklist: Array.isArray(src.autoMod?.customBlocklist)
        ? src.autoMod.customBlocklist.map((w: any) => String(w || '').trim()).filter(Boolean)
        : [...DEFAULT_COLONY_SAFETY.autoMod.customBlocklist],
    },
    permissions: {
      restrictEveryoneMention: src.permissions?.restrictEveryoneMention ?? DEFAULT_COLONY_SAFETY.permissions.restrictEveryoneMention,
      disableUploadsUnverified: src.permissions?.disableUploadsUnverified ?? DEFAULT_COLONY_SAFETY.permissions.disableUploadsUnverified,
      require2faModeration: src.permissions?.require2faModeration ?? DEFAULT_COLONY_SAFETY.permissions.require2faModeration,
    },
  };
}

/** Computes granular audit diff items when Colony safety settings change. */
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

/** Resolves Colony hub metadata and safety settings across SQL and KV stores. */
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
