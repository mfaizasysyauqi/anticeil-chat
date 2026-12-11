import { MessageSquare, Plus, Users } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';

interface FriendsGroupDmSectionProps {
  groupDmChannels: any[];
  onOpenCreateGroupDm?: () => void;
  onSelectDmChannel?: (channelId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function FriendsGroupDmSection({
  groupDmChannels,
  onOpenCreateGroupDm,
  onSelectDmChannel,
  t,
}: FriendsGroupDmSectionProps) {
  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between gap-2">
        <PageSectionHeader
          icon={Users}
          title={t('Group DM')}
          count={groupDmChannels.length}
        />
        {onOpenCreateGroupDm && (
          <Button
            size="sm"
            variant="outline"
            onClick={onOpenCreateGroupDm}
            className="h-7 px-2.5 text-xs gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Buat Group DM')}</span>
          </Button>
        )}
      </div>
      {groupDmChannels.length === 0 ? (
        <EmptyState
          icon={<Users className="w-8 h-8 stroke-[1.8] text-primary/80" />}
          title={t('Belum Ada Group DM')}
          description={t('Buat Group DM untuk mengobrol bersama hingga 9 teman dalam satu ruang obrolan.')}
          action={
            onOpenCreateGroupDm ? (
              <Button
                size="sm"
                onClick={onOpenCreateGroupDm}
                className="h-8 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Buat Group DM')}</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-1">
          {groupDmChannels.map((dm) => {
            const memberCount = Array.isArray(dm.dmUserIds) ? dm.dmUserIds.length : 0;
            return (
              <div
                key={dm.id}
                onClick={() => onSelectDmChannel?.(dm.id)}
                className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/60 border-t border-border/40 transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CommunityAvatar
                    name={dm.name || 'Group DM'}
                    imageUrl={dm.iconUrl || dm.avatar}
                    size={40}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {dm.name || t('Group DM')}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">
                      {memberCount > 0
                        ? `${memberCount} ${t('anggota')}`
                        : t('Obrolan Grup')}
                    </span>
                  </div>
                </div>
                <span className="size-9 rounded-full bg-muted group-hover:bg-card text-muted-foreground group-hover:text-foreground flex items-center justify-center transition-colors shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
