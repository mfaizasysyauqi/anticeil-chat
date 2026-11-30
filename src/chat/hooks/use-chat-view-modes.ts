import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';

interface UseChatViewModesOptions {
  isHome: boolean;
  activeChannel: any;
  unreadNotifCount: number;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  t: (key: string) => string;
}

export function useChatViewModes({
  isHome,
  activeChannel,
  unreadNotifCount,
  setActiveColonyId,
  setActiveChannelId,
  t,
}: UseChatViewModesOptions) {
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number | string>>(() => ({
    anticeil: 3,
    hub_general: 47,
    hub_gaming: 167,
    hub_dev: 353,
    hub_anime: 651,
    hub_crypto: 87,
    hub_music: 743,
    hub_study: 512,
  }));

  const [homeView, setHomeView] = useState<
    'ai' | 'friends' | 'colonies' | 'servers' | 'message-requests' | 'notifications' | 'calendar' | 'assignments' | 'calls' | 'apps' | 'shop' | 'quests'
  >(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase();
        if (p === '/' || p === '/ai' || p === '/ai-center' || p === '/command-center') return 'ai';
        if (p === '/quests' || p === '/quest') return 'quests';
        if (p === '/shop') return 'shop';
        if (p === '/applications' || p === '/applications&activities' || p === '/apps' || p === '/app-directory') return 'apps';
        if (p === '/friends') return 'friends';
        if (p === '/calendar') return 'calendar';
        if (p === '/calls') return 'calls';
        if (p === '/colonies') return 'colonies';
        if (p === '/notifications') return 'notifications';
        if (p === '/message-requests') return 'message-requests';
        if (p === '/assignments') return 'assignments';
      }
    } catch {}
    return 'ai';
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

  // Desktop sidebar full collapse state
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('anticeil_desktop_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleDesktopSidebarCollapsed = useCallback(() => {
    setIsDesktopSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('anticeil_desktop_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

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

  useEffect(() => {
    setUnreadCounts((prev) => {
      if (prev.anticeil === unreadNotifCount) return prev;
      return { ...prev, anticeil: unreadNotifCount };
    });
  }, [unreadNotifCount]);

  useEffect(() => {
    if (!activeChannel?.id) return;
    setUnreadCounts((prev) => {
      if (!prev[activeChannel.id]) return prev;
      return { ...prev, [activeChannel.id]: 0 };
    });
  }, [activeChannel?.id]);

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

  const isAiCommandCenterView = isHome && !activeChannel && (homeView === 'ai' || !homeView);
  const isFriendsView = isHome && !activeChannel && homeView === 'friends';
  const isMessageRequestsView = isHome && !activeChannel && homeView === 'message-requests';
  const isNotificationsView = isHome && !activeChannel && homeView === 'notifications';
  const isCalendarView = isHome && !activeChannel && homeView === 'calendar';
  const isAssignmentsView = isHome && !activeChannel && homeView === 'assignments';
  const isCallsView = isHome && !activeChannel && homeView === 'calls';
  const isAppsView = isHome && !activeChannel && homeView === 'apps';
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
