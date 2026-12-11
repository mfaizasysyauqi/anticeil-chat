import { Phone, Video, Users } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { TEXT_STYLES } from '@/core/theme/design-tokens';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { useTranslation } from '@/core/i18n/index';
import type { FriendMember } from '@/features/friends/index';

export interface CallsSpeedDialProps {
  friends: FriendMember[];
  onStartCall: (friend: FriendMember, isVideo?: boolean) => void;
}

export function CallsSpeedDial({ friends, onStartCall }: CallsSpeedDialProps) {
  const { t } = useTranslation();

  if (!friends || friends.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className={cn(TEXT_STYLES.SECTION_MUTED, 'flex items-center gap-1.5')}>
          <Users className="w-3.5 h-3.5 text-primary" />
          <span>{t('Panggilan Cepat (Speed Dial)')}</span>
        </h2>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
        {friends.slice(0, 8).map((f) => (
          <div
            key={f.id}
            className="w-36 p-3 rounded-xl border border-border bg-card flex flex-col items-center text-center gap-2 shrink-0 hover:border-primary/40 transition-all shadow-xs group"
          >
            <div className="relative">
              <div className="size-11 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                <CommunityAvatar
                  name={f.name}
                  imageUrl={f.imageUrl || f.avatar}
                  size={44}
                  className="rounded-[14px]"
                  variant="squircle"
                />
              </div>
              <span
                className={cn(
                  'absolute bottom-0 right-0 size-3 rounded-full border-2 border-card',
                  f.status === 'online'
                    ? 'bg-status-online'
                    : f.status === 'idle'
                    ? 'bg-status-idle'
                    : f.status === 'dnd'
                    ? 'bg-status-dnd'
                    : 'bg-status-offline'
                )}
              />
            </div>

            <div className="w-full">
              <DisplayNameText name={f.name} userId={f.id} className="text-xs font-bold text-foreground truncate block" />
              <span className="text-xss text-muted-foreground truncate block capitalize">
                {f.status || t('Offline')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 w-full pt-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onStartCall(f, false)}
                className="flex-1 h-7 px-0 text-2xs gap-1 cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                title={t('Panggilan Suara')}
              >
                <Phone className="w-3 h-3" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onStartCall(f, true)}
                className="flex-1 h-7 px-0 text-2xs gap-1 cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                title={t('Panggilan Video')}
              >
                <Video className="w-3 h-3" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
