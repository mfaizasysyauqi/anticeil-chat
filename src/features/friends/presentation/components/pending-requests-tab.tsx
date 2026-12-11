import { Inbox, UserCheck, UserX, X, Clock } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { EmptyState } from '@/shared/ui/empty';
import { useTranslation } from '@/core/i18n/index';
import { formatUsername } from '@/shared/utils/index';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { FriendRequest } from '@/features/friends/domain/entities/index';

interface PendingRequestsTabProps {
  friendRequests: FriendRequest[];
  onAcceptRequest: (req: FriendRequest) => void;
  onRejectRequest: (req: FriendRequest) => void;
  onCancelRequest: (req: FriendRequest) => void;
}

export function PendingRequestsTab({
  friendRequests,
  onAcceptRequest,
  onRejectRequest,
  onCancelRequest,
}: PendingRequestsTabProps) {
  const { t } = useTranslation();

  return (
    <div className="w-full">
      <PageSectionHeader
        icon={Inbox}
        title={t('Tertunda')}
        count={friendRequests.length}
        className="mb-3"
      />

      {friendRequests.length === 0 ? (
        <EmptyState
          icon={<Inbox className="w-8 h-8 stroke-[1.8] text-primary/80" />}
          title={t('Tidak Ada Permintaan Tertunda')}
          description={t('Saat seseorang mengirimkan permintaan pertemanan, permintaannya akan muncul di sini.')}
        />
      ) : (
        <div className="space-y-1">
          {friendRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-accent/40 border-t border-border/40 transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CommunityAvatar name={req.name} imageUrl={req.avatar} size={40} />
                <div className="flex flex-col min-w-0">
                  <DisplayNameText
                    name={req.name}
                    userId={req.id}
                    className="text-sm font-semibold text-foreground truncate"
                  />
                  <span className="text-xs text-muted-foreground truncate">
                    {req.username ? `${formatUsername(req.username)} • ` : ''}
                    {req.direction === 'incoming'
                      ? t('Permintaan Masuk')
                      : t('Permintaan Terkirim')}
                  </span>
                  {req.note && (
                    <span className="mt-1 inline-block text-2xs text-foreground/85 bg-muted/60 border border-border/50 rounded-md px-2 py-0.5 italic truncate max-w-md">
                      "{req.note}"
                    </span>
                  )}
                  {!req.note && req.personalizedNoteHidden && req.direction === 'incoming' && (
                    <span className="mt-1 inline-block text-xss text-muted-foreground/80 italic">
                      {t('Pesan perkenalan disembunyikan oleh pengaturan Izin Pesan.')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {req.direction === 'incoming' ? (
                  <>
                    <Tooltip delayDuration={150}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => onAcceptRequest(req)}
                          className="size-9 rounded-full bg-success/10 hover:bg-success-solid text-success-text hover:text-success-foreground flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <UserCheck className="w-4 h-4" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                        {t('Terima')}
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip delayDuration={150}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => onRejectRequest(req)}
                          className="size-9 rounded-full bg-destructive/10 hover:bg-destructive-solid text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                        {t('Tolak')}
                      </TooltipContent>
                    </Tooltip>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-2xs font-semibold bg-warning/10 text-warning-text border border-warning/20">
                      <Clock className="w-3 h-3" />
                      <span>{t('Menunggu')}</span>
                    </span>

                    <Tooltip delayDuration={150}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => onCancelRequest(req)}
                          className="size-9 rounded-full bg-destructive/10 hover:bg-destructive-solid text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                        {t('Batalkan')}
                      </TooltipContent>
                    </Tooltip>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
