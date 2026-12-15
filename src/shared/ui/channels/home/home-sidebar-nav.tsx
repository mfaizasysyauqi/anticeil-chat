import { Users, Globe, Mail, Calendar, Backpack, Store, Rocket, Map as MapIcon } from 'lucide-react';
import { CountBadge } from '@/shared/ui/badge';
import { RailDivider } from '@/shared/ui/separator';
import { cn } from '@/shared/utils/index';

type HomeView =
  | 'ai'
  | 'friends'
  | 'colonies'
  | 'servers'
  | 'message-requests'
  | 'notifications'
  | 'calendar'
  | 'assignments'
  | 'calls'
  | 'apps'
  | 'shop'
  | 'quests';

interface HomeSidebarNavProps {
  activeChannelId: string;
  homeView: HomeView;
  setActiveChannelId: (id: string) => void;
  setHomeView?: (view: HomeView) => void;
  onItemClick?: () => void;
  coloniesBadge: string | null;
  friendReqBadge: string | null;
  msgReqBadge: string | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function HomeSidebarNav({
  activeChannelId,
  homeView,
  setActiveChannelId,
  setHomeView,
  onItemClick,
  coloniesBadge,
  friendReqBadge,
  msgReqBadge,
  t,
}: HomeSidebarNavProps) {
  return (
    <div className="space-y-0.5 mb-3">
      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('apps');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && (homeView === 'apps' || !homeView)
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Rocket
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && (homeView === 'apps' || !homeView)
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('AntApps')}</span>
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('colonies');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'colonies'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Globe
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'colonies'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Colony')}</span>
        <CountBadge count={coloniesBadge} className="ml-auto" />
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('calendar');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'calendar'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Calendar
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'calendar'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Kalender')}</span>
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('assignments');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'assignments'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Backpack
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'assignments'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Tugas Saya')}</span>
      </button>

      <RailDivider className="mx-1 my-2" />

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('friends');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'friends'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Users
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'friends'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Teman')}</span>
        <CountBadge count={friendReqBadge} className="ml-auto" />
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('message-requests');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'message-requests'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Mail
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'message-requests'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Permintaan Pesan')}</span>
        <CountBadge count={msgReqBadge} className="ml-auto" />
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('shop');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'shop'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Store
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'shop'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Shop')}</span>
      </button>

      <button
        onClick={() => {
          setActiveChannelId('');
          setHomeView?.('quests');
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
          !activeChannelId && homeView === 'quests'
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <MapIcon
          className={cn(
            'size-4 shrink-0 transition-colors',
            !activeChannelId && homeView === 'quests'
              ? 'text-primary'
              : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        <span className="flex-1 font-medium">{t('Quests')}</span>
      </button>
    </div>
  );
}
