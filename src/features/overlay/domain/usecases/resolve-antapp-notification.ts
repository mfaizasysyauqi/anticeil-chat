export interface AntAppNotificationInput {
  appId?: string | null;
  appTitle?: string | null;
  currentAntAppId?: string | null;
}

export interface AntAppNotification {
  category: 'now-playing' | 'game-activity';
  appTitle: string;
  isSameAntApp: boolean;
}

export function resolveAntAppNotification({
  appId,
  appTitle,
  currentAntAppId,
}: AntAppNotificationInput): AntAppNotification {
  const resolvedTitle = appTitle || appId || 'AntApp';
  const isSameAntApp = Boolean(
    appId && currentAntAppId && appId === currentAntAppId,
  );
  return {
    category: isSameAntApp ? 'now-playing' : 'game-activity',
    appTitle: resolvedTitle,
    isSameAntApp,
  };
}
