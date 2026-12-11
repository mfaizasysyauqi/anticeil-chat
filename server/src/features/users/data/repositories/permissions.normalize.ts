import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { clampUserSettingsWithFamilySafeguards } from '../../../family/data/repositories/family.service';
import { ActivityPrivacySettingsPayload, PermissionsSettingsPayload, PrivacySettingsPayload, SensitiveFilterLevel } from '../../domain/entities/permissions.types';

function normalizeFilterLevel(v: any, fallback: SensitiveFilterLevel): SensitiveFilterLevel {
  return v === 'show' || v === 'blur' || v === 'block' ? v : fallback;
}

export function normalizePermissionsSettings(rawPerms: any, rawPrivacy?: any): PermissionsSettingsPayload {
  const p = rawPerms && typeof rawPerms === 'object' ? rawPerms : {};
  const priv = rawPrivacy && typeof rawPrivacy === 'object' ? rawPrivacy : {};
  const rawOverrides = p.colonyDmOverrides && typeof p.colonyDmOverrides === 'object' ? p.colonyDmOverrides : {};
  const cleanOverrides: Record<string, boolean> = {};
  for (const [hubId, val] of Object.entries(rawOverrides)) {
    if (typeof val === 'boolean' && hubId) {
      cleanOverrides[hubId] = val;
    }
  }

  const matureIn = p.contentFilterSettings?.mature || {};
  const graphicIn = p.contentFilterSettings?.graphic || {};
  const frIn = p.allowFriendRequestsFrom || priv.allowFriendRequestsFrom || {};

  return {
    contentFilterTab: p.contentFilterTab === 'graphic' ? 'graphic' : 'mature',
    contentFilterSettings: {
      mature: {
        friends: normalizeFilterLevel(matureIn.friends, 'show'),
        others: normalizeFilterLevel(matureIn.others, 'block'),
        server: normalizeFilterLevel(matureIn.server, 'show'),
      },
      graphic: {
        friends: normalizeFilterLevel(graphicIn.friends, 'show'),
        others: normalizeFilterLevel(graphicIn.others, 'block'),
        server: normalizeFilterLevel(graphicIn.server, 'show'),
      },
    },
    allowAgeRestrictedCommands: Boolean(p.allowAgeRestrictedCommands),
    allowAgeRestrictedIos: Boolean(p.allowAgeRestrictedIos),
    spamFilterOption:
      p.spamFilterOption === 'all' || p.spamFilterOption === 'none' || p.spamFilterOption === 'non-friends'
        ? p.spamFilterOption
        : 'non-friends',
    enableMessageRequests: p.enableMessageRequests !== undefined ? Boolean(p.enableMessageRequests) : true,
    showPersonalizedFriendRequests:
      p.showPersonalizedFriendRequests !== undefined ? Boolean(p.showPersonalizedFriendRequests) : true,
    allowGameDmsAndInvites: p.allowGameDmsAndInvites !== undefined ? Boolean(p.allowGameDmsAndInvites) : true,
    gameDmsVisibility:
      p.gameDmsVisibility === 'game-players' || p.gameDmsVisibility === 'none' ? p.gameDmsVisibility : 'all',
    allowDmsFromServerMembers:
      p.allowDmsFromServerMembers !== undefined
        ? Boolean(p.allowDmsFromServerMembers)
        : priv.allowDmsFromServerMembers !== undefined
          ? Boolean(priv.allowDmsFromServerMembers)
          : true,
    colonyDmOverrides: cleanOverrides,
    allowFriendRequestsFrom: {
      everyone: frIn.everyone !== undefined ? Boolean(frIn.everyone) : true,
      friendsOfFriends: frIn.friendsOfFriends !== undefined ? Boolean(frIn.friendsOfFriends) : true,
      serverMembers: frIn.serverMembers !== undefined ? Boolean(frIn.serverMembers) : true,
    },
  };
}

function normalizeBooleanRecord(raw: any): Record<string, boolean> {
  const src = raw && typeof raw === 'object' ? raw : {};
  const clean: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k && typeof v === 'boolean') {
      clean[k] = v;
    }
  }
  return clean;
}

export function normalizePrivacySettings(
  rawPrivacy: any,
  rawPerms?: PermissionsSettingsPayload,
): PrivacySettingsPayload {
  const priv = rawPrivacy && typeof rawPrivacy === 'object' ? rawPrivacy : {};
  const fr = rawPerms?.allowFriendRequestsFrom || priv.allowFriendRequestsFrom || {};
  return {
    safeDirectMessaging:
      priv.safeDirectMessaging === 'friends' || priv.safeDirectMessaging === 'none'
        ? priv.safeDirectMessaging
        : 'safe',
    allowDmsFromServerMembers:
      rawPerms?.allowDmsFromServerMembers !== undefined
        ? rawPerms.allowDmsFromServerMembers
        : priv.allowDmsFromServerMembers !== undefined
          ? Boolean(priv.allowDmsFromServerMembers)
          : true,
    allowFriendRequestsFrom: {
      everyone: fr.everyone !== undefined ? Boolean(fr.everyone) : true,
      friendsOfFriends: fr.friendsOfFriends !== undefined ? Boolean(fr.friendsOfFriends) : true,
      serverMembers: fr.serverMembers !== undefined ? Boolean(fr.serverMembers) : true,
    },
    useDataForImprovement:
      priv.useDataForImprovement !== undefined ? Boolean(priv.useDataForImprovement) : true,
    useDataForPersonalization:
      priv.useDataForPersonalization !== undefined ? Boolean(priv.useDataForPersonalization) : true,
    voiceE2eeEnabled:
      priv.voiceE2eeEnabled !== undefined ? Boolean(priv.voiceE2eeEnabled) : true,
    profileVisibility:
      priv.profileVisibility === 'friends' || priv.profileVisibility === 'colonies'
        ? priv.profileVisibility
        : 'everyone',
    showConnectedAccounts:
      priv.showConnectedAccounts !== undefined ? Boolean(priv.showConnectedAccounts) : true,
    showProfileActivity:
      priv.showProfileActivity !== undefined ? Boolean(priv.showProfileActivity) : true,
    hideEmailAndPhone: Boolean(priv.hideEmailAndPhone),
    hideAgeRestrictedOnIos: Boolean(priv.hideAgeRestrictedOnIos),
    explicitMediaFilter:
      priv.explicitMediaFilter === 'block' || priv.explicitMediaFilter === 'show'
        ? priv.explicitMediaFilter
        : 'blur',
    dmSpamFilter:
      priv.dmSpamFilter === 'all' || priv.dmSpamFilter === 'none'
        ? priv.dmSpamFilter
        : 'friends',
    allowAgeRestrictedServers: Boolean(priv.allowAgeRestrictedServers),
    useVoiceForImprovement:
      priv.useVoiceForImprovement !== undefined ? Boolean(priv.useVoiceForImprovement) : true,
  };
}

export function normalizeActivityPrivacySettings(rawActivityPrivacy: any): ActivityPrivacySettingsPayload {
  const ap = rawActivityPrivacy && typeof rawActivityPrivacy === 'object' ? rawActivityPrivacy : {};
  return {
    shareMyActivity: ap.shareMyActivity !== undefined ? Boolean(ap.shareMyActivity) : true,
    shareWhenOnline: ap.shareWhenOnline !== undefined ? Boolean(ap.shareWhenOnline) : true,
    shareWhenStreaming: ap.shareWhenStreaming !== undefined ? Boolean(ap.shareWhenStreaming) : true,
    shareServerScope:
      ap.shareServerScope === 'small' || ap.shareServerScope === 'none' ? ap.shareServerScope : 'all',
    allowFriendsJoinGame:
      ap.allowFriendsJoinGame !== undefined ? Boolean(ap.allowFriendsJoinGame) : true,
    allowVoiceParticipantsJoinGame:
      ap.allowVoiceParticipantsJoinGame !== undefined ? Boolean(ap.allowVoiceParticipantsJoinGame) : true,
    colonyPrivacyMap: normalizeBooleanRecord(ap.colonyPrivacyMap),
    activityJoinOverrides: normalizeBooleanRecord(ap.activityJoinOverrides),
  };
}

/** Keeps mirrored Privacy & Permissions fields in lockstep without drift. */
