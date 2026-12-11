import { X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { DecryptedMessageText } from '@/features/chat/utils/format-message';
import type { ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface ReplyTarget {
  id: string;
  senderName: string;
  content: string;
  senderId?: string;
  senderUsername?: string;
}

interface ChatInputReplyBannerProps {
  replyingTo: ReplyTarget;
  members: ColonyMember[];
  activeChannel: ColonyChannel | null;
  onCancelReply?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
  tx: (key: string, params?: Record<string, any>) => string;
}

function resolveReplyUsername({
  replyingTo,
  members,
}: {
  replyingTo: ReplyTarget;
  members: ColonyMember[];
}): string {
  const explicit = (replyingTo as any)?.senderUsername?.replace(/^@/, '').trim();
  if (explicit) return explicit;
  const member = members.find(
    (m) =>
      (replyingTo.senderId && m.id === replyingTo.senderId) || m.name === replyingTo.senderName,
  );
  return member?.username?.replace(/^@/, '').trim() || member?.email?.split('@')[0]?.trim() || replyingTo.senderName;
}

function resolveReplyContent({
  replyingTo,
  activeChannel,
  t,
  tx,
}: {
  replyingTo: ReplyTarget;
  activeChannel: ColonyChannel | null;
  t: ChatInputReplyBannerProps['t'];
  tx: ChatInputReplyBannerProps['tx'];
}): React.ReactNode {
  if (replyingTo.content) {
    return (
      <DecryptedMessageText
        content={replyingTo.content}
        channelId={(replyingTo as any)?.channelId || activeChannel?.id}
        inline
      />
    );
  }
  const attachments = (replyingTo as any).attachments;
  if (!attachments || attachments.length === 0) return t('[Pesan]');
  const att = attachments[0];
  if (att.type === 'activity' || att.activityData) {
    return tx('[Aktivitas: {{name}}]', { name: att.activityData?.name || t('Aplikasi') });
  }
  if (att.type === 'image') return t('[Gambar]');
  if (att.type === 'video') return t('[Video]');
  if (att.type === 'voice-note' || att.type === 'audio') return t('[Pesan Suara]');
  if (att.type === 'poll' || att.pollData) {
    return tx('[Polling: {{question}}]', { question: att.pollData?.question || t('Polling') });
  }
  if (att.type === 'template' || att.templateData) {
    return tx('[Template: {{name}}]', { name: att.templateData?.name || t('Alur') });
  }
  return tx('[Lampiran: {{name}}]', { name: att.name || t('File') });
}

export function ChatInputReplyBanner({
  replyingTo,
  members,
  activeChannel,
  onCancelReply,
  t,
  tx,
}: ChatInputReplyBannerProps) {
  const username = resolveReplyUsername({ replyingTo, members });
  const content = resolveReplyContent({ replyingTo, activeChannel, t, tx });

  return (
    <div className="px-3 py-1.5 rounded-[12px] bg-popover border border-border/80 shadow-lg flex items-center justify-between text-xs animate-in slide-in-from-bottom-1 select-none">
      <div className="flex items-center gap-2 min-w-0 pr-2">
        <span className="text-muted-foreground shrink-0">
          {t('Membalas')} <span className="font-semibold text-primary">@{username}</span>:
        </span>
        <span className="truncate max-w-[280px] sm:max-w-[480px] md:max-w-[650px] pr-1.5 text-foreground/90 inline-block">
          {content}
        </span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={onCancelReply}
        className="h-5 w-5 text-muted-foreground hover:text-foreground cursor-pointer rounded-full"
        title={t('Batalkan Balasan')}
      >
        <X className="w-3 h-3" />
      </Button>
    </div>
  );
}

export type { ChatInputReplyBannerProps, ReplyTarget };
