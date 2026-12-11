import {
  FLAGGED_ABUSE_WORDS,
  KNOWN_SPAM_PATTERNS,
  SEVERE_PROFANITY_WORDS,
} from './moderation.automod.patterns';
import { emitColonySafetyIncident } from './moderation.automod.incident';
import type { AutomodBlockResult, AutomodEvalContext } from '../../domain/entities/moderation.automod.types';

export async function runContentAutomodChecks(e: AutomodEvalContext): Promise<AutomodBlockResult | null> {
  const {
    ctx,
    params,
    safety,
    effectiveHubId,
    senderName,
    isPrivileged,
    contentStr,
    lowerContent,
    dryRun,
    hubRow,
  } = e;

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

  return null;
}
