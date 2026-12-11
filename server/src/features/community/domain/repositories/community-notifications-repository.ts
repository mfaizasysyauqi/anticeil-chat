export type CommunityNotificationContext = {
  ds: unknown;
  dbReady: boolean;
  app?: unknown;
};

export interface CommunityNotificationsRepository {
  dispatchUserNotifications(params: {
    ds: unknown;
    dbReady: boolean;
    app?: unknown;
    recipientIds: string[];
    actorId?: string | null;
    actorName: string;
    actorUsername?: string;
    actorAvatar?: string | null;
    type: string;
    title: string;
    summary: string;
    channelId?: string | null;
    channelName?: string | null;
    colonyId?: string | null;
    hubName?: string | null;
    messageId?: string | null;
    isMention?: boolean;
    isEveryone?: boolean;
    isRoleMention?: boolean;
    messageOwnerId?: string | null;
    respectPreferences?: boolean;
    equivalentIdsResolver?: (uid: string) => Promise<string[]>;
  }): Promise<unknown[]>;
  emitFriendActivityNotifications(params: {
    ds: unknown;
    dbReady: boolean;
    app?: unknown;
    actorId: string;
    actorName: string;
    actorAvatar?: string | null;
    activityType: 'friend_online' | 'friend_profile_update' | 'friend_anniversary' | 'stream_started';
    title: string;
    summary: string;
    colonyId?: string | null;
    hubName?: string | null;
    channelId?: string | null;
    channelName?: string | null;
    recipientIds: string[];
    bypassCooldown?: boolean;
  }): Promise<unknown[]>;
  listUserNotifications(
    ctx: CommunityNotificationContext,
    userId: string,
    equivalentIds?: string[]
  ): Promise<unknown[]>;
  markUserNotificationRead(
    ctx: CommunityNotificationContext,
    userId: string,
    notifId: string,
    equivalentIds?: string[]
  ): Promise<{ success: true; id: string }>;
  markAllUserNotificationsRead(
    ctx: CommunityNotificationContext,
    userId: string,
    equivalentIds?: string[]
  ): Promise<{ success: true }>;
  mapNotificationRow(r: unknown, resolvedTargetIds?: string[]): unknown;
}
