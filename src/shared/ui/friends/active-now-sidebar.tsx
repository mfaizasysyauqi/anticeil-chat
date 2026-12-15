import { useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { useTranslation } from '@/core/i18n/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { cn, sanitizeHref } from '@/shared/utils/index';
import { LiveActivityIcon } from '@/shared/ui/live-activity-icon';
import type { FriendMember } from '@/shared/contracts/friends/index';

const MAX_VISIBLE_ACTIVITIES = 8;

export function ActiveNowSidebar({
  onlineFriends,
  onStartDM,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: ActiveNowSidebarProps) {
  const { t } = useTranslation();
  const friendsWithActivity = getFriendsWithActivity(onlineFriends);

  if (friendsWithActivity.length === 0) {
    return null;
  }

  return (
    <aside
      className={cn(
        'hidden xl:flex flex-col w-80 shrink-0 min-h-0 border-l border-sidebar-border bg-background',
        horizontalPadding,
        verticalPadding,
      )}
    >
      <h3 className="text-sm font-bold text-foreground mb-4 shrink-0">{t('Sedang Aktif')}</h3>
      <div className="flex-1 min-h-0 space-y-2.5 overflow-y-auto custom-scrollbar">
        {friendsWithActivity.slice(0, MAX_VISIBLE_ACTIVITIES).map((friend) => (
          <ActiveNowCard key={friend.id} friend={friend} onStartDM={onStartDM} />
        ))}
      </div>
    </aside>
  );
}

export function ActiveNowSection({ onlineFriends, onStartDM }: ActiveNowSectionProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(true);
  const friendsWithActivity = getFriendsWithActivity(onlineFriends);

  if (friendsWithActivity.length === 0) {
    return null;
  }

  return (
    <section className="xl:hidden w-full min-w-0 mb-5">
      <button
        type="button"
        onClick={() => setIsExpanded((value) => !value)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-2 mb-2.5 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <h3 className="text-sm font-bold text-foreground truncate">{t('Sedang Aktif')}</h3>
          <span className="text-2xs font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full shrink-0">
            {friendsWithActivity.length}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 text-muted-foreground transition-transform shrink-0',
            !isExpanded && '-rotate-90',
          )}
        />
      </button>

      {isExpanded && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none snap-x snap-mandatory sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
          {friendsWithActivity.slice(0, MAX_VISIBLE_ACTIVITIES).map((friend) => (
            <ActiveNowCard
              key={friend.id}
              friend={friend}
              onStartDM={onStartDM}
              className="w-[260px] shrink-0 snap-start sm:w-auto sm:min-w-0"
            />
          ))}
        </div>
      )}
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
        'p-3 rounded-xl bg-card hover:bg-muted/70 border border-border transition-colors cursor-pointer group space-y-2.5 min-w-0',
        className,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <CommunityAvatar
          name={friend.name}
          imageUrl={friend.avatar || friend.imageUrl}
          size={32}
          status={friend.status as 'online' | 'idle' | 'dnd' | 'offline' | undefined}
          showStatus
        />
        <div className="flex flex-col min-w-0 flex-1">
          <DisplayNameText
            name={friend.name}
            userId={friend.id}
            displayNameStyle={friend.displayNameStyle}
            className="text-xs font-semibold text-foreground group-hover:text-primary truncate"
          />
          <span className="text-xss text-muted-foreground truncate">{activity.title}</span>
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-background/80 border border-border/70 flex items-center gap-2.5 min-w-0">
        <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-base shrink-0 overflow-hidden">
          <LiveActivityIcon activity={activity} className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-2xs font-bold text-foreground truncate">{activity.title}</div>
          {activity.subtitle && (
            <div className="text-xss text-muted-foreground truncate">{activity.subtitle}</div>
          )}
        </div>
        {sanitizeHref(activity.profileUrl) && (
          <a
            href={sanitizeHref(activity.profileUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="text-muted-foreground hover:text-primary shrink-0"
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
  horizontalPadding?: string;
  verticalPadding?: string;
}

interface ActiveNowSectionProps {
  onlineFriends: FriendMember[];
  onStartDM: (member: FriendMember) => void;
}

interface ActiveNowCardProps {
  friend: FriendMember;
  onStartDM: (member: FriendMember) => void;
  className?: string;
}
