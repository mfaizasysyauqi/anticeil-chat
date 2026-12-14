import { Check, Bot, Sparkles, Pin, Radio } from 'lucide-react';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { RoleBadge } from '@/shared/ui/members/role-badge';
import { cn } from '@/shared/utils/index';
import type { ColonyAttachment, ColonyMessage } from '@/core/types';
import { DecryptedMessageText } from '@/shared/utils/format-message';
import { AppLogo } from '@/shared/ui/app-logo';
import { type AppVisualInfo } from '@/features/chat/presentation/components/feed/app-visual';

type Translator = (key: string, params?: Record<string, any>) => string;

type AntAppData = NonNullable<ColonyAttachment['antappData']>;

export function MessageReplyQuote({
  msg,
  replyAvatar,
  currentUser,
  members,
  onJumpToMessage,
  t,
}: {
  msg: ColonyMessage;
  replyAvatar: string | null;
  currentUser: any;
  members?: any[];
  onJumpToMessage?: (messageId: string) => void;
  t: Translator;
}) {
  if (!msg.replyTo) return null;
  return (
    <div
      onClick={() => msg.replyTo?.id && onJumpToMessage?.(msg.replyTo.id)}
      className="group/reply flex items-center gap-1.5 text-2xs text-muted-foreground mb-1 select-none pl-6 relative cursor-pointer hover:text-foreground transition-colors max-w-full"
      title={t('Klik untuk melompat ke pesan yang dibalas')}
    >
      <div className="absolute left-2.5 top-2 w-3.5 h-3 rounded-tl-md border-t-2 border-l-2 border-muted-foreground/40 pointer-events-none group-hover/reply:border-foreground/60 transition-colors" />
      <CommunityAvatar
        name={msg.replyTo.senderName || t('Pengguna')}
        imageUrl={replyAvatar}
        size={16}
        className="shrink-0"
        showStatus={false}
      />
      <span className="font-semibold text-foreground/90 shrink-0 group-hover/reply:underline">
        @{msg.replyTo.senderUsername?.replace(/^@/, '').trim() ||
          (msg.replyTo as any)?.username?.replace(/^@/, '').trim() ||
          members?.find((m) => m.id === msg.replyTo?.senderId)?.username?.replace(/^@/, '').trim() ||
          (msg.replyTo.senderId === currentUser?.id ? currentUser?.username?.replace(/^@/, '').trim() : null) ||
          msg.replyTo.senderName}
      </span>
      <span className="truncate max-w-[320px] sm:max-w-[480px] md:max-w-[650px] pr-1.5 text-muted-foreground/80 group-hover/reply:text-foreground/90 transition-colors">
        {msg.replyTo.content ? (
          <DecryptedMessageText content={msg.replyTo.content} channelId={msg.channelId} inline />
        ) : (
          t('[Lampiran]')
        )}
      </span>
    </div>
  );
}

export function MessageCommandSpine({
  msg,
  act,
  actInfo,
  onJumpToMessage,
  t,
}: {
  msg: ColonyMessage;
  act: AntAppData;
  actInfo: AppVisualInfo;
  onJumpToMessage?: (messageId: string) => void;
  t: Translator;
}) {
  return (
    <div
      onClick={() => onJumpToMessage?.(msg.id)}
      className="group/cmd flex items-center gap-1.5 text-2xs text-muted-foreground mb-1 select-none pl-6 relative cursor-pointer hover:text-foreground transition-colors"
      title={t('Klik untuk melihat pesan command')}
    >
      <div className="absolute left-2.5 top-2 w-3.5 h-3 rounded-tl-md border-t-2 border-l-2 border-border/80 pointer-events-none group-hover/cmd:border-foreground/60 transition-colors" />
      <AppLogo
        icon={actInfo.icon}
        logoUrl={actInfo.logoUrl}
        title={act.name || actInfo.name}
        iconColor={actInfo.iconColor}
        className="size-4 rounded-full shadow-2xs"
        borderClassName="border"
        paddingClassName={actInfo.logoUrl ? 'p-0' : 'p-0.5'}
      />
      <span className="bg-primary text-primary-foreground text-3xs font-bold px-1 py-0.2 rounded-[3px] flex items-center gap-0.5 leading-none shadow-2xs">
        <Check className="size-2 stroke-[3]" />
        <span>{t('APP')}</span>
      </span>
      <span className="font-semibold text-foreground/90 group-hover/cmd:underline">
        {act.name}
      </span>
      <span className="font-semibold text-primary group-hover/cmd:underline flex items-center gap-1">
        <svg className="size-3 fill-current shrink-0" viewBox="0 0 24 24">
          <path d="M7 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm-10 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />
        </svg>
        {t('Launch')}
      </span>
    </div>
  );
}

export function MessageSenderAvatar({
  msg,
  act,
  actInfo,
  canOpenSenderProfile,
  onOpenSenderProfile,
  t,
}: {
  msg: ColonyMessage;
  act?: AntAppData;
  actInfo?: AppVisualInfo | null;
  canOpenSenderProfile: boolean;
  onOpenSenderProfile: () => void;
  t: Translator;
}) {
  if (act && actInfo) {
    return (
      <div className="shrink-0 mt-0.5" title={act.name}>
        <AppLogo
          icon={actInfo.icon}
          logoUrl={actInfo.logoUrl}
          title={act.name || actInfo.name}
          iconColor={actInfo.iconColor}
          className="w-[38px] h-[38px] rounded-full shadow-md"
          borderClassName="border"
          paddingClassName={actInfo.logoUrl ? 'p-0' : 'p-2'}
        />
      </div>
    );
  }
  if (canOpenSenderProfile) {
    return (
      <button
        type="button"
        onClick={onOpenSenderProfile}
        className="shrink-0 mt-0.5 rounded-full cursor-pointer text-left focus:outline-hidden"
        title={t('Lihat Profil Pengguna')}
      >
        <CommunityAvatar
          name={msg.senderName}
          email={msg.senderEmail}
          imageUrl={msg.senderAvatar}
          size={38}
        />
      </button>
    );
  }
  return (
    <CommunityAvatar
      name={msg.senderName}
      email={msg.senderEmail}
      imageUrl={msg.senderAvatar}
      size={38}
      className="shrink-0 mt-0.5"
    />
  );
}

export function MessageHeader({
  msg,
  act,
  canOpenSenderProfile,
  onOpenSenderProfile,
  t,
}: {
  msg: ColonyMessage;
  act?: AntAppData;
  canOpenSenderProfile: boolean;
  onOpenSenderProfile: () => void;
  t: Translator;
}) {
  return (
    <div className="flex items-center gap-2 mb-0.5">
      {act ? (
        <span className="text-xs font-semibold text-foreground hover:underline cursor-pointer">
          {act.name}
        </span>
      ) : canOpenSenderProfile ? (
        <button
          type="button"
          onClick={onOpenSenderProfile}
          className="text-left cursor-pointer focus:outline-hidden"
        >
          <DisplayNameText
            name={msg.senderName}
            userId={msg.senderId}
            displayNameStyle={(msg as any).senderDisplayNameStyle}
            className="text-xs font-semibold text-foreground hover:underline cursor-pointer"
          />
        </button>
      ) : (
        <DisplayNameText
          name={msg.senderName}
          userId={msg.senderId}
          displayNameStyle={(msg as any).senderDisplayNameStyle}
          className="text-xs font-semibold text-foreground"
        />
      )}
      {msg.senderId === 'atlas_agent' ? (
        <span className="bg-info/20 text-info-text border border-info/30 text-3xs font-bold px-1.5 py-0.5 rounded-chip flex items-center gap-1 leading-none shadow-xs label-caps">
          <Bot className="size-2.5" />
          <span>{t('AI AGENT')}</span>
        </span>
      ) : msg.senderId === 'system' || msg.senderRole === 'system' ? (
        <span className="bg-success/15 text-success-text border border-success/30 text-3xs font-bold px-1.5 py-0.5 rounded-chip flex items-center gap-1 leading-none shadow-xs label-caps">
          <Sparkles className="size-2.5" />
          <span>{t('SYSTEM')}</span>
        </span>
      ) : act ? (
        <span className="bg-primary text-primary-foreground text-3xs font-bold px-1.5 py-0.5 rounded-chip flex items-center gap-0.5 leading-none shadow-xs">
          <Check className="size-2.5 stroke-[3]" />
          <span>{t('APP')}</span>
        </span>
      ) : (
        <RoleBadge role={msg.senderRole} />
      )}
      {msg.isPinned && (
        <span className="inline-flex items-center gap-1 text-xss text-primary font-semibold bg-primary/10 px-1.5 py-0.5 rounded">
          <Pin className="size-2.5" /> {t('Tersemat')}
        </span>
      )}
      {msg.crosspostSource && (
        <span
          className="inline-flex items-center gap-1 text-xss text-info-text font-semibold bg-info/10 border border-info/20 px-1.5 py-0.5 rounded"
          title={t('Cross-post otomatis dari {{colony}} #{{channel}}', {
            colony: msg.crosspostSource.sourceColonyName,
            channel: msg.crosspostSource.sourceChannelName,
          })}
        >
          <Radio className="size-2.5" />
          <span>
            {t('Diikuti dari #{{channel}} • {{colony}}', {
              channel: msg.crosspostSource.sourceChannelName,
              colony: msg.crosspostSource.sourceColonyName,
            })}
          </span>
        </span>
      )}
      <span className="text-xss text-muted-foreground">
        {new Date(msg.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </span>
    </div>
  );
}
