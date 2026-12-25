import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';

interface UseChatViewModesOptions {
  isHome: boolean;
  activeChannel: any;
  unreadNotifCount: number;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
  isAntAppOpen?: boolean;
}

const CHAT_SIDEBAR_COLLAPSED_KEY = 'anticeil_desktop_sidebar_collapsed';
const ANTAPP_SIDEBAR_COLLAPSED_KEY = 'anticeil_antapp_sidebar_collapsed';

function readSidebarCollapsed(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved === 'true';
  } catch {
    return fallback;
  }
}

function persistSidebarCollapsed(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {}
}

export function useChatViewModes({
  isHome,
  activeChannel,
  unreadNotifCount,
  setActiveColonyId,
  setActiveChannelId,
  t,
  isAntAppOpen,
}: UseChatViewModesOptions) {
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number | string>>(() => ({}));

  const [homeView, setHomeView] = useState<
    'ai' | 'friends' | 'colonies' | 'servers' | 'message-requests' | 'notifications' | 'calendar' | 'assignments' | 'calls' | 'apps' | 'shop' | 'quests'
  >(() => {
    try {
      if (typeof window !== 'undefined') {
        const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '');
        const rawPath = window.location.pathname;
        const p = (
          basePath && (rawPath === basePath || rawPath.startsWith(`${basePath}/`))
            ? rawPath.slice(basePath.length) || '/'
            : rawPath
        ).toLowerCase();
        if (p === '/atlas' || p.startsWith('/atlas/') || p === '/ai' || p.startsWith('/ai/') || p === '/ai-center' || p === '/command-center') return 'ai';
        if (p === '/quests' || p === '/quest') return 'quests';
        if (p === '/shop') return 'shop';
        if (p === '/' || p === '/antapps' || p === '/applications' || p === '/applications&activities' || p === '/apps' || p === '/app-directory') return 'apps';
        if (p === '/friends') return 'friends';
        if (p === '/calendar') return 'calendar';
        if (p === '/calls') return 'calls';
        if (p === '/colonies') return 'colonies';
        if (p === '/notifications') return 'notifications';
        if (p === '/message-requests') return 'message-requests';
        if (p === '/assignments') return 'assignments';
      }
    } catch {}
    return 'apps';
  });

  const [railMode, setRailMode] = useState<'servers' | 'friends'>(() => {
    try {
      const saved = localStorage.getItem('anticeil_rail_mode');
      return saved === 'friends' ? 'friends' : 'servers';
    } catch {
      return 'servers';
    }
  });

  const [collapsedCategories, setCollapsedCategories] = useState<{
    text: boolean;
    voice: boolean;
    forum: boolean;
  }>({ text: false, voice: false, forum: false });

  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isMobileChannelsOpen, setIsMobileChannelsOpen] = useState(false);
  const [isMobileMembersOpen, setIsMobileMembersOpen] = useState(false);

  // Desktop sidebar collapse state: chat and AntApp contexts remember their own choice
  const [isChatSidebarCollapsed, setIsChatSidebarCollapsed] = useState(() =>
    readSidebarCollapsed(CHAT_SIDEBAR_COLLAPSED_KEY, false)
  );

  const [isAntAppSidebarCollapsed, setIsAntAppSidebarCollapsed] = useState(() =>
    readSidebarCollapsed(ANTAPP_SIDEBAR_COLLAPSED_KEY, true)
  );

  const inAntApp = Boolean(isAntAppOpen);
  const isDesktopSidebarCollapsed = inAntApp
    ? isAntAppSidebarCollapsed
    : isChatSidebarCollapsed;

  const setIsDesktopSidebarCollapsed = useCallback(
    (next: boolean) => {
      if (inAntApp) {
        setIsAntAppSidebarCollapsed(next);
        persistSidebarCollapsed(ANTAPP_SIDEBAR_COLLAPSED_KEY, next);
      } else {
        setIsChatSidebarCollapsed(next);
        persistSidebarCollapsed(CHAT_SIDEBAR_COLLAPSED_KEY, next);
      }
    },
    [inAntApp]
  );

  const toggleDesktopSidebarCollapsed = useCallback(() => {
    setIsDesktopSidebarCollapsed(!isDesktopSidebarCollapsed);
  }, [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed]);

  // Keyboard shortcut Ctrl+B / Cmd+B to toggle sidebar collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        toggleDesktopSidebarCollapsed();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleDesktopSidebarCollapsed]);

  useEffect(() => {
    const handleToggleMobileChannels = () => {
      setIsMobileChannelsOpen((prev) => !prev);
    };
    window.addEventListener('anticeil_toggle_mobile_channels', handleToggleMobileChannels);
    return () => {
      window.removeEventListener('anticeil_toggle_mobile_channels', handleToggleMobileChannels);
    };
  }, []);

  const unreadNotifCountRef = useRef(unreadNotifCount);
  useEffect(() => {
    if (unreadNotifCountRef.current === unreadNotifCount) return;
    unreadNotifCountRef.current = unreadNotifCount;
    window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
  }, [unreadNotifCount]);

  const handleToggleRailMode = () => {
    setRailMode((prev) => {
      const next = prev === 'servers' ? 'friends' : 'servers';
      try {
        localStorage.setItem('anticeil_rail_mode', next);
      } catch {}
      if (next === 'friends') {
        setActiveColonyId('anticeil');
        setActiveChannelId('');
        setHomeView('friends');
      } else {
        setActiveColonyId('anticeil');
        setActiveChannelId('');
        setHomeView('colonies');
      }
      toast.info(next === 'friends' ? t('Beralih ke Mode Teman') : t('Beralih ke Mode Colony'));
      return next;
    });
  };

  const isAiCommandCenterView = isHome && !activeChannel && homeView === 'ai';
  const isFriendsView = isHome && !activeChannel && homeView === 'friends';
  const isMessageRequestsView = isHome && !activeChannel && homeView === 'message-requests';
  const isNotificationsView = isHome && !activeChannel && homeView === 'notifications';
  const isCalendarView = isHome && !activeChannel && homeView === 'calendar';
  const isAssignmentsView = isHome && !activeChannel && homeView === 'assignments';
  const isCallsView = isHome && !activeChannel && homeView === 'calls';
  const isAppsView = isHome && !activeChannel && (homeView === 'apps' || !homeView);
  const isShopView = isHome && !activeChannel && homeView === 'shop';
  const isQuestsView = isHome && !activeChannel && homeView === 'quests';
  const isColoniesView = isHome && !activeChannel && (homeView === 'colonies' || homeView === 'servers');

  return {
    unreadCounts,
    setUnreadCounts,
    homeView,
    setHomeView,
    railMode,
    setRailMode,
    handleToggleRailMode,
    collapsedCategories,
    setCollapsedCategories,
    isMuted,
    setIsMuted,
    isDeafened,
    setIsDeafened,
    isMobileChannelsOpen,
    setIsMobileChannelsOpen,
    isMobileMembersOpen,
    setIsMobileMembersOpen,
    isDesktopSidebarCollapsed,
    setIsDesktopSidebarCollapsed,
    toggleDesktopSidebarCollapsed,
    isAiCommandCenterView,
    isFriendsView,
    isMessageRequestsView,
    isNotificationsView,
    isCalendarView,
    isAssignmentsView,
    isCallsView,
    isAppsView,
    isShopView,
    isQuestsView,
    isColoniesView,
  };
}
