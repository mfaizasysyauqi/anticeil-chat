import React, { useState, useMemo, useEffect } from 'react';
import {
  Gamepad2,
  Users,
  Shield,
  Search,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { loadStoredColonies } from '@/lib/colony';
import { ActivityColonyListSection } from './activity-colony-list-section';
import {
  userSettingsApi,
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  type ActivityPrivacySettings,
} from '../../../api/user-settings-api';
import { gamesAppsApi, type RegisteredGame } from '../../../api/games-apps-api';

export interface ActivityColonyItem {
  id: string;
  name: string;
  members: number;
  avatarFallback: string;
  iconUrl?: string;
  color?: string;
  isPrimary?: boolean;
}

export type ActivityServerItem = ActivityColonyItem;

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
      {/* SUB-SECTION 1: WHAT ACTIVITY I SHARE */}
      <div id="activity-what-i-share" className="scroll-mt-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('What Activity I Share')}
          </h2>
        </div>

        {/* 3 Switches */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Share my activity')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t(
                  'Share activity information from games and connected apps I use, including when and how I engage.',
                )}
              </div>
            </div>
            <Switch
              checked={shareMyActivity}
              onCheckedChange={(checked) => {
                setShareMyActivity(checked);
                persistActivityPrivacy({ shareMyActivity: checked });
                toast.success(
                  checked
                    ? t('Aktivitas akan dibagikan')
                    : t('Aktivitas tidak akan dibagikan'),
                );
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Share when I come online')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t(
                  'Allow friends to receive a push notification when you come online.',
                )}
              </div>
            </div>
            <Switch
              checked={shareWhenOnline}
              onCheckedChange={(checked) => {
                setShareWhenOnline(checked);
                persistActivityPrivacy({ shareWhenOnline: checked });
                toast.success(
                  checked
                    ? t('Notifikasi online aktif')
                    : t('Notifikasi online nonaktif'),
                );
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-2">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Share when I start streaming')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t(
                  'Allow members that you interact with the most to get a notification when you start streaming in small colonies.',
                )}
              </div>
            </div>
            <Switch
              checked={shareWhenStreaming}
              onCheckedChange={(checked) => {
                setShareWhenStreaming(checked);
                persistActivityPrivacy({ shareWhenStreaming: checked });
                toast.success(
                  checked
                    ? t('Notifikasi streaming aktif')
                    : t('Notifikasi streaming nonaktif'),
                );
              }}
            />
          </div>
        </div>

        {/* Related Settings Card leading to Registered Games */}
        <div className="pt-2 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {t('Related Settings')}
          </div>
          <div
            onClick={() => onNavigateSection?.('registered_games')}
            className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card hover:bg-muted transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-muted/70 flex items-center justify-center text-muted-foreground group-hover:text-foreground">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Registered App')}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {registeredGames.length > 0
                    ? t(
                        'Saat ini terdapat {{count}} game/aplikasi terdaftar (termasuk {{name}}). Kelola izin per aplikasi di sini.',
                        { count: registeredGames.length, name: registeredGames[0].name },
                      )
                    : t('Kelola daftar game dan aplikasi yang dapat membagikan aktivitas secara individual.')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {registeredGames[0] && (
                <div
                  className="w-7 h-7 rounded-lg bg-muted border border-border flex items-center justify-center text-sm shadow-sm"
                  title={registeredGames[0].name}
                >
                  {registeredGames[0].icon || '🎮'}
                </div>
              )}
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
            </div>
          </div>
        </div>
      </div>

      {/* SUB-SECTION 2: WHERE I SHARE ACTIVITY */}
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

      {/* SUB-SECTION 3: ACTIVITY JOINING */}
      <div id="activity-joining" className="scroll-mt-6 space-y-4 pt-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Activity Joining')}
          </h2>
          <div className="text-[11px] text-muted-foreground mt-1">
            {t(
              "Some games allow users to join the game you're playing when viewing your activity.",
            )}
          </div>
        </div>

        {/* 2 Switches */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Allow friends to join my game')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Allows friends to join without sending a request.')}
              </div>
            </div>
            <Switch
              checked={allowFriendsJoinGame}
              onCheckedChange={(checked) => {
                setAllowFriendsJoinGame(checked);
                persistActivityPrivacy({ allowFriendsJoinGame: checked });
                toast.success(
                  checked
                    ? t('Teman dapat bergabung ke game tanpa request')
                    : t('Teman harus mengirim request untuk bergabung'),
                );
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-2">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Allow voice channel participants to join my game')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t(
                  'Allow anyone in a shared voice channel to join my game without sending a request. This feature only works in non-Community enabled colonies.',
                )}
              </div>
            </div>
            <Switch
              checked={allowVoiceParticipantsJoinGame}
              onCheckedChange={(checked) => {
                setAllowVoiceParticipantsJoinGame(checked);
                persistActivityPrivacy({ allowVoiceParticipantsJoinGame: checked });
                toast.success(
                  checked
                    ? t('Peserta voice channel dapat bergabung ke game')
                    : t(
                        'Peserta voice channel tidak dapat bergabung otomatis',
                      ),
                );
              }}
            />
          </div>
        </div>

        {/* Footer Note */}
        <div className="text-[11px] text-muted-foreground leading-relaxed pt-2">
          {t(
            'Looking for per-colony controls? Navigate to the colony, select the dropdown menu next to the colony name, then select Privacy Settings. From there, you can toggle on or off Activity Joining for just that colony.',
          )}
        </div>
      </div>
    </div>
  );
}
