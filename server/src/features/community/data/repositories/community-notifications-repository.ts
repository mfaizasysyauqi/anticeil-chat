import type { CommunityNotificationsRepository } from '../../domain/repositories/community-notifications-repository';
import { mapNotificationRow } from './notifications.records';
import * as notifications from './notifications.service';

export const communityNotificationsRepository: CommunityNotificationsRepository = {
  dispatchUserNotifications: (params) => notifications.dispatchUserNotifications(params),
  emitFriendActivityNotifications: (params) =>
    notifications.emitFriendActivityNotifications(params),
  listUserNotifications: (ctx, userId, equivalentIds) =>
    notifications.listUserNotifications(ctx.ds, ctx.dbReady, userId, equivalentIds),
  markUserNotificationRead: (ctx, userId, notifId, equivalentIds) =>
    notifications.markUserNotificationRead(
      ctx.ds,
      ctx.dbReady,
      ctx.app,
      userId,
      notifId,
      equivalentIds
    ),
  markAllUserNotificationsRead: (ctx, userId, equivalentIds) =>
    notifications.markAllUserNotificationsRead(
      ctx.ds,
      ctx.dbReady,
      ctx.app,
      userId,
      equivalentIds
    ),
  mapNotificationRow: (r, resolvedTargetIds) => mapNotificationRow(r, resolvedTargetIds),
};
