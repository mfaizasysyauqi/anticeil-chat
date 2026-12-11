export interface CommunityIntegrationsRepository {
  listColonyWebhooks(colonyId: string): Promise<unknown[]>;
  listMyWebhooks(userId: string): Promise<unknown[]>;
  createColonyWebhook(params: {
    colonyId: string;
    channelId: string;
    name?: string;
    avatarUrl?: string | null;
    userId?: string;
    actorName?: string;
  }): Promise<unknown>;
  updateColonyWebhook(params: {
    colonyId: string;
    webhookId: string;
    updates: { name?: string; channelId?: string; avatarUrl?: string | null; enabled?: boolean };
    actorName?: string;
  }): Promise<unknown>;
  regenerateWebhookToken(params: {
    colonyId: string;
    webhookId: string;
    actorName?: string;
  }): Promise<unknown>;
  deleteColonyWebhook(params: {
    colonyId: string;
    webhookId: string;
    actorName?: string;
  }): Promise<unknown>;
  listAnnouncementChannels(): Promise<unknown[]>;
  listFollowedChannels(colonyId: string, channelIdFilter?: string): Promise<unknown[]>;
  followAnnouncementChannel(params: {
    sourceChannelId: string;
    targetColonyId: string;
    targetChannelId: string;
    body?: unknown;
    userId?: string;
    actorName?: string;
  }): Promise<unknown>;
  updateFollowedChannel(params: {
    colonyId: string;
    followId: string;
    updates: { targetChannelId?: string; targetChannelName?: string; enabled?: boolean };
  }): Promise<unknown>;
  unfollowChannel(params: { colonyId: string; followId: string }): Promise<unknown>;
  deliverFollowedChannelCrossposts(params: {
    sourceChannelId: string;
    sourceMessage: unknown;
  }): Promise<number>;
  testFollowedChannel(params: {
    colonyId: string;
    followId: string;
    actorName?: string;
  }): Promise<unknown>;
  getHubIntegrationsRecord(hubId: string): Promise<Record<string, unknown>>;
  normalizeCreatorChannel(
    provider: 'twitch' | 'youtube',
    rawInput: string
  ): { ok: true; accountName: string; channelUrl: string } | { ok: false; error: string };
  saveCreatorIntegration(params: {
    hubId: string;
    provider: 'twitch' | 'youtube';
    body: unknown;
    actorName?: string;
  }): Promise<unknown>;
  disconnectCreatorIntegration(params: {
    hubId: string;
    provider: 'twitch' | 'youtube';
    actorName?: string;
  }): Promise<unknown>;
  verifyCreatorChannelPublic(
    provider: 'twitch' | 'youtube',
    normalized: { accountName: string; channelUrl: string },
    options?: { fetchEmotes?: boolean; skipLookup?: boolean }
  ): Promise<{
    verifiedOnline: boolean;
    displayTitle?: string;
    avatarUrl?: string | null;
    emotes: Array<{ name: string; url: string }>;
  }>;
  announceCreatorLiveTest(params: {
    hubId: string;
    provider: 'twitch' | 'youtube';
    body?: unknown;
    actorName?: string;
  }): Promise<unknown>;
  syncCreatorIntegration(params: {
    hubId: string;
    provider: 'twitch' | 'youtube';
    body?: unknown;
    actorName?: string;
  }): Promise<unknown>;
}

export interface CommunityKvParityRepository {
  hydrateCommunityMemoryFromKv(stores: {
    memoryHubs: unknown[];
    memoryChannels: unknown[];
    memoryMessages: Record<string, unknown[]>;
    memoryRoles: Record<string, unknown[]>;
    memoryInvites: Record<string, unknown[]>;
    memoryBans: Record<string, unknown[]>;
    memoryHubMembers: Record<string, Record<string, string>>;
    memorySounds: Record<string, unknown[]>;
    memoryStickers: Record<string, unknown[]>;
    memoryChannelReads: Record<string, Record<string, string>>;
  }): Promise<void>;
  persistCoreStoreKv(name: string, data: unknown): Promise<void>;
  listThreadsKv(channelId: string, search?: string): Promise<unknown[]>;
  listThreadMessagesKv(threadId: string): Promise<unknown[]>;
  getTemplateKv(codeOrHubId: string, byHub?: boolean): Promise<unknown>;
  upsertTemplateKv(tpl: unknown): Promise<unknown>;
  deleteTemplateKv(hubId: string): Promise<void>;
  listApplicationsKv(hubId: string): Promise<unknown[]>;
  upsertApplicationKv(hubId: string, appItem: unknown): Promise<unknown[]>;
  getBlockedUsersKv(userId: string): Promise<string[]>;
  setBlockedUserKv(userId: string, targetUserId: string, blocked: boolean): Promise<void>;
  listServerInvitesKv(userId: string): Promise<unknown[]>;
  addServerInviteKv(invite: unknown): Promise<void>;
  updateServerInviteStatusKv(id: string, status: string): Promise<unknown>;
  listCollectionKv(key: string): Promise<unknown[]>;
  upsertCollectionKv(key: string, item: unknown): Promise<unknown>;
  deleteCollectionKv(key: string, id: string): Promise<void>;
  buildOfflineUserRecord(userId: string): Promise<unknown>;
  listOfflineUsers(query?: string, limit?: number): Promise<unknown[]>;
  buildOfflineColonyMembers(params: {
    hubId: string;
    memoryHubs: unknown[];
    memoryHubMembers: Record<string, Record<string, string>>;
  }): Promise<unknown[]>;
  buildRealOfflineStatsAndInsights(params: {
    hubId: string;
    days?: number;
    memoryChannels: unknown[];
    memoryMessages: Record<string, unknown[]>;
    memoryHubMembers: Record<string, Record<string, string>>;
    memoryHubs: unknown[];
  }): unknown;
}
