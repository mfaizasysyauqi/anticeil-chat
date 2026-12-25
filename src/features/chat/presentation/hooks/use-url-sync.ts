import { useEffect } from 'react';
import { isAtlasAddonsPath } from '@/shared/utils/atlas/atlas-addons-route';

const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');

function toAppPath(pathname: string): string {
  if (!APP_BASE_PATH) return pathname || '/';
  if (pathname === APP_BASE_PATH) return '/';
  return pathname.startsWith(`${APP_BASE_PATH}/`) ? pathname.slice(APP_BASE_PATH.length) || '/' : pathname;
}

function toBrowserPath(pathname: string): string {
  if (!APP_BASE_PATH) return pathname;
  return `${APP_BASE_PATH}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

interface UseUrlSyncOptions {
  activeColonyId: string;
  activeChannelId: string;
  activeDmUsername?: string | null;
  selectedAntAppId: string | null;
  channelsCount: number;
  isAntAppOpen: boolean;
  homeView?: string;
  setHomeView?: (view: any) => void;
  setActiveColonyId?: (id: string) => void;
  setActiveChannelId?: (id: string) => void;
}

export function useUrlSync({
  activeColonyId,
  activeChannelId,
  activeDmUsername,
  selectedAntAppId,
  channelsCount,
  isAntAppOpen,
  homeView,
  setHomeView,
  setActiveColonyId,
  setActiveChannelId,
}: UseUrlSyncOptions) {
  // 1. Broadcast activeColonyId to Unified Mini Rail & record recent colonies
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('anticeil_active_colony_changed', { detail: activeColonyId }));
    window.dispatchEvent(new CustomEvent('anticeil_active_hub_changed', { detail: activeColonyId }));
    if (activeColonyId && activeColonyId !== 'anticeil') {
      try {
        const uid =
          JSON.parse(localStorage.getItem('anticeil_current_user') || '{}')?.id ||
          JSON.parse(localStorage.getItem('user') || '{}')?.id ||
          JSON.parse(localStorage.getItem('currentUser') || '{}')?.id ||
          'guest';
        const key = `anticeil_recent_colonies_${uid}`;
        const raw = localStorage.getItem(key);
        const prev = raw ? JSON.parse(raw) : [];
        const next = [activeColonyId, ...(Array.isArray(prev) ? prev : []).filter((id: string) => id !== activeColonyId)].slice(0, 10);
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('anticeil_recent_colonies_updated', { detail: next }));
      } catch {}
    }
  }, [activeColonyId]);

  // 2. Initial Route Parsing on Mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const rawPathname = toAppPath(window.location.pathname);
      const pathname = rawPathname.toLowerCase();

      if (isAtlasPathname(pathname)) {
        setHomeView?.('ai');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (
        pathname === '/' ||
        pathname === '' ||
        pathname === '/antapps' ||
        pathname === '/applications&activities' ||
        pathname === '/apps' ||
        pathname === '/app-directory'
      ) {
        setHomeView?.('apps');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/message-requests') {
        setHomeView?.('message-requests');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/notifications') {
        setHomeView?.('notifications');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/calendar') {
        setHomeView?.('calendar');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/assignments') {
        setHomeView?.('assignments');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/calls') {
        setHomeView?.('calls');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/colonies') {
        setHomeView?.('colonies');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/quests' || pathname === '/quest') {
        setHomeView?.('quests');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/shop' || pathname === '/store') {
        setHomeView?.('shop');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/friends' || pathname === '/messages') {
        setHomeView?.('friends');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname.startsWith('/channels/@me')) {
        const parts = rawPathname.split('/').filter(Boolean);
        setActiveColonyId?.('anticeil');
        if (parts[2]) {
          setActiveChannelId?.(decodeURIComponent(parts[2]));
        } else {
          setHomeView?.('friends');
          setActiveChannelId?.('');
        }
      } else if (pathname.startsWith('/channels/')) {
        const parts = rawPathname.split('/').filter(Boolean);
        if (parts[1]) {
          setActiveColonyId?.(decodeURIComponent(parts[1]));
        }
        if (parts[2]) {
          setActiveChannelId?.(decodeURIComponent(parts[2]));
        }
      }

      const params = new URLSearchParams(window.location.search);
      const hubParam = params.get('hub') || params.get('colony');
      const channelParam = params.get('channel');
      if (hubParam) {
        setActiveColonyId?.(hubParam);
      }
      if (channelParam) {
        setActiveChannelId?.(channelParam);
      }
    } catch {}
  }, []);

  // 2b. Listen for PopState (Back / Forward browser navigation)
  useEffect(() => {
    const handlePopState = () => {
      try {
        const rawPathname = toAppPath(window.location.pathname);
      const pathname = rawPathname.toLowerCase();
        if (isAtlasPathname(pathname)) {
          setHomeView?.('ai');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (
          pathname === '/' ||
          pathname === '' ||
          pathname === '/antapps' ||
          pathname === '/applications&activities' ||
          pathname === '/apps' ||
          pathname === '/app-directory'
        ) {
          setHomeView?.('apps');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/message-requests') {
          setHomeView?.('message-requests');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/notifications') {
          setHomeView?.('notifications');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/calendar') {
          setHomeView?.('calendar');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/assignments') {
          setHomeView?.('assignments');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/calls') {
          setHomeView?.('calls');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/colonies') {
          setHomeView?.('colonies');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/quests' || pathname === '/quest') {
        setHomeView?.('quests');
        setActiveColonyId?.('anticeil');
        setActiveChannelId?.('');
      } else if (pathname === '/shop' || pathname === '/store') {
          setHomeView?.('shop');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname === '/friends' || pathname === '/messages') {
          setHomeView?.('friends');
          setActiveColonyId?.('anticeil');
          setActiveChannelId?.('');
        } else if (pathname.startsWith('/channels/@me')) {
          const parts = rawPathname.split('/').filter(Boolean);
          setActiveColonyId?.('anticeil');
          if (parts[2]) {
            setActiveChannelId?.(decodeURIComponent(parts[2]));
          } else {
            setHomeView?.('friends');
            setActiveChannelId?.('');
          }
        } else if (pathname.startsWith('/channels/')) {
          const parts = rawPathname.split('/').filter(Boolean);
          if (parts[1]) {
            setActiveColonyId?.(decodeURIComponent(parts[1]));
          }
          if (parts[2]) {
            setActiveChannelId?.(decodeURIComponent(parts[2]));
          }
        }

        const params = new URLSearchParams(window.location.search);
        const hubParam = params.get('hub') || params.get('colony');
        const channelParam = params.get('channel');
        if (hubParam) {
          setActiveColonyId?.(hubParam);
        }
        if (channelParam) {
          setActiveChannelId?.(channelParam);
        }
      } catch {}
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setHomeView, setActiveColonyId, setActiveChannelId]);

  // 3. Synchronize browser URL address bar with active view, colony, channel, and activity
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      let targetPath = '/antapps';

      if (activeColonyId && activeColonyId !== 'anticeil') {
        targetPath = `/channels/${activeColonyId}${activeChannelId ? '/' + activeChannelId : ''}`;
      } else if (activeChannelId) {
        if (!activeChannelId.startsWith('gdm-') && activeDmUsername) {
          targetPath = `/channels/@me/${encodeURIComponent(activeDmUsername.replace(/^@/, ''))}`;
        } else {
          targetPath = `/channels/@me/${activeChannelId}`;
        }
      } else if (homeView) {
        switch (homeView) {
          case 'ai':
            targetPath = isAtlasAddonsPath(toAppPath(window.location.pathname))
              ? toAppPath(window.location.pathname)
              : '/atlas';
            break;
          case 'apps':
            targetPath = '/antapps';
            break;
          case 'message-requests':
            targetPath = '/message-requests';
            break;
          case 'notifications':
            targetPath = '/notifications';
            break;
          case 'calendar':
            targetPath = '/calendar';
            break;
          case 'assignments':
            targetPath = '/assignments';
            break;
          case 'calls':
            targetPath = '/calls';
            break;
          case 'colonies':
            targetPath = '/colonies';
            break;
          case 'friends': {
            const currentPath = toAppPath(window.location.pathname).toLowerCase();
            targetPath =
              currentPath === '/messages' || currentPath === '/channels/@me'
                ? toAppPath(window.location.pathname)
                : '/friends';
            break;
          }
          case 'shop':
            targetPath = '/shop';
            break;
          case 'quests':
            targetPath = '/quests';
            break;
          default:
            targetPath = '/antapps';
            break;
        }
      }

      const currentPath = toAppPath(window.location.pathname);
      const url = new URL(window.location.href);

      if (
        currentPath.toLowerCase().startsWith('/invite') ||
        currentPath.toLowerCase().startsWith('/family-pair') ||
        url.searchParams.has('invite') ||
        url.searchParams.has('family_code')
      ) {
        return;
      }

      const pathParts = currentPath.split('/').filter(Boolean);
      const urlHasChannel =
        url.searchParams.has('channel') ||
        (pathParts[0] === 'channels' && Boolean(pathParts[2]));

      if (!activeChannelId && urlHasChannel && channelsCount === 0) {
        return;
      }

      if (selectedAntAppId) {
        url.searchParams.set('activity', selectedAntAppId);
      } else {
        url.searchParams.delete('activity');
      }

      // Remove obsolete query params only when activeChannelId and activeColonyId are populated and path matches
      if (activeColonyId && activeColonyId !== 'anticeil' && activeChannelId) {
        url.searchParams.delete('colony');
        url.searchParams.delete('hub');
        url.searchParams.delete('channel');
      }

      const newSearch = url.search ? url.search : '';
      const currentSearch = window.location.search;
      if (currentPath !== targetPath || currentSearch !== newSearch) {
        window.history.replaceState(null, '', toBrowserPath(targetPath) + newSearch);
      }
    } catch {}
  }, [activeColonyId, activeChannelId, activeDmUsername, homeView, selectedAntAppId, channelsCount, isAntAppOpen]);
}

function isAtlasPathname(pathname: string): boolean {
  return (
    pathname === '/atlas' ||
    pathname.startsWith('/atlas/') ||
    pathname === '/ai' ||
    pathname.startsWith('/ai/') ||
    pathname === '/ai-center' ||
    pathname === '/command-center'
  );
}

