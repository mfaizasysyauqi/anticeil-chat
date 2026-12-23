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

function navItemClasses(isActive: boolean): string {
  return cn(
    'w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all text-left cursor-pointer group',
    isActive
      ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
      : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  );
}

function navIconClasses(isActive: boolean): string {
  return cn(
    'size-4 shrink-0 transition-colors',
    isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
  );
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
  const go = (view: HomeView) => {
    setActiveChannelId('');
    setHomeView?.(view);
    onItemClick?.();
  };

  const isActive = (view: HomeView) => !activeChannelId && homeView === view;

  return (
    <div className="space-y-0.5 mb-3">
      <button onClick={() => go('apps')} className={navItemClasses(!activeChannelId && (homeView === 'apps' || !homeView))}>
        <Rocket className={navIconClasses(!activeChannelId && (homeView === 'apps' || !homeView))} />
        <span className="flex-1 font-medium">{t('AntApps')}</span>
      </button>

      <button onClick={() => go('colonies')} className={navItemClasses(isActive('colonies'))}>
        <Globe className={navIconClasses(isActive('colonies'))} />
        <span className="flex-1 font-medium">{t('Colony')}</span>
        <CountBadge count={coloniesBadge} className="ml-auto" />
      </button>

      <button onClick={() => go('friends')} className={navItemClasses(isActive('friends'))}>
        <Users className={navIconClasses(isActive('friends'))} />
        <span className="flex-1 font-medium">{t('Teman')}</span>
        <CountBadge count={friendReqBadge} className="ml-auto" />
      </button>

      <button onClick={() => go('message-requests')} className={navItemClasses(isActive('message-requests'))}>
        <Mail className={navIconClasses(isActive('message-requests'))} />
        <span className="flex-1 font-medium">{t('Permintaan Pesan')}</span>
        <CountBadge count={msgReqBadge} className="ml-auto" />
      </button>

      <RailDivider className="mx-1 my-2" />

      <button onClick={() => go('calendar')} className={navItemClasses(isActive('calendar'))}>
        <Calendar className={navIconClasses(isActive('calendar'))} />
        <span className="flex-1 font-medium">{t('Kalender')}</span>
      </button>

      <button onClick={() => go('assignments')} className={navItemClasses(isActive('assignments'))}>
        <Backpack className={navIconClasses(isActive('assignments'))} />
        <span className="flex-1 font-medium">{t('Tugas Saya')}</span>
      </button>

      <button onClick={() => go('shop')} className={navItemClasses(isActive('shop'))}>
        <Store className={navIconClasses(isActive('shop'))} />
        <span className="flex-1 font-medium">{t('Shop')}</span>
      </button>

      <button onClick={() => go('quests')} className={navItemClasses(isActive('quests'))}>
        <MapIcon className={navIconClasses(isActive('quests'))} />
        <span className="flex-1 font-medium">{t('Quests')}</span>
      </button>
    </div>
  );
}
