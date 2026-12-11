import { kvGet } from '../../../../core/infrastructure/db';
import { classifyMessageSensitivity } from '../../../users/data/repositories/permissions.service';
import { emitColonySafetyIncident } from './moderation.automod.incident';
import { EXPLICIT_URL_OR_NAME_PATTERN } from './moderation.automod.patterns';
import { getNewMemberRateWindow, getRepeatedContentWindow } from './moderation.automod.state';
import type { AutomodBlockResult, AutomodEvalContext } from '../../domain/entities/moderation.automod.types';

export async function runRateAutomodChecks(e: AutomodEvalContext): Promise<AutomodBlockResult | null> {
  const {
    ctx,
    params,
    safety,
    effectiveHubId,
    senderId,
    senderName,
    isModeratorOrHigher,
    isPrivileged,
    contentStr,
    atts,
    dryRun,
  } = e;

  if (safety.autoMod.blockSpamRepeated && contentStr) {
    const repeatedContentWindow = getRepeatedContentWindow();
    const charFlood = /(.)\1{8,}/.test(contentStr);
    const key = `${effectiveHubId}:${params.channelId || 'ch'}:${senderId || senderName}`;
    const prev = repeatedContentWindow.get(key);
    const now = Date.now();
    const isRepeat = !dryRun && prev && prev.content === contentStr.trim() && now - prev.time < 5000;
    if (charFlood || isRepeat) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: charFlood ? 'character-flood' : 'duplicate-spam',
          rule: 'blockSpamRepeated',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_REPEATED_SPAM',
        rule: 'blockSpamRepeated',
        matchedKeyword: charFlood ? 'character-flood' : 'duplicate-spam',
        message: 'Pesan diblokir oleh AutoMod: spam pesan berulang atau pemanjangan karakter terdeteksi.',
      };
    }
    if (!dryRun) {
      repeatedContentWindow.set(key, { content: contentStr.trim(), time: now });
    }
  }

  if (safety.dmSpamProtection.filterExplicitMedia && atts.length > 0 && !isPrivileged) {
    const hasExplicitAtt = atts.some((att) =>
      EXPLICIT_URL_OR_NAME_PATTERN.test(`${att?.name || ''} ${att?.url || ''}`)
    );
    const sensitivity = classifyMessageSensitivity(contentStr, atts, undefined, { scanSafeDm: true });
    if (hasExplicitAtt || sensitivity.sensitivity === 'graphic' || sensitivity.sensitivity === 'mature') {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: 'explicit-media',
          rule: 'filterExplicitMedia',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_EXPLICIT_MEDIA',
        rule: 'filterExplicitMedia',
        matchedKeyword: 'explicit-media',
        message: 'Unggahan media eksplisit diblokir oleh Filter Keamanan Colony.',
      };
    }
  }

  if (!dryRun && safety.permissions.disableUploadsUnverified && atts.length > 0 && !isModeratorOrHigher) {
    let isVerified = false;
    if (senderId && senderId !== 'default-user' && !senderId.startsWith('guest_')) {
      if (ctx.ds && ctx.dbReady) {
        try {
          const uRows = await ctx.ds.query(
            'SELECT email_verified, created_at FROM anticeil_users WHERE id = $1 LIMIT 1',
            [senderId]
          );
          if (uRows?.[0]) {
            const ageMs = uRows[0].created_at ? Date.now() - new Date(uRows[0].created_at).getTime() : 99999999;
            isVerified = Boolean(uRows[0].email_verified) && ageMs >= 10 * 60_000;
          }
        } catch {}
      }
      const kvVer = await kvGet<any>(`user_verification_${senderId}`, null);
      if (kvVer?.verified) isVerified = true;
    }
    if (!isVerified) {
      return {
        allowed: false,
        status: 403,
        error: 'UPLOADS_REQUIRE_VERIFICATION',
        rule: 'disableUploadsUnverified',
        message: 'Unggahan lampiran dibatasi hingga akun Anda terverifikasi oleh kebijakan keamanan colony.',
      };
    }
  }

  if (!dryRun && safety.dmSpamProtection.rateLimitNewMembers && !isModeratorOrHigher && senderId && senderId !== 'default-user') {
    const newMemberRateWindow = getNewMemberRateWindow();
    let joinedAtIso: string | null = null;
    if (ctx.ds && ctx.dbReady) {
      try {
        const mRows = await ctx.ds.query(
          'SELECT created_at FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
          [effectiveHubId, senderId]
        );
        if (mRows?.[0]?.created_at) joinedAtIso = new Date(mRows[0].created_at).toISOString();
      } catch {}
    }
    if (!joinedAtIso) {
      joinedAtIso = await kvGet<string | null>(`colony_member_joined_${effectiveHubId}_${senderId}`, null);
    }
    if (joinedAtIso && Date.now() - new Date(joinedAtIso).getTime() < 10 * 60_000) {
      const rlKey = `${effectiveHubId}:${senderId}`;
      const lastSent = newMemberRateWindow.get(rlKey) || 0;
      const now = Date.now();
      if (now - lastSent < 5000) {
        const waitSec = Math.ceil((5000 - (now - lastSent)) / 1000);
        return {
          allowed: false,
          status: 429,
          error: 'NEW_MEMBER_RATE_LIMIT',
          rule: 'rateLimitNewMembers',
          message: `Anggota baru memiliki batas kirim cepat. Coba lagi dalam ${waitSec} detik.`,
        };
      }
      newMemberRateWindow.set(rlKey, now);
    }
  }

  return null;
}
