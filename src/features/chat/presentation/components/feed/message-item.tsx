import { useState, useMemo } from 'react';
import { openUserProfilePopup } from '@/shared/contracts/profile/profile-constants';
import {
  usePermissionsSettings,
  usePrivacySettings,
  resolveSafeDmTextWarning,
} from '@/features/user-settings/lib/permissions-evaluator';
import { cn } from '@/shared/utils/index';
import { getAppVisualInfo } from '@/features/chat/presentation/components/feed/app-visual';
import { MessageActionBar } from '@/features/chat/presentation/components/feed/message-action-bar';
import { DiscordPollCard } from '@/features/chat/presentation/components/feed/discord-poll-card';
import {
  MessageCommandSpine,
  MessageHeader,
  MessageReplyQuote,
  MessageSenderAvatar,
} from '@/features/chat/presentation/components/feed/message-item-meta';
import { MessageContentBlock } from '@/features/chat/presentation/components/feed/message-item-content';
import { MessageAttachments } from '@/features/chat/presentation/components/feed/message-item-attachments';
import { MessageReactions, MessageReportDialog } from '@/features/chat/presentation/components/feed/message-item-extras';
import type { MessageItemProps } from '@/features/chat/presentation/components/feed/message-item-props';
import { useMessageItemPoll } from '@/features/chat/presentation/components/feed/use-message-item-poll';
import { useMessageItemReplyAvatar } from '@/features/chat/presentation/components/feed/use-message-item-reply-avatar';

export function MessageItem({
  msg,
  currentUser,
  activeChannel,
  activeColony,
  friendsList = [],
  claimedGifts,
  setClaimedGifts,
  onToggleReaction,
  onTogglePin,
  onReply,
  onStartThread,
  onEditMessage,
  onDeleteMessage,
  onJoinActivity,
  onJumpToMessage,
  activeActivityAppId,
  activeCallChannelId,
  members = [],
  allMessages = [],
  translationEntry,
  isTranslating = false,
  onTranslateMessage,
  onHideTranslation,
  t,
}: MessageItemProps) {
  const perms = usePermissionsSettings();
  const privacy = usePrivacySettings();
  const [revealSafeDmText, setRevealSafeDmText] = useState(false);
  const [hasWavedWelcome, setHasWavedWelcome] = useState(false);
  const [isSendingWelcomeWave, setIsSendingWelcomeWave] = useState(false);
  const [isDeleteMenuOpen, setIsDeleteMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(msg.content);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState(() => t('Spam atau penipuan / phishing'));
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const isOwnMessage = Boolean(
    currentUser &&
      ((currentUser.id && msg.senderId === currentUser.id) ||
        (currentUser.email &&
          msg.senderEmail &&
          msg.senderEmail.toLowerCase() === currentUser.email.toLowerCase())),
  );
  const isDmMsg = Boolean(
    activeChannel?.isDirectMessage ||
      activeChannel?.category === 'DIRECT MESSAGES' ||
      /^(dm[-_]|gdm[-_])/i.test(String(activeChannel?.id || '')),
  );
  const isFriendSender = useMemo(() => {
    if (isOwnMessage) return true;
    return friendsList.some(
      (f) =>
        f?.id === msg.senderId ||
        (msg.senderEmail && f?.email && String(f.email).toLowerCase() === msg.senderEmail.toLowerCase()),
    );
  }, [isOwnMessage, friendsList, msg.senderId, msg.senderEmail]);
  const safeDmTextWarning = useMemo(
    () =>
      resolveSafeDmTextWarning({
        message: msg,
        isDm: isDmMsg,
        isFriendSender,
        isOwnMessage,
        safeDirectMessaging: privacy.safeDirectMessaging,
      }),
    [msg, isDmMsg, isFriendSender, isOwnMessage, privacy.safeDirectMessaging],
  );
  const activityAtt = msg.attachments?.find((a) => a.type === 'activity');
  const act = activityAtt?.activityData;
  const actInfo = useMemo(() => (act ? getAppVisualInfo(act.appId, act.icon || act.name) : null), [act]);

  const { currentPoll, setCurrentPoll } = useMessageItemPoll({ msg, t });

  const replyAvatar = useMessageItemReplyAvatar({ msg, currentUser, members, allMessages });

  const canOpenSenderProfile = Boolean(
    msg.senderId && msg.senderId !== 'atlas_agent' && msg.senderId !== 'system',
  );

  const handleOpenSenderProfile = () => {
    if (!canOpenSenderProfile || !msg.senderId) return;
    const matchedMember = members?.find((m) => String(m.id) === String(msg.senderId));
    openUserProfilePopup({
      userId: msg.senderId,
      member: matchedMember || {
        id: msg.senderId,
        name: msg.senderName,
        username: (msg as any).senderUsername,
        avatar: msg.senderAvatar,
        email: msg.senderEmail,
        role: msg.senderRole,
        displayNameStyle: (msg as any).senderDisplayNameStyle,
      },
      anchor: 'center',
      source: 'chat',
    });
  };
  return (
    <div className="flex flex-col">
      <MessageReplyQuote
        msg={msg}
        replyAvatar={replyAvatar}
        currentUser={currentUser}
        members={members}
        onJumpToMessage={onJumpToMessage}
        t={t}
      />

      {act && actInfo && (
        <MessageCommandSpine
          msg={msg}
          act={act}
          actInfo={actInfo}
          onJumpToMessage={onJumpToMessage}
          t={t}
        />
      )}

      <div
        id={`msg-${msg.id}`}
        className={cn(
          'group relative flex gap-3 px-2 py-1.5 -mx-2 rounded-lg hover:bg-muted/40 transition-colors',
          msg.isPinned && 'border-l-2 border-primary bg-primary/5',
        )}
      >
        <MessageSenderAvatar
          msg={msg}
          act={act}
          actInfo={actInfo}
          canOpenSenderProfile={canOpenSenderProfile}
          onOpenSenderProfile={handleOpenSenderProfile}
          t={t}
        />

        <div className="flex-1 min-w-0">
          <MessageHeader
            msg={msg}
            act={act}
            canOpenSenderProfile={canOpenSenderProfile}
            onOpenSenderProfile={handleOpenSenderProfile}
            t={t}
          />

          <MessageContentBlock
            msg={msg}
            isEditing={isEditing}
            editDraft={editDraft}
            setEditDraft={setEditDraft}
            setIsEditing={setIsEditing}
            onEditMessage={onEditMessage}
            currentPoll={currentPoll}
            safeDmTextWarning={safeDmTextWarning}
            revealSafeDmText={revealSafeDmText}
            setRevealSafeDmText={setRevealSafeDmText}
            onTranslateMessage={onTranslateMessage}
            isTranslating={isTranslating}
            translationEntry={translationEntry}
            onHideTranslation={onHideTranslation}
            isOwnMessage={isOwnMessage}
            activeColony={activeColony}
            t={t}
          />

          {currentPoll && (
            <DiscordPollCard
              messageId={msg.id}
              channelId={msg.channelId}
              poll={currentPoll}
              currentUser={currentUser}
              onUpdatePoll={(updated) => setCurrentPoll(updated)}
              t={t}
            />
          )}

          <MessageAttachments
            msg={msg}
            t={t}
            hasWavedWelcome={hasWavedWelcome}
            setHasWavedWelcome={setHasWavedWelcome}
            isSendingWelcomeWave={isSendingWelcomeWave}
            setIsSendingWelcomeWave={setIsSendingWelcomeWave}
            currentUser={currentUser}
            activeActivityAppId={activeActivityAppId}
            activeCallChannelId={activeCallChannelId}
            onJoinActivity={onJoinActivity}
            claimedGifts={claimedGifts}
            setClaimedGifts={setClaimedGifts}
            isOwnMessage={isOwnMessage}
            isDmMsg={isDmMsg}
            isFriendSender={isFriendSender}
            activeColony={activeColony}
            perms={perms}
            privacy={privacy}
          />

          <MessageReactions
            msg={msg}
            currentUser={currentUser}
            onToggleReaction={onToggleReaction}
            t={t}
          />
        </div>

        <MessageActionBar
          msg={msg}
          t={t}
          isOwnMessage={isOwnMessage}
          isDeleteMenuOpen={isDeleteMenuOpen}
          setIsDeleteMenuOpen={setIsDeleteMenuOpen}
          onToggleReaction={onToggleReaction}
          onReply={onReply}
          onEditMessage={onEditMessage}
          currentPoll={currentPoll}
          activityAtt={activityAtt}
          onStartEdit={(content) => {
            setEditDraft(content);
            setIsEditing(true);
          }}
          onTogglePin={onTogglePin}
          onTranslateMessage={onTranslateMessage}
          isTranslating={isTranslating}
          translationEntry={translationEntry}
          onStartThread={onStartThread}
          onReport={(reason) => {
            setReportReason(reason);
            setIsReportDialogOpen(true);
          }}
          currentUser={currentUser}
          onDeleteMessage={onDeleteMessage}
        />
      </div>

      <MessageReportDialog
        msg={msg}
        activeColony={activeColony}
        t={t}
        isReportDialogOpen={isReportDialogOpen}
        setIsReportDialogOpen={setIsReportDialogOpen}
        reportReason={reportReason}
        setReportReason={setReportReason}
        isSubmittingReport={isSubmittingReport}
        setIsSubmittingReport={setIsSubmittingReport}
      />
    </div>
  );
}

export type { MessageItemProps } from '@/features/chat/presentation/components/feed/message-item-props';
