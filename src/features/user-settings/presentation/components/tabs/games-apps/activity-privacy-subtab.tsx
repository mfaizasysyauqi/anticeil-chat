export type { ActivityColonyItem } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-privacy-types';
import type { ActivityServerItem } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-privacy-types';
export type { ActivityServerItem } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-privacy-types';
import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { loadStoredColonies } from '@/features/colonies/domain/entities/colony';
import { ActivityColonyListSection } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-colony-list-section';
import {
  userSettingsApi,
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  type ActivityPrivacySettings,
} from '@/features/user-settings/data/datasources/user-settings-api';
import { gamesAppsApi, type RegisteredGame } from '@/features/user-settings/data/datasources/games-apps-api';
import { ActivityShareSection } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-share-section';
import { ActivityJoiningSection } from '@/features/user-settings/presentation/components/tabs/games-apps/activity-joining-section';





export interface ActivityPrivacySubtabProps {
  activeSection?: string;
  onNavigateSection?: (section: string) => void;
  colonies?: any[];
}

function loadInitialActivityPrivacy(): ActivityPrivacySettings {
  const cached = userSettingsApi.getCachedSettings();
  return {
    ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
    ...(cached?.activityPrivacy || {}),
  };
}

export function ActivityPrivacySubtab({
  onNavigateSection,
  colonies = [],
}: ActivityPrivacySubtabProps) {
  const { t } = useTranslation();
  const [initial] = useState<ActivityPrivacySettings>(loadInitialActivityPrivacy);

  const [shareMyActivity, setShareMyActivity] = useState(initial.shareMyActivity);
  const [shareWhenOnline, setShareWhenOnline] = useState(initial.shareWhenOnline);
  const [shareWhenStreaming, setShareWhenStreaming] = useState(initial.shareWhenStreaming);
  const [shareServerScope, setShareServerScope] = useState<
    'all' | 'small' | 'none'
  >(initial.shareServerScope || 'all');

  const [activityServerSearch, setActivityServerSearch] = useState('');
  const [activityServerSortOrder, setActivityServerSortOrder] = useState<
    'order' | 'name' | 'members'
  >('order');
  const [showMoreActivityServers, setShowMoreActivityServers] = useState(false);

  const [allowFriendsJoinGame, setAllowFriendsJoinGame] = useState(initial.allowFriendsJoinGame);
  const [
    allowVoiceParticipantsJoinGame,
    setAllowVoiceParticipantsJoinGame,
  ] = useState(initial.allowVoiceParticipantsJoinGame);
  const [registeredGames, setRegisteredGames] = useState<RegisteredGame[]>([]);

  useEffect(() => {
    gamesAppsApi.getRegisteredGames().then(setRegisteredGames).catch(() => {});
  }, []);

  // Real colonies mapped from props or local storage (never direct-messages / anticeil / @me)
  const initialActivityServers: ActivityServerItem[] = useMemo(() => {
    const list = colonies && colonies.length > 0 ? colonies : loadStoredColonies();
    const valid = list.filter((c: any) => {
      if (!c || !c.id) return false;
      const cid = String(c.id).toLowerCase();
      return (
        cid !== 'direct-messages' &&
        cid !== 'anticeil' &&
        cid !== '@me' &&
        !cid.startsWith('dm-') &&
        !cid.startsWith('dm_') &&
        !c.isDirectMessage
      );
    });
    return valid.map((c: any, index: number) => {
      const memberCount = Number(c.membersCount) > 0 ? Number(c.membersCount) : 1;
      return {
        id: String(c.id),
        name: c.name,
        members: memberCount,
        avatarFallback: c.initials || (c.name || 'C').slice(0, 2).toUpperCase(),
        iconUrl: c.iconUrl,
        color: c.color,
        isPrimary: index < 5,
      };
    });
  }, [colonies]);

  const [serverActivityEnabledMap, setServerActivityEnabledMap] = useState<
    Record<string, boolean>
  >(() => initial.colonyPrivacyMap || {});

  useEffect(() => {
    let mounted = true;
    const applyFromSettings = (s: any) => {
      if (!mounted || !s?.activityPrivacy) return;
      const ap = { ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS, ...s.activityPrivacy };
      setShareMyActivity(ap.shareMyActivity);
      setShareWhenOnline(ap.shareWhenOnline);
      setShareWhenStreaming(ap.shareWhenStreaming);
      setShareServerScope(ap.shareServerScope || 'all');
      setAllowFriendsJoinGame(ap.allowFriendsJoinGame);
      setAllowVoiceParticipantsJoinGame(ap.allowVoiceParticipantsJoinGame);
      setServerActivityEnabledMap(ap.colonyPrivacyMap || {});
    };

    userSettingsApi.getSettings().then(applyFromSettings).catch(() => {});

    const onUpdated = (e: any) => {
      applyFromSettings(e?.detail || userSettingsApi.getCachedSettings());
    };
    window.addEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    };
  }, []);

  const persistActivityPrivacy = (partial: Partial<ActivityPrivacySettings>) => {
    void userSettingsApi.updateSettings({
      activityPrivacy: partial as ActivityPrivacySettings,
    });
  };

  const handleToggleServerActivity = (
    colony: ActivityServerItem,
    checked: boolean,
  ) => {
    const nextMap = { ...serverActivityEnabledMap, [colony.id]: checked };
    setServerActivityEnabledMap(nextMap);
    persistActivityPrivacy({ colonyPrivacyMap: nextMap });
    toast.success(
      checked
        ? t('Aktivitas dibagikan ke {{name}}', { name: colony.name })
        : t('Aktivitas tidak dibagikan ke {{name}}', { name: colony.name }),
    );
  };

  const handleScopeChange = (scope: 'all' | 'small' | 'none') => {
    setShareServerScope(scope);
    persistActivityPrivacy({ shareServerScope: scope });
  };

  const isAnyServerActivityOn = useMemo(() => {
    if (initialActivityServers.length === 0) return false;
    return initialActivityServers.some((server) => {
      const explicit = serverActivityEnabledMap[server.id];
      if (explicit !== undefined) return explicit;
      if (shareServerScope === 'none') return false;
      if (shareServerScope === 'small') return server.members <= 200;
      return true;
    });
  }, [initialActivityServers, serverActivityEnabledMap, shareServerScope]);

  const handleToggleAllServers = () => {
    const nextState = !isAnyServerActivityOn;
    const updated: Record<string, boolean> = { ...serverActivityEnabledMap };
    initialActivityServers.forEach((server) => {
      updated[server.id] = nextState;
    });
    setServerActivityEnabledMap(updated);
    persistActivityPrivacy({ colonyPrivacyMap: updated });
    toast.success(
      nextState
        ? t('Semua colony diaktifkan pembagian aktivitas')
        : t('Semua colony dinonaktifkan pembagian aktivitas'),
    );
  };

  const filteredActivityServers = useMemo(() => {
    let list = [...initialActivityServers];
    if (activityServerSearch.trim()) {
      const q = activityServerSearch.toLowerCase().trim();
      list = list.filter((s) => s.name.toLowerCase().includes(q));
    }
    if (activityServerSortOrder === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (activityServerSortOrder === 'members') {
      list.sort((a, b) => b.members - a.members);
    }
    return list;
  }, [activityServerSearch, activityServerSortOrder, initialActivityServers]);

  const primaryActivityServers = useMemo(() => {
    return filteredActivityServers.slice(0, 5);
  }, [filteredActivityServers]);

  const secondaryActivityServers = useMemo(() => {
    return filteredActivityServers.slice(5);
  }, [filteredActivityServers]);

  return (
    <div className="space-y-8 divide-y divide-border/50">
      <ActivityShareSection
        shareMyActivity={shareMyActivity}
        setShareMyActivity={setShareMyActivity}
        shareWhenOnline={shareWhenOnline}
        setShareWhenOnline={setShareWhenOnline}
        shareWhenStreaming={shareWhenStreaming}
        setShareWhenStreaming={setShareWhenStreaming}
        persistActivityPrivacy={persistActivityPrivacy}
        registeredGames={registeredGames}
        onNavigateSection={onNavigateSection}
      />

      <ActivityColonyListSection
        shareServerScope={shareServerScope}
        setShareServerScope={handleScopeChange}
        activityServerSearch={activityServerSearch}
        setActivityServerSearch={setActivityServerSearch}
        activityServerSortOrder={activityServerSortOrder}
        setActivityServerSortOrder={setActivityServerSortOrder}
        handleToggleAllServers={handleToggleAllServers}
        isAnyServerActivityOn={isAnyServerActivityOn}
        primaryActivityServers={primaryActivityServers}
        secondaryActivityServers={secondaryActivityServers}
        serverActivityEnabledMap={serverActivityEnabledMap}
        onToggleServerActivity={handleToggleServerActivity}
        showMoreActivityServers={showMoreActivityServers}
        setShowMoreActivityServers={setShowMoreActivityServers}
        onNavigateSection={onNavigateSection}
        t={t}
      />

      <ActivityJoiningSection
        allowFriendsJoinGame={allowFriendsJoinGame}
        setAllowFriendsJoinGame={setAllowFriendsJoinGame}
        allowVoiceParticipantsJoinGame={allowVoiceParticipantsJoinGame}
        setAllowVoiceParticipantsJoinGame={setAllowVoiceParticipantsJoinGame}
        persistActivityPrivacy={persistActivityPrivacy}
      />
    </div>
  );
}
