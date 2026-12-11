import type { Dispatch, SetStateAction } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { ColonyMessage } from '@/features/chat/domain/entities/chat-types';
import { resolveMediaFilterDecision } from '@/features/user-settings/lib/permissions-evaluator';
import type { PermissionsSettings, PrivacySettings } from '@/features/user-settings/data/datasources/user-settings-api';
import { ChatAttachmentMedia } from '@/features/chat/presentation/components/feed/chat-attachment-media';
import { GifAttachment, GiftAttachmentCard, StickerAttachment, TemplateAttachmentCard } from '@/features/chat/presentation/components/feed/message-attachment-extras';
import { ActivityInviteCard } from '@/features/chat/presentation/components/feed/activity-invite-card';

type Translator = (key: string, params?: Record<string, any>) => string;

export function MessageAttachments({
  msg,
  t,
  hasWavedWelcome,
  setHasWavedWelcome,
  isSendingWelcomeWave,
  setIsSendingWelcomeWave,
  currentUser,
  activeActivityAppId,
  activeCallChannelId,
  onJoinActivity,
  claimedGifts,
  setClaimedGifts,
  isOwnMessage,
  isDmMsg,
  isFriendSender,
  activeColony,
  perms,
  privacy,
}: {
  msg: ColonyMessage;
  t: Translator;
  hasWavedWelcome: boolean;
  setHasWavedWelcome: (value: boolean) => void;
  isSendingWelcomeWave: boolean;
  setIsSendingWelcomeWave: (value: boolean) => void;
  currentUser: any;
  activeActivityAppId?: string | null;
  activeCallChannelId?: string | null;
  onJoinActivity?: (appId: string, channelId?: string) => void;
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: Dispatch<SetStateAction<Record<string, boolean>>>;
  isOwnMessage: boolean;
  isDmMsg: boolean;
  isFriendSender: boolean;
  activeColony?: any;
  perms: PermissionsSettings;
  privacy: PrivacySettings;
}) {
  if (!msg.attachments || msg.attachments.length === 0) return null;
  return (
    <div className="mt-2 space-y-2">
      {msg.attachments.map((att, attIdx) => {
        if (att.type === 'poll') return null;
        if (att.type === 'system_event' && att.systemData) {
          const sys = att.systemData;
          if (sys.kind === 'welcome' && sys.replyWelcomeSticker !== false) {
            return (
              <div key={attIdx} className="mt-1.5 flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={hasWavedWelcome ? 'secondary' : 'outline'}
                  disabled={hasWavedWelcome || isSendingWelcomeWave}
                  onClick={async () => {
                    if (!currentUser) {
                      toast.info(t('Silakan login untuk membalas pesan sambutan.'));
                      return;
                    }
                    setIsSendingWelcomeWave(true);
                    try {
                      const senderName =
                        `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() ||
                        currentUser.name ||
                        currentUser.email?.split('@')[0] ||
                        'Anggota';
                      await colonyApi.sendMessage(msg.channelId, {
                        content: `Selamat datang, ${sys.targetUserName || 'teman'}! 👋`,
                        senderId: currentUser.id,
                        senderName,
                        senderEmail: currentUser.email,
                        senderAvatar: currentUser.imageUrl,
                        replyTo: {
                          id: msg.id,
                          senderId: msg.senderId,
                          senderName: msg.senderName,
                          content: msg.content,
                        },
                      });
                      setHasWavedWelcome(true);
                      toast.success(t('Lambaian sambutan terkirim!'));
                    } catch {
                      toast.error(t('Gagal mengirim balasan sambutan.'));
                    } finally {
                      setIsSendingWelcomeWave(false);
                    }
                  }}
                  className="h-7 px-3 text-2xs font-semibold gap-1.5 cursor-pointer"
                >
                  <span>👋</span>
                  <span>
                    {hasWavedWelcome
                      ? t('Sudah menyapa!')
                      : t('Lambaikan Selamat Datang')}
                  </span>
                </Button>
              </div>
            );
          }
          if (sys.kind === 'boost') {
            return (
              <div
                key={attIdx}
                className="mt-1.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-accent-pink/30 bg-accent-pink/10 text-xs text-accent-pink-text font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5 text-accent-pink-text shrink-0" />
                <span>
                  {t('Colony Boost Level {{tier}} • {{count}} Total Boost', {
                    tier: Number(sys.boostTier || 0),
                    count: Number(sys.boostsCount || 1),
                  })}
                </span>
              </div>
            );
          }
          if (sys.kind === 'tips' && Array.isArray(sys.tips)) {
            return (
              <div
                key={attIdx}
                className="mt-2 max-w-md rounded-xl border border-border/80 bg-card/80 p-3 space-y-2"
              >
                <div className="text-2xs font-bold uppercase tracking-wider text-primary">
                  {t('Langkah Awal Colony')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {sys.tips.map((tip: any, tidx: number) => (
                    <div
                      key={tip.id || tidx}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border/60 bg-background/60 text-2xs text-foreground/90"
                    >
                      <Check className="w-3 h-3 text-success-text shrink-0" />
                      <span className="truncate">{t(tip.label)}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          }
          return null;
        }
        if (att.type === 'activity' && att.activityData) {
          return (
            <ActivityInviteCard
              key={attIdx}
              att={att}
              t={t}
              activeActivityAppId={activeActivityAppId}
              activeCallChannelId={activeCallChannelId}
              onJoinActivity={onJoinActivity}
            />
          );
        }

        if (att.type === 'template' && att.templateData) {
          return <TemplateAttachmentCard key={attIdx} att={att} t={t} />;
        }

        if (att.type === 'sticker') {
          return <StickerAttachment key={attIdx} att={att} />;
        }

        if (att.type === 'gif') {
          return <GifAttachment key={attIdx} att={att} t={t} />;
        }

        if (att.type === 'gift') {
          return (
            <GiftAttachmentCard
              key={attIdx}
              att={att}
              messageId={msg.id}
              claimed={Boolean(claimedGifts[msg.id] || att.giftData?.claimed)}
              onClaimed={(isClaimed) => setClaimedGifts((prev) => ({ ...prev, [msg.id]: isClaimed }))}
              currentUser={currentUser}
              t={t}
            />
          );
        }

        const decision = isOwnMessage
          ? { sensitivity: null, action: 'show' as const }
          : resolveMediaFilterDecision({
              attachment: att,
              message: msg,
              isDm: isDmMsg,
              isFriendSender,
              isColonyAgeRestricted: Boolean(activeColony?.ageRestricted),
              perms,
              safeDirectMessaging: privacy.safeDirectMessaging,
            });
        return (
          <ChatAttachmentMedia
            key={attIdx}
            att={att}
            t={t}
            filterDecision={decision}
          />
        );
      })}
    </div>
  );
}
