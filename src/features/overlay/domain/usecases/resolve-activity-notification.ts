export interface ActivityNotificationInput {
  appId?: string | null;
  appTitle?: string | null;
  currentActivityAppId?: string | null;
}

export interface ActivityNotification {
  category: 'now-playing' | 'game-activity';
  appTitle: string;
  isSameActivity: boolean;
}

export function resolveActivityNotification({
  appId,
  appTitle,
  currentActivityAppId,
}: ActivityNotificationInput): ActivityNotification {
  const resolvedTitle = appTitle || appId || 'Activity';
  const isSameActivity = Boolean(
    appId && currentActivityAppId && appId === currentActivityAppId,
  );
  return {
    category: isSameActivity ? 'now-playing' : 'game-activity',
    appTitle: resolvedTitle,
    isSameActivity,
  };
}
