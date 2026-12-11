import type { CommunityModerationRepository } from '../../domain/repositories/community-moderation-repository';
import * as moderation from './moderation.service';

export const communityModerationRepository: CommunityModerationRepository = {
  normalizeSafetySettings: (raw) => moderation.normalizeSafetySettings(raw),
  buildSafetyUpdateChanges: (prevRaw, nextRaw) =>
    moderation.buildSafetyUpdateChanges(prevRaw, nextRaw),
  loadColonySafetyContext: (ctx, target) => moderation.loadColonySafetyContext(ctx, target),
  isUserBannedFromHub: (ctx, hubId, userId) =>
    moderation.isUserBannedFromHub(ctx, hubId, userId),
  getActiveMemberTimeout: (ctx, hubId, userId) =>
    moderation.getActiveMemberTimeout(ctx, hubId, userId),
  listActiveHubTimeouts: (ctx, hubId) => moderation.listActiveHubTimeouts(ctx, hubId),
  setMemberTimeoutInHub: (ctx, params) => moderation.setMemberTimeoutInHub(ctx, params),
  assertColonyModerationPermission: (req, ctx, hubId, requiredPerm, opts) =>
    moderation.assertColonyModerationPermission(req, ctx, hubId, requiredPerm, opts),
  evaluateColonySafetyContent: (ctx, params) =>
    moderation.evaluateColonySafetyContent(ctx, params),
  emitColonySafetyIncident: (ctx, params) => moderation.emitColonySafetyIncident(ctx, params),
  issueJoinCaptchaChallenge: (hubId, userId) =>
    moderation.issueJoinCaptchaChallenge(hubId, userId),
  verifyJoinCaptchaProof: (hubId, userId, body) =>
    moderation.verifyJoinCaptchaProof(hubId, userId, body),
  evaluateJoinRaidAndChallenge: (ctx, params) =>
    moderation.evaluateJoinRaidAndChallenge(ctx, params),
  deleteUserMessagesInHub: (ctx, params) => moderation.deleteUserMessagesInHub(ctx, params),
  verifyChannelAccess: (ctx, callerId, channelId, opts) =>
    moderation.verifyChannelAccess(ctx, callerId, channelId, opts),
};
