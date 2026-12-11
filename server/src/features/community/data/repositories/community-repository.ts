import type {
  CommunityIntegrationsRepository,
  CommunityKvParityRepository,
} from '../../domain/repositories/community-repository';
import * as integrations from './integrations.service';
import * as kvParity from './kv-parity.service';

export const communityIntegrationsRepository: CommunityIntegrationsRepository = {
  listColonyWebhooks: (colonyId) => integrations.listColonyWebhooks(colonyId),
  listMyWebhooks: (userId) => integrations.listMyWebhooks(userId),
  createColonyWebhook: (params) => integrations.createColonyWebhook(params),
  updateColonyWebhook: (params) => integrations.updateColonyWebhook(params),
  regenerateWebhookToken: (params) => integrations.regenerateWebhookToken(params),
  deleteColonyWebhook: (params) => integrations.deleteColonyWebhook(params),
  listAnnouncementChannels: () => integrations.listAnnouncementChannels(),
  listFollowedChannels: (colonyId, channelIdFilter) =>
    integrations.listFollowedChannels(colonyId, channelIdFilter),
  followAnnouncementChannel: (params) => integrations.followAnnouncementChannel(params),
  updateFollowedChannel: (params) => integrations.updateFollowedChannel(params),
  unfollowChannel: (params) => integrations.unfollowChannel(params),
  deliverFollowedChannelCrossposts: (params) => integrations.deliverFollowedChannelCrossposts(params),
  testFollowedChannel: (params) => integrations.testFollowedChannel(params),
  getHubIntegrationsRecord: (hubId) => integrations.getHubIntegrationsRecord(hubId),
  normalizeCreatorChannel: (provider, rawInput) =>
    integrations.normalizeCreatorChannel(provider, rawInput),
  saveCreatorIntegration: (params) => integrations.saveCreatorIntegration(params),
  disconnectCreatorIntegration: (params) => integrations.disconnectCreatorIntegration(params),
  verifyCreatorChannelPublic: (provider, normalized, options) =>
    integrations.verifyCreatorChannelPublic(provider, normalized, options),
  announceCreatorLiveTest: (params) => integrations.announceCreatorLiveTest(params),
  syncCreatorIntegration: (params) => integrations.syncCreatorIntegration(params),
};

export const communityKvParityRepository: CommunityKvParityRepository = {
  hydrateCommunityMemoryFromKv: (stores) => kvParity.hydrateCommunityMemoryFromKv(stores),
  persistCoreStoreKv: (name, data) => kvParity.persistCoreStoreKv(name, data),
  listThreadsKv: (channelId, search) => kvParity.listThreadsKv(channelId, search),
  listThreadMessagesKv: (threadId) => kvParity.listThreadMessagesKv(threadId),
  getTemplateKv: (codeOrHubId, byHub) => kvParity.getTemplateKv(codeOrHubId, byHub),
  upsertTemplateKv: (tpl) => kvParity.upsertTemplateKv(tpl),
  deleteTemplateKv: (hubId) => kvParity.deleteTemplateKv(hubId),
  listApplicationsKv: (hubId) => kvParity.listApplicationsKv(hubId),
  upsertApplicationKv: (hubId, appItem) => kvParity.upsertApplicationKv(hubId, appItem),
  getBlockedUsersKv: (userId) => kvParity.getBlockedUsersKv(userId),
  setBlockedUserKv: (userId, targetUserId, blocked) =>
    kvParity.setBlockedUserKv(userId, targetUserId, blocked),
  listServerInvitesKv: (userId) => kvParity.listServerInvitesKv(userId),
  addServerInviteKv: (invite) => kvParity.addServerInviteKv(invite),
  updateServerInviteStatusKv: (id, status) => kvParity.updateServerInviteStatusKv(id, status),
  listCollectionKv: (key) => kvParity.listCollectionKv(key),
  upsertCollectionKv: (key, item) => kvParity.upsertCollectionKv(key, item),
  deleteCollectionKv: (key, id) => kvParity.deleteCollectionKv(key, id),
  buildOfflineUserRecord: (userId) => kvParity.buildOfflineUserRecord(userId),
  listOfflineUsers: (query, limit) => kvParity.listOfflineUsers(query, limit),
  buildOfflineColonyMembers: (params) => kvParity.buildOfflineColonyMembers(params),
  buildRealOfflineStatsAndInsights: (params) => kvParity.buildRealOfflineStatsAndInsights(params),
};
