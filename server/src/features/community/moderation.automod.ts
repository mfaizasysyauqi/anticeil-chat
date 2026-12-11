import { kvGet } from '../../infrastructure/db';
import { classifyMessageSensitivity } from '../users/permissions.service';
import { recordColonyAuditLog } from './notifications-audit.service';
import { getActiveMemberTimeout } from './moderation.members';
import { loadColonySafetyContext, normalizeSafetySettings } from './moderation.safety';
import type { ModerationRuntimeCtx } from './moderation.runtime';

const FLAGGED_ABUSE_WORDS = [
  'scam',
  'phishing',
  'carding',
  'slot gacor',
  'judol',
  'judi online',
  'hack akun',
  'kirim saldo',
  'cheat gratis',
  'token grabber',
];

const SEVERE_PROFANITY_WORDS = [
  'anjing',
  'bangsat',
  'babi',
  'kontol',
  'memek',
  'ngentot',
  'fuck',
  'bitch',
  'asshole',
  'kys',
];

const KNOWN_SPAM_PATTERNS = [
  /free[-.\s]?nitro/i,
  /discord[-.\s]?(?:nitro|gift|app\.ru)/i,
  /steamcommun[il]ty/i,
  /airdrop[-.\s]?claim/i,
  /wallet[-.\s]?connect[-.\s]?claim/i,
  /grabify\.link/i,
  /iplogger\.org/i,
  /@everyone\s+.*(?:http|free|claim|airdrop)/i,
];

const EXPLICIT_URL_OR_NAME_PATTERN = /(nsfw|porn|xxx|hentai|nude|gore|explicit|bokep|sexvideo)/i;
const repeatedContentWindow = new Map<string, { content: string; time: number }>();
const newMemberRateWindow = new Map<string, number>();

/** Logs AutoMod/Safety incidents into audit log, memory/KV, and realtime Socket.IO alerts. */
export async function emitColonySafetyIncident(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    type: 'AUTOMOD_BLOCK' | 'RAID_ALERT' | 'INVITES_PAUSED';
    targetName: string;
    channelId?: string | null;
    matchedKeyword?: string;
    rule?: string;
    reason?: string;
  }
) {
  await recordColonyAuditLog({
    ds: ctx.ds,
    dbReady: ctx.dbReady,
    app: ctx.app,
    memoryAuditLog: ctx.memoryAuditLog || {},
    hubId: params.hubId,
    action: params.type,
    actorId: 'automod',
    actorName: 'AutoMod',
    targetName: params.targetName,
    details: {
      rule: params.rule || params.type,
      keyword: params.matchedKeyword || undefined,
      matchedKeyword: params.matchedKeyword || undefined,
      channelId: params.channelId || undefined,
      reason: params.reason || undefined,
    },
  }).catch(() => {});

  if (ctx.app?.io) {
    ctx.app.io.emit('COMMUNITY_SAFETY_ALERT', {
      type: params.type,
      hubId: params.hubId,
      channelId: params.channelId || null,
      senderName: params.targetName,
      matchedKeyword: params.matchedKeyword || params.rule || '',
      reason: params.reason || '',
      timestamp: new Date().toISOString(),
    });
  }
}

/** Evaluates a message, edit, or thread payload against all active Colony safety & AutoMod policies. */
export async function evaluateColonySafetyContent(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    channelId?: string | null;
    senderId?: string | null;
    senderName?: string | null;
    senderRole?: string | null;
    content?: string | null;
    attachments?: any[] | null;
    draftSafety?: any;
    dryRun?: boolean;
  }
): Promise<
  | { allowed: true }
  | { allowed: false; status: number; error: string; message: string; rule: string; matchedKeyword?: string }
> {
  const { hubId, hubRow, safety: savedSafety } = await loadColonySafetyContext(ctx, {
    hubId: params.hubId,
    channelId: params.channelId,
  });
  const safety = params.draftSafety ? normalizeSafetySettings(params.draftSafety) : savedSafety;
  const effectiveHubId = hubId || params.hubId;
  const senderId = String(params.senderId || '').trim();
  const senderName = String(params.senderName || 'Anggota');
  const senderRole = String(params.senderRole || 'member').toLowerCase();
  const isPrivileged = senderRole === 'owner' || senderRole === 'admin';
  const isModeratorOrHigher = isPrivileged || senderRole === 'moderator';
  const contentStr = String(params.content || '');
  const lowerContent = contentStr.toLowerCase();
  const atts = Array.isArray(params.attachments) ? params.attachments : [];
  const dryRun = Boolean(params.dryRun);

  if (!dryRun && effectiveHubId && senderId && senderId !== 'default-user' && senderId !== 'system') {
    const activeTimeout = await getActiveMemberTimeout(ctx, effectiveHubId, senderId);
    if (activeTimeout) {
      return {
        allowed: false,
        status: 403,
        error: 'USER_TIMED_OUT',
        rule: 'timeout',
        message: `Anda sedang dalam status timeout hingga ${new Date(activeTimeout.until).toLocaleString('id-ID')}.`,
      };
    }
  }

  // 1. Restrict @everyone / @here mentions
  if ((safety.autoMod.blockEveryoneMentions || safety.permissions.restrictEveryoneMention) && !isPrivileged) {
    if (lowerContent.includes('@everyone') || lowerContent.includes('@here')) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: lowerContent.includes('@everyone') ? '@everyone' : '@here',
          rule: 'restrictEveryoneMention',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_EVERYONE_MENTION',
        rule: 'blockEveryoneMentions',
        matchedKeyword: lowerContent.includes('@everyone') ? '@everyone' : '@here',
        message: 'Pesan diblokir oleh AutoMod: penyebutan @everyone/@here dibatasi untuk moderator dan admin.',
      };
    }
  }

  // 2. Custom Blocklist keywords check
  if (safety.autoMod.customBlocklist.length > 0 && lowerContent) {
    const matched = safety.autoMod.customBlocklist.find((kw) => kw && lowerContent.includes(kw.toLowerCase()));
    if (matched) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matched,
          rule: 'customBlocklist',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_CUSTOM_KEYWORD',
        rule: 'customBlocklist',
        matchedKeyword: matched,
        message: `Pesan diblokir oleh AutoMod: mengandung frasa terlarang ("${matched}").`,
      };
    }
  }

  // 3. Commonly flagged words check
  if (safety.autoMod.blockFlaggedWords && lowerContent) {
    const matchedFlag = FLAGGED_ABUSE_WORDS.find((w) => lowerContent.includes(w));
    if (matchedFlag) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matchedFlag,
          rule: 'blockFlaggedWords',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_FLAGGED_WORD',
        rule: 'blockFlaggedWords',
        matchedKeyword: matchedFlag,
        message: `Pesan diblokir oleh AutoMod: terdeteksi kata berisiko tinggi ("${matchedFlag}").`,
      };
    }
  }

  // 4. Severe Profanity & Hate Speech
  if (safety.autoMod.blockSevereProfanity && lowerContent) {
    const matchedProf = SEVERE_PROFANITY_WORDS.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(lowerContent) || (w.length >= 5 && lowerContent.includes(w)));
    if (matchedProf) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: matchedProf,
          rule: 'blockSevereProfanity',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_PROFANITY',
        rule: 'blockSevereProfanity',
        matchedKeyword: matchedProf,
        message: 'Pesan diblokir oleh AutoMod: mengandung kata-kata kasar atau ujaran terlarang.',
      };
    }
  }

  // 5. Known Spam & Phishing Links
  if (safety.dmSpamProtection.blockKnownSpam && contentStr) {
    const matchedPattern = KNOWN_SPAM_PATTERNS.find((re) => re.test(contentStr));
    if (matchedPattern) {
      if (!dryRun) {
        await emitColonySafetyIncident(ctx, {
          hubId: effectiveHubId,
          type: 'AUTOMOD_BLOCK',
          targetName: senderName,
          channelId: params.channelId,
          matchedKeyword: 'phishing-spam-link',
          rule: 'blockKnownSpam',
        });
      }
      return {
        allowed: false,
        status: 400,
        error: 'AUTOMOD_KNOWN_SPAM',
        rule: 'blockKnownSpam',
        matchedKeyword: 'phishing-spam-link',
        message: 'Pesan diblokir oleh Proteksi Spam: terdeteksi pola tautan phishing atau penipuan.',
      };
    }
  }

  // 6. External Community Invite Links
  if (safety.dmSpamProtection.filterInvites && !isPrivileged && contentStr) {
    const extMatch = contentStr.match(/(discord\.(?:gg|com\/invite)|t\.me\/joinchat|t\.me\/[a-zA-Z0-9_]+|anticeil\.com\/invite\/[a-zA-Z0-9_-]+)/i);
    if (extMatch) {
      const ownCode = String(hubRow?.invite_code || hubRow?.inviteCode || '').toLowerCase();
      const vanity = String(hubRow?.custom_invite_vanity || hubRow?.customInviteVanity || '').toLowerCase();
      const matchedStr = extMatch[0].toLowerCase();
      const isSelfInvite = (ownCode && matchedStr.includes(ownCode)) || (vanity && matchedStr.includes(vanity));
      if (!isSelfInvite) {
        if (!dryRun) {
          await emitColonySafetyIncident(ctx, {
            hubId: effectiveHubId,
            type: 'AUTOMOD_BLOCK',
            targetName: senderName,
            channelId: params.channelId,
            matchedKeyword: extMatch[0],
            rule: 'filterInvites',
          });
        }
        return {
          allowed: false,
          status: 400,
          error: 'AUTOMOD_INVITE_FILTERED',
          rule: 'filterInvites',
          matchedKeyword: extMatch[0],
          message: 'Pesan diblokir: tautan undangan komunitas luar tidak diizinkan oleh kebijakan keamanan colony.',
        };
      }
    }
  }

  // 7. Repeated Character Flooding & Duplicate Spam
  if (safety.autoMod.blockSpamRepeated && contentStr) {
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

  // 8. Explicit Media & Sensitivity Scan inside Colony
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

  // 9. Disable Uploads for Unverified / Brand-New Members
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

  // 10. Rate-limit Rapid Messages from New Members (<10 minutes in colony)
  if (!dryRun && safety.dmSpamProtection.rateLimitNewMembers && !isModeratorOrHigher && senderId && senderId !== 'default-user') {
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

  return { allowed: true };
}
