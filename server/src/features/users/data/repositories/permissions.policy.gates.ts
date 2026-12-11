import { evaluateRelationship } from './permissions.policy.relationship';
import { detectSpamMessage } from './permissions.policy.content';
import { loadUserFullSettings, loadUserPermissions } from './permissions.settings';
import { PermissionsSettingsPayload, PolicyEvalContext, SafeDirectMessagingMode } from '../../domain/entities/permissions.types';

export async function evaluateFriendRequestPermission(
  ctx: PolicyEvalContext,
  senderId: string,
  receiverId: string,
): Promise<{ allowed: boolean; status?: number; error?: string; message?: string; perms: PermissionsSettingsPayload }> {
  const perms = await loadUserPermissions(ctx, receiverId);
  const rel = await evaluateRelationship(ctx, senderId, receiverId);

  if (rel.isBlocked) {
    return {
      allowed: false,
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir.',
      perms,
    };
  }

  const fr = perms.allowFriendRequestsFrom;
  if (fr.everyone) {
    return { allowed: true, perms };
  }

  if (fr.friendsOfFriends && rel.mutualFriendsCount > 0) {
    return { allowed: true, perms };
  }

  // "Colony members can only send you friend requests from colonies where you also allow Direct Messages."
  if (fr.serverMembers && rel.sharedColonyIds.length > 0) {
    const allowsFromSharedColony = rel.sharedColonyIds.some((hubId) => {
      const override = perms.colonyDmOverrides?.[hubId];
      const effectiveDm = override !== undefined ? override : perms.allowDmsFromServerMembers;
      return effectiveDm !== false;
    });
    if (allowsFromSharedColony) {
      return { allowed: true, perms };
    }
  }

  return {
    allowed: false,
    status: 403,
    error: 'FRIEND_REQUEST_RESTRICTED',
    message: 'Pengguna ini membatasi siapa yang dapat mengirim permintaan pertemanan sesuai pengaturan Izin Pesan mereka.',
    perms,
  };
}

export async function evaluateDirectMessagePolicy(
  ctx: PolicyEvalContext,
  params: {
    channelId: string;
    senderId: string;
    peerId: string;
    content?: string;
    attachments?: any[];
    isGameInvite?: boolean;
    isAgeRestrictedCommand?: boolean;
    isExplicitSpam?: boolean;
  },
): Promise<{
  action: 'deliver' | 'queue_request' | 'reject';
  status?: number;
  error?: string;
  message?: string;
  isSpam?: boolean;
  mutualServers?: number;
  shouldScanSafeDm?: boolean;
  safeDirectMessaging?: SafeDirectMessagingMode;
  isFriendSender?: boolean;
}> {
  const { channelId, senderId, peerId, content, attachments, isGameInvite, isAgeRestrictedCommand, isExplicitSpam } = params;

  const [senderPerms, recipientFull, rel] = await Promise.all([
    loadUserPermissions(ctx, senderId),
    loadUserFullSettings(ctx, peerId),
    evaluateRelationship(ctx, senderId, peerId, channelId),
  ]);
  const recipientPerms = recipientFull.permissions;
  const safeDirectMessaging = recipientFull.privacy.safeDirectMessaging || 'safe';
  const shouldScanSafeDm =
    safeDirectMessaging === 'safe'
      ? true
      : safeDirectMessaging === 'friends'
        ? !rel.areFriends
        : false;

  if (rel.isBlocked) {
    return {
      action: 'reject',
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Pesan tidak dapat dikirim karena salah satu pengguna memblokir.',
    };
  }

  if (isAgeRestrictedCommand && !senderPerms.allowAgeRestrictedCommands) {
    return {
      action: 'reject',
      status: 403,
      error: 'AGE_RESTRICTED_COMMAND_DISABLED',
      message: 'Perintah aplikasi terbatas usia (18+) dinonaktifkan di pengaturan Izin Pesan Anda.',
    };
  }

  const hasActivityInvite =
    Boolean(isGameInvite) || (Array.isArray(attachments) && attachments.some((a) => a?.type === 'activity'));
  if (hasActivityInvite && !recipientPerms.allowGameDmsAndInvites) {
    return {
      action: 'reject',
      status: 403,
      error: 'GAME_DMS_DISABLED',
      message: 'Penerima menonaktifkan pesan langsung dan undangan dari game/aplikasi terhubung.',
    };
  }

  const spamDetected = detectSpamMessage(content, attachments, isExplicitSpam);
  const spamRuleTriggered =
    recipientPerms.spamFilterOption === 'all'
      ? spamDetected
      : recipientPerms.spamFilterOption === 'non-friends'
        ? !rel.areFriends && spamDetected
        : false;

  // Friends and previously accepted DM conversations bypass non-friend gates unless 'all' spam filter catches phishing/spam
  if (rel.areFriends || rel.hasAcceptedDmConversation) {
    if (spamRuleTriggered && recipientPerms.enableMessageRequests) {
      return {
        action: 'queue_request',
        isSpam: true,
        mutualServers: rel.sharedColonyIds.length,
      };
    }
    if (spamRuleTriggered && !recipientPerms.enableMessageRequests) {
      return {
        action: 'reject',
        status: 403,
        error: 'MESSAGE_FILTERED_AS_SPAM',
        message: 'Pesan ditolak oleh filter keamanan spam penerima.',
      };
    }
    return {
      action: 'deliver',
      shouldScanSafeDm,
      safeDirectMessaging,
      isFriendSender: rel.areFriends,
    };
  }

  // Non-friend first contact: evaluate shared colony DM permission + colony overrides
  const allowedViaSharedColony = rel.sharedColonyIds.some((hubId) => {
    const override = recipientPerms.colonyDmOverrides?.[hubId];
    return (override !== undefined ? override : recipientPerms.allowDmsFromServerMembers) !== false;
  });

  // If recipient explicitly disabled DMs for all shared colonies (or global server-member DMs when no shared colony), reject immediately
  if (!allowedViaSharedColony && (rel.sharedColonyIds.length > 0 || !recipientPerms.allowDmsFromServerMembers || !recipientPerms.enableMessageRequests)) {
    return {
      action: 'reject',
      status: 403,
      error: 'DM_DISABLED_BY_RECIPIENT',
      message: 'Pengguna ini tidak menerima pesan langsung dari anggota colony atau non-teman.',
    };
  }

  // Filter suspected spam into Spam inbox when Spam Filter catches it
  if (spamRuleTriggered) {
    return {
      action: 'queue_request',
      isSpam: true,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  // Non-friends go to Permintaan Pesan when Message Requests is enabled, or deliver directly when Message Requests is off
  if (recipientPerms.enableMessageRequests || rel.sharedColonyIds.length === 0) {
    if (!recipientPerms.enableMessageRequests) {
      return {
        action: 'reject',
        status: 403,
        error: 'DM_DISABLED_BY_RECIPIENT',
        message: 'Pengguna ini menonaktifkan penerimaan pesan dari non-teman.',
      };
    }
    return {
      action: 'queue_request',
      isSpam: false,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  return {
    action: 'deliver',
    shouldScanSafeDm,
    safeDirectMessaging,
    isFriendSender: rel.areFriends,
  };
}

export async function enforceMessageRequestCreatePolicy(
  ctx: PolicyEvalContext,
  params: { senderId: string; receiverId: string; initialMessage?: string; explicitSpam?: boolean; mutualServers?: number },
): Promise<{
  allowed: boolean;
  status?: number;
  error?: string;
  message?: string;
  isSpam: boolean;
  mutualServers: number;
}> {
  const { senderId, receiverId, initialMessage, explicitSpam, mutualServers } = params;
  const [recipientPerms, rel] = await Promise.all([
    loadUserPermissions(ctx, receiverId),
    evaluateRelationship(ctx, senderId, receiverId),
  ]);

  if (rel.isBlocked) {
    return {
      allowed: false,
      status: 403,
      error: 'USER_BLOCKED',
      message: 'Tidak dapat mengirim permintaan pesan karena pengguna memblokir.',
      isSpam: false,
      mutualServers: 0,
    };
  }

  const allowedViaSharedColony = rel.sharedColonyIds.some((hubId) => {
    const override = recipientPerms.colonyDmOverrides?.[hubId];
    return (override !== undefined ? override : recipientPerms.allowDmsFromServerMembers) !== false;
  });

  if (!recipientPerms.enableMessageRequests || (!allowedViaSharedColony && (rel.sharedColonyIds.length > 0 || !recipientPerms.allowDmsFromServerMembers))) {
    return {
      allowed: false,
      status: 403,
      error: 'MESSAGE_REQUESTS_DISABLED',
      message: 'Pengguna ini menonaktifkan penerimaan Permintaan Pesan.',
      isSpam: false,
      mutualServers: rel.sharedColonyIds.length,
    };
  }

  const spamDetected = detectSpamMessage(initialMessage, undefined, explicitSpam);
  const isSpam =
    recipientPerms.spamFilterOption === 'all'
      ? spamDetected
      : recipientPerms.spamFilterOption === 'non-friends'
        ? !rel.areFriends && spamDetected
        : false;

  return {
    allowed: true,
    isSpam,
    mutualServers: typeof mutualServers === 'number' && mutualServers > 0 ? mutualServers : rel.sharedColonyIds.length,
  };
}
