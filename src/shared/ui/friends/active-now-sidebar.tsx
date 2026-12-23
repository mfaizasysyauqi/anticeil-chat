import { ChevronDown, ChevronRight, ExternalLink, Sparkles } from 'lucide-react';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { EmptyState } from '@/shared/ui/empty';
import { useTranslation } from '@/core/i18n/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { cn, sanitizeHref } from '@/shared/utils/index';
import { LiveActivityIcon } from '@/shared/ui/live-activity-icon';
import type { FriendMember } from '@/shared/contracts/friends/index';

const MAX_VISIBLE_ACTIVITIES = 8;

export function ActiveNowSidebar({
  onlineFriends,
  onStartDM,
  onCollapse,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: ActiveNowSidebarProps) {
  const { t } = useTranslation();
  const friendsWithActivity = getFriendsWithActivity(onlineFriends);

  return (
    <aside
      className={cn(
        'hidden xl:flex flex-col w-80 shrink-0 min-h-0 border-l border-sidebar-border bg-sidebar',
        horizontalPadding,
        verticalPadding,
      )}
    >
      <div className="mb-4 flex shrink-0 items-center justify-between gap-2">
        <h3 className="label-caps truncate text-xs font-semibold text-muted-foreground">
          {t('Sedang Aktif')}
        </h3>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
            {friendsWithActivity.length}
          </span>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title={t('Sembunyikan Sedang Aktif')}
              className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {friendsWithActivity.length === 0 ? (
        <EmptyState
          compact
          className="flex-1 justify-center pb-10"
          icon={<Sparkles className="size-5" />}
          title={t('Belum ada aktivitas aktif')}
        />
      ) : (
        <div className="flex-1 min-h-0 space-y-2.5 overflow-y-auto custom-scrollbar">
          {friendsWithActivity.slice(0, MAX_VISIBLE_ACTIVITIES).map((friend) => (
            <ActiveNowCard key={friend.id} friend={friend} onStartDM={onStartDM} />
          ))}
        </div>
      )}
    </aside>
  );
}

export function ActiveNowSection({
  onlineFriends,
  onStartDM,
  isExpanded,
  onToggle,
}: ActiveNowSectionProps) {
  const { t } = useTranslation();
  const friendsWithActivity = getFriendsWithActivity(onlineFriends);

  return (
    <section className="mb-5 w-full min-w-0 xl:hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="mb-2.5 flex w-full cursor-pointer items-center justify-between gap-2"
      >
        <span className="flex min-w-0 items-center gap-2">
          <h3 className="label-caps truncate text-xs font-semibold text-muted-foreground">
            {t('Sedang Aktif')}
          </h3>
          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
            {friendsWithActivity.length}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            !isExpanded && '-rotate-90',
          )}
        />
      </button>

      {isExpanded &&
        (friendsWithActivity.length === 0 ? (
          <EmptyState
            compact
            className="py-4"
            icon={<Sparkles className="size-4" />}
            title={t('Belum ada aktivitas aktif')}
          />
        ) : (
          <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 scrollbar-none sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
            {friendsWithActivity.slice(0, MAX_VISIBLE_ACTIVITIES).map((friend) => (
              <ActiveNowCard
                key={friend.id}
                friend={friend}
                onStartDM={onStartDM}
                className="w-[260px] shrink-0 snap-start sm:w-auto sm:min-w-0"
              />
            ))}
          </div>
        ))}
    </section>
  );
}

function ActiveNowCard({ friend, onStartDM, className }: ActiveNowCardProps) {
  const { t } = useTranslation();
  const activity = friend.activity;

  if (!activity?.title) {
    return null;
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onStartDM(friend)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStartDM(friend);
        }
      }}
      className={cn(
        'group min-w-0 cursor-pointer space-y-2.5 rounded-panel border border-border bg-card p-3 transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <CommunityAvatar
          name={friend.name}
          imageUrl={friend.avatar || friend.imageUrl}
          size={32}
          status={friend.status as 'online' | 'idle' | 'dnd' | 'offline' | undefined}
          showStatus
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <DisplayNameText
            name={friend.name}
            userId={friend.id}
            displayNameStyle={friend.displayNameStyle}
            className="truncate text-xs font-semibold text-foreground transition-colors group-hover:text-primary"
          />
          <span className="truncate text-xss text-muted-foreground">{activity.title}</span>
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-2.5 rounded-control border border-border/70 bg-background/80 p-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-control border border-primary/20 bg-primary/10 text-base">
          <LiveActivityIcon activity={activity} className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-2xs font-bold text-foreground">{activity.title}</div>
          {activity.subtitle && (
            <div className="truncate text-xss text-muted-foreground">{activity.subtitle}</div>
          )}
        </div>
        {sanitizeHref(activity.profileUrl) && (
          <a
            href={sanitizeHref(activity.profileUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="shrink-0 text-muted-foreground hover:text-primary"
            title={t('Buka Profil')}
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

function getFriendsWithActivity(friends: FriendMember[]): FriendMember[] {
  return friends.filter((friend) => Boolean(friend?.activity?.title));
}

interface ActiveNowSidebarProps {
  onlineFriends: FriendMember[];
  onStartDM: (member: FriendMember) => void;
  onCollapse?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

interface ActiveNowSectionProps {
  onlineFriends: FriendMember[];
  onStartDM: (member: FriendMember) => void;
  isExpanded: boolean;
  onToggle: () => void;
}

interface ActiveNowCardProps {
  friend: FriendMember;
  onStartDM: (member: FriendMember) => void;
  className?: string;
}
