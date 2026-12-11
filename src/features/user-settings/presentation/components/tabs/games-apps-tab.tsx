import type { SettingsSection } from '@/features/user-settings/domain/entities/index';
import {
  RegisteredGamesSubtab,
  ActivityPrivacySubtab,
  GameOverlaySubtab,
  ConnectedAppsSubtab,
} from '@/features/user-settings/presentation/components/tabs/games-apps/index';

export interface GamesAppsTabProps {
  activeSection: SettingsSection | string;
  currentUser?: any;
  currentUserName?: string;
  onNavigateSection?: (section: string) => void;
  colonies?: any[];
}

export function GamesAppsTab({
  activeSection,
  currentUser,
  currentUserName,
  onNavigateSection,
  colonies,
}: GamesAppsTabProps) {
  const normalized =
    activeSection === 'registered_games' || activeSection.startsWith('registered-')
      ? 'registered_games'
      : activeSection === 'activity_privacy' || activeSection.startsWith('activity-')
        ? 'activity_privacy'
        : activeSection === 'overlay' || activeSection.startsWith('overlay-')
          ? 'overlay'
          : activeSection === 'connected_apps' || activeSection.startsWith('connected-')
            ? 'connected_apps'
            : activeSection;

  switch (normalized) {
    case 'registered_games':
      return (
        <RegisteredGamesSubtab onNavigateSection={onNavigateSection} />
      );
    case 'activity_privacy':
      return (
        <ActivityPrivacySubtab
          activeSection={activeSection}
          onNavigateSection={onNavigateSection}
          colonies={colonies}
        />
      );
    case 'overlay':
      return (
        <GameOverlaySubtab
          currentUser={currentUser}
          currentUserName={currentUserName}
        />
      );
    case 'connected_apps':
      return <ConnectedAppsSubtab currentUserName={currentUserName} />;
    default:
      return null;
  }
}

export {
  RegisteredGamesSubtab,
  ActivityPrivacySubtab,
  GameOverlaySubtab,
  ConnectedAppsSubtab,
};
