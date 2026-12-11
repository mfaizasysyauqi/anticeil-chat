import { ExternalLink } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { useTranslation } from '@/core/i18n/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { cn, sanitizeHref } from '@/shared/utils/index';
import type { FriendMember } from '@/features/friends/domain/entities/index';

interface ActiveNowSidebarProps {
  onlineFriends: FriendMember[];
  onStartDM: (member: FriendMember) => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

export function ActiveNowSidebar({
  onlineFriends,
  onStartDM,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: ActiveNowSidebarProps) {
  const { t } = useTranslation();

  // Only show friends who have a real, non-mockup activity from opened Applications or connected services
  const friendsWithActivity = onlineFriends.filter(
    (f) => Boolean(f?.activity && f.activity.title),
  );

  if (friendsWithActivity.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        'hidden xl:flex flex-col w-80 border-l border-sidebar-border bg-background shrink-0',
        horizontalPadding,
        verticalPadding,
      )}
    >
      <h3 className="text-sm font-bold text-foreground mb-4">{t('Sedang Aktif')}</h3>
      <div className="space-y-2.5">
        {friendsWithActivity.slice(0, 8).map((f) => {
          const act = f.activity!;
          return (
            <div
              key={f.id}
              onClick={() => onStartDM(f)}
              className="p-3 rounded-xl bg-card hover:bg-muted/70 border border-border transition-colors cursor-pointer group space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <CommunityAvatar
                  name={f.name}
                  imageUrl={f.avatar || f.imageUrl}
                  size={32}
                  status={f.status as any}
                  showStatus
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <DisplayNameText
                    name={f.name}
                    userId={f.id}
                    displayNameStyle={f.displayNameStyle}
                    className="text-xs font-semibold text-foreground group-hover:text-primary truncate"
                  />
                  <span className="text-xss text-muted-foreground truncate">
                    {act.title}
                  </span>
                </div>
              </div>

              {/* Discord-style Activity Card */}
              <div className="p-2.5 rounded-lg bg-background/80 border border-border/70 flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-base shrink-0">
                  {act.icon || '🚀'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-2xs font-bold text-foreground truncate">
                    {act.title}
                  </div>
                  {act.subtitle && (
                    <div className="text-xss text-muted-foreground truncate">
                      {act.subtitle}
                    </div>
                  )}
                </div>
                {sanitizeHref(act.profileUrl) && (
                  <a
                    href={sanitizeHref(act.profileUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-muted-foreground hover:text-primary shrink-0"
                    title={t('Buka Profil')}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
