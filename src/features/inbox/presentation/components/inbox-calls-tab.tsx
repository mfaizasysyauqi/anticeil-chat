import { Phone, PhoneIncoming, PhoneOutgoing, PhoneMissed, Video } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { CallLogItem } from '@/features/calls/index';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

dayjs.extend(relativeTime);

export interface InboxCallsTabProps {
  callsFilter: 'all' | 'missed';
  setCallsFilter: (filter: 'all' | 'missed') => void;
  missedCallsCount: number;
  filteredCalls: CallLogItem[];
  onCallback: (call: CallLogItem, isVideo?: boolean) => void;
}

export function InboxCallsTab({
  callsFilter,
  setCallsFilter,
  missedCallsCount,
  filteredCalls,
  onCallback,
}: InboxCallsTabProps) {
  const { t } = useTranslation();
  return (
    <div className="flex-1 flex flex-col h-full min-h-0">
      <div className="flex items-center gap-1 p-2 px-3 border-b border-border/40 bg-muted/10 shrink-0">
        <button
          onClick={() => setCallsFilter('all')}
          className={cn(
            'px-2 py-0.5 rounded-[4px] text-2xs font-semibold cursor-pointer transition-colors',
            callsFilter === 'all'
              ? 'bg-accent text-accent-foreground font-bold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t('Semua')}
        </button>
        <button
          onClick={() => setCallsFilter('missed')}
          className={cn(
            'px-2 py-0.5 rounded-[4px] text-2xs font-semibold cursor-pointer transition-colors flex items-center gap-1',
            callsFilter === 'missed'
              ? 'bg-accent text-accent-foreground font-bold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <span>{t('Terlewat')}</span>
          {missedCallsCount > 0 && (
            <span className="size-3.5 rounded-full bg-destructive-solid text-destructive-foreground text-[9px] font-bold flex items-center justify-center">
              {missedCallsCount}
            </span>
          )}
        </button>
      </div>

      <ScrollArea className="flex-1 h-full">
        {filteredCalls.length === 0 ? (
          <div className="py-16 px-4 flex flex-col items-center justify-center text-center">
            <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-3 shadow-2xs">
              <Phone className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="text-sm font-bold text-foreground">
              {callsFilter === 'missed' ? t('Tidak Ada Panggilan Terlewat') : t('Belum Ada Riwayat')}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
              {t('Riwayat panggilan suara dan video akan ditampilkan di sini.')}
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-1.5">
            {filteredCalls.map((call) => {
              const isMissed = call.type === 'missed';
              const isIncoming = call.type === 'incoming';
              const rawAvatar = call.peerAvatar;
              const validAvatar =
                rawAvatar && !rawAvatar.includes('logo.png') && !rawAvatar.includes('logo.svg')
                  ? rawAvatar
                  : null;

              return (
                <div
                  key={call.id}
                  className="group p-2.5 rounded-xl bg-card hover:bg-muted/40 border border-border/50 hover:border-primary/40 transition-all flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <CommunityAvatar
                        name={call.peerName}
                        imageUrl={validAvatar}
                        size={36}
                        variant="squircle"
                        className="rounded-[10px]"
                      />
                      <div
                        className={cn(
                          'absolute -bottom-1 -right-1 size-4 rounded-full flex items-center justify-center border border-background text-[9px]',
                          isMissed
                            ? 'bg-destructive-solid text-destructive-foreground'
                            : isIncoming
                            ? 'bg-success-solid text-success-foreground'
                            : 'bg-info-solid text-info-foreground'
                        )}
                      >
                        {isMissed ? (
                          <PhoneMissed className="w-2.5 h-2.5" />
                        ) : isIncoming ? (
                          <PhoneIncoming className="w-2.5 h-2.5" />
                        ) : (
                          <PhoneOutgoing className="w-2.5 h-2.5" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <DisplayNameText
                        name={call.peerName}
                        userId={call.peerId}
                        className={cn(
                          'text-xs font-bold truncate block',
                          isMissed ? 'text-destructive-text' : 'text-foreground'
                        )}
                      />
                      <div className="flex items-center gap-1.5 text-xss text-muted-foreground mt-0.5">
                        <span>
                          {isMissed
                            ? t('Panggilan Terlewat')
                            : isIncoming
                            ? t('Panggilan Masuk')
                            : t('Panggilan Keluar')}
                        </span>
                        {call.duration && (
                          <>
                            <span>•</span>
                            <span>{call.duration}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>{dayjs(call.timestamp).fromNow()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="icon-xs"
                      variant="outline"
                      onClick={() => onCallback(call, false)}
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-primary hover:border-primary/50 cursor-pointer"
                      title={t('Panggilan Suara')}
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="outline"
                      onClick={() => onCallback(call, true)}
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-primary hover:border-primary/50 cursor-pointer"
                      title={t('Panggilan Video')}
                    >
                      <Video className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
