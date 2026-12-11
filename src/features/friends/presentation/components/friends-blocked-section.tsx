import { ShieldBan } from 'lucide-react';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { EmptyState } from '@/shared/ui/empty';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { formatUsername } from '@/shared/utils/index';
import type { FriendMember } from '@/features/friends/domain/entities/index';

interface FriendsBlockedSectionProps {
  blockedUsers: FriendMember[];
  onUnblockUser?: (userId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function FriendsBlockedSection({
  blockedUsers,
  onUnblockUser,
  t,
}: FriendsBlockedSectionProps) {
  return (
    <div className="w-full">
      <PageSectionHeader
        icon={ShieldBan}
        title={t('Diblokir')}
        count={blockedUsers.length}
        className="mb-3"
      />
      {blockedUsers.length === 0 ? (
        <EmptyState
          icon={<ShieldBan className="w-8 h-8 stroke-[1.8] text-primary/80" />}
          title={t('Belum Ada Pengguna Diblokir')}
          description={t('Pengguna yang Anda blokir akan muncul di sini dan tidak dapat mengirim pesan atau permintaan pertemanan.')}
        />
      ) : (
        <div className="divide-y divide-border/40 border border-border/50 rounded-xl bg-card/40 overflow-hidden">
          {blockedUsers.map((u) => (
            <div key={u.id} className="flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="w-9 h-9 shrink-0 border border-border/50">
                  {u.avatar ? <AvatarImage src={u.avatar} alt={u.name} /> : null}
                  <AvatarFallback className="text-xs font-bold bg-destructive/10 text-destructive">
                    {u.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <DisplayNameText
                    as="p"
                    name={u.name}
                    userId={u.id}
                    className="text-sm font-semibold text-foreground truncate"
                  />
                  {u.username && (
                    <p className="text-xs text-muted-foreground truncate">{formatUsername(u.username)}</p>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onUnblockUser?.(u.id)}
                className="h-8 px-3 text-xs font-semibold cursor-pointer shrink-0"
              >
                {t('Unblock')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
