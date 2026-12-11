import { PhoneCall, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video, Volume2, User, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { getColonyInitials } from '@/features/colonies/components/colony-icon';
import type { CallLogItem } from '@/features/calls/domain/entities/index';
import type { FriendMember } from '@/features/friends/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface CallsLogItemProps {
  call: CallLogItem;
  friends: FriendMember[];
  colonies?: Colony[];
  onStartCall: (friend: FriendMember, isVideo?: boolean) => void;
  onDeleteCall?: (id: string) => void;
}

export function CallsLogItem({
  call,
  friends,
  colonies = [],
  onStartCall,
  onDeleteCall,
}: CallsLogItemProps) {
  const { t, locale } = useTranslation();

  const isExplicitColony = Boolean(call.hubName || call.colonyId);
  const isGeneralVoiceName =
    call.peerName.toLowerCase().includes('voice') ||
    call.peerName.toLowerCase() === 'general' ||
    call.peerName.toLowerCase().startsWith('voice-');

  const friendMatch = friends.find(
    (f) =>
      f.id === call.peerId ||
      (!isGeneralVoiceName && f.name.toLowerCase() === call.peerName.toLowerCase())
  );

  const colonyMemberMatch = !friendMatch
    ? colonies
        .flatMap((c: any) => c.members || [])
        .find(
          (m: any) =>
            m.id === call.peerId ||
            (!isGeneralVoiceName && m.name?.toLowerCase() === call.peerName.toLowerCase())
        )
    : null;

  const isColonyCall = isExplicitColony || (!friendMatch && !colonyMemberMatch && isGeneralVoiceName) || (!friendMatch && !colonyMemberMatch && !call.isDm);

  const matchedHub =
    colonies.find(
      (h) =>
        (call.colonyId && h.id === call.colonyId) ||
        (call.hubName && h.name.toLowerCase() === call.hubName.toLowerCase()) ||
        (h.id === call.peerId && h.id !== 'anticeil')
    ) || (colonies.find((h) => h.id !== 'anticeil'));

  const colonyName = call.hubName || (matchedHub?.id !== 'anticeil' ? matchedHub?.name : null) || 'Colony Komunitas';
  const rawColonyIcon = call.hubIcon || (matchedHub?.id !== 'anticeil' ? matchedHub?.iconUrl : null) || null;
  const colonyIcon = rawColonyIcon && !rawColonyIcon.includes('logo.png') && !rawColonyIcon.includes('logo.svg') ? rawColonyIcon : null;

  const rawPeerAvatar =
    friendMatch?.imageUrl ||
    friendMatch?.avatar ||
    colonyMemberMatch?.avatar ||
    colonyMemberMatch?.imageUrl ||
    call.peerAvatar;
  const validPeerAvatar =
    rawPeerAvatar && !rawPeerAvatar.includes('logo.png') && !rawPeerAvatar.includes('logo.svg')
      ? rawPeerAvatar
      : null;

  const displayName = isColonyCall
    ? call.peerName
    : friendMatch?.name || colonyMemberMatch?.name || call.peerName;

  const avatarName = isColonyCall ? colonyName : displayName;
  const avatarUrl = isColonyCall ? colonyIcon : validPeerAvatar;

  return (
    <div
      className="p-3.5 rounded-xl border border-border bg-card hover:bg-muted/30 transition-all flex items-center justify-between gap-3 shadow-xs"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="relative shrink-0">
          {isColonyCall ? (
            <div className="size-10 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs text-foreground uppercase tracking-wide">
              {colonyIcon ? (
                <img
                  src={colonyIcon}
                  alt={colonyName}
                  className="size-10 object-cover rounded-[14px]"
                />
              ) : (
                <span>{getColonyInitials(colonyName || call.peerName)}</span>
              )}
            </div>
          ) : (
            <div className="size-10 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
              <CommunityAvatar
                name={avatarName}
                imageUrl={avatarUrl}
                size={40}
                className="rounded-[14px]"
                variant="squircle"
              />
            </div>
          )}
          <span
            className={cn(
              'absolute -bottom-1 -right-1 size-5 rounded-full flex items-center justify-center border-2 border-card',
              call.type === 'missed'
                ? 'bg-destructive/20 text-destructive-text'
                : call.type === 'incoming'
                ? 'bg-success/20 text-success-text'
                : 'bg-info/20 text-info-text'
            )}
          >
            {call.type === 'missed' ? (
              <PhoneMissed className="w-2.5 h-2.5" />
            ) : call.type === 'incoming' ? (
              <PhoneIncoming className="w-2.5 h-2.5" />
            ) : (
              <PhoneOutgoing className="w-2.5 h-2.5" />
            )}
          </span>
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            {isColonyCall && (
              <Volume2 className="w-3.5 h-3.5 text-primary shrink-0" />
            )}
            <DisplayNameText
              as="h3"
              name={displayName}
              userId={friendMatch?.id || colonyMemberMatch?.id || call.peerId}
              className={cn(
                'text-sm font-bold text-foreground truncate',
                call.type === 'missed' && 'text-destructive-text'
              )}
            />

            {isColonyCall ? (
              <span className="text-xss font-semibold px-2 py-0.5 rounded-full bg-sidebar-accent text-foreground border border-sidebar-border flex items-center gap-1.5 shrink-0">
                <div className="size-3.5 rounded-[4px] bg-sidebar-accent border border-sidebar-border/40 flex items-center justify-center shrink-0 overflow-hidden text-[8px] font-bold">
                  {colonyIcon ? (
                    <img src={colonyIcon} alt={colonyName} className="size-3.5 object-cover rounded-[4px]" />
                  ) : (
                    <span>{getColonyInitials(colonyName || call.peerName)}</span>
                  )}
                </div>
                <span className="truncate max-w-[120px]">{colonyName}</span>
              </span>
            ) : (
              <span className="text-xss font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border flex items-center gap-1 shrink-0">
                <User className="w-3 h-3 text-primary" />
                <span>{t('DM Langsung')}</span>
              </span>
            )}

            {call.isVideo && (
              <span className="text-xss text-info-text font-semibold px-1.5 py-0.2 rounded bg-info/10 flex items-center gap-1 shrink-0">
                <Video className="w-2.5 h-2.5" /> {t('Video')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{dayjs(call.timestamp).locale(locale === 'en' ? 'en' : 'id').format('DD MMM YYYY, HH:mm')}</span>
            {call.duration && (
              <>
                <span>•</span>
                <span className="font-mono">{call.duration}</span>
              </>
            )}
            <span className="text-muted-foreground/70 hidden sm:inline">
              •{' '}
              {isColonyCall
                ? t('Voice Channel {{name}}', { name: colonyName })
                : t('Panggilan Suara Teman')}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          onClick={() => {
            if (isColonyCall) {
              onStartCall(
                {
                  id: call.peerId,
                  name: displayName,
                  avatar: avatarUrl,
                } as any,
                call.isVideo
              );
            } else {
              onStartCall(
                (friendMatch || {
                  id: call.peerId,
                  name: displayName,
                  avatar: avatarUrl,
                }) as any,
                call.isVideo
              );
            }
          }}
          className="h-8 gap-1.5 text-xs font-bold cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs transition-all"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('Panggil Balik')}</span>
        </Button>
        {onDeleteCall && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDeleteCall(call.id)}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            title={t('Hapus riwayat panggilan')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
