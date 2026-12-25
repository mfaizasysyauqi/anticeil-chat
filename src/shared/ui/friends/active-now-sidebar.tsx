import { ExternalLink, PanelLeft, PanelRight, Sparkles } from 'lucide-react';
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
  return (
    <aside
      className={cn(
        'hidden xl:flex flex-col w-80 shrink-0 min-h-0 border-l border-sidebar-border bg-sidebar',
        horizontalPadding,
        verticalPadding,
      )}
    >
      <ActiveNowContent
        onlineFriends={onlineFriends}
        onStartDM={onStartDM}
        onCollapse={onCollapse}
        collapsePosition="left"
      />
    </aside>
  );
}

export function ActiveNowContent({
  onlineFriends,
  onStartDM,
  onCollapse,
  collapsePosition = 'right',
}: ActiveNowContentProps) {
  const { t } = useTranslation();
  const friendsWithActivity = getFriendsWithActivity(onlineFriends);

  const collapseButton = onCollapse ? (
    <button
      type="button"
      onClick={onCollapse}
      title={t('Sembunyikan Sedang Aktif')}
      className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {collapsePosition === 'left' ? (
        <PanelLeft className="size-3.5" />
      ) : (
        <PanelRight className="size-3.5" />
      )}
    </button>
  ) : null;

  return (
    <>
      <div className="mb-4 flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          {collapsePosition === 'left' && collapseButton}
          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              title={t('Sembunyikan Sedang Aktif')}
              className="min-w-0 cursor-pointer truncate text-left transition-colors hover:text-foreground"
            >
              <h3 className="label-caps truncate text-xs font-semibold text-muted-foreground">
                {t('Sedang Aktif')}
              </h3>
            </button>
          ) : (
            <h3 className="label-caps truncate text-xs font-semibold text-muted-foreground">
              {t('Sedang Aktif')}
            </h3>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
            {friendsWithActivity.length}
          </span>
          {collapsePosition === 'right' && collapseButton}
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
    </>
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

interface ActiveNowContentProps {
  onlineFriends: FriendMember[];
  onStartDM: (member: FriendMember) => void;
  onCollapse?: () => void;
  collapsePosition?: 'left' | 'right';
}

interface ActiveNowCardProps {
  friend: FriendMember;
  onStartDM: (member: FriendMember) => void;
  className?: string;
}
