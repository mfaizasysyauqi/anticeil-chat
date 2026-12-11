import React, { useState, useEffect, useMemo } from 'react';
import { openUserProfilePopup } from '@/features/profile/data/profile-constants';
import type { MessageTranslationViewState } from '../../hooks/use-chat-translations';
import {
  usePermissionsSettings,
  usePrivacySettings,
  resolveSafeDmTextWarning,
} from '@/features/user-settings/lib/permissions-evaluator';
import { cn } from '@/shared/utils';
import { getAppVisualInfo } from './app-visual';
import { MessageActionBar } from './message-action-bar';
import { DiscordPollCard } from './discord-poll-card';
import type { ColonyChannel, ColonyMessage, DiscordPollData } from '@/chat/chat-types';
import {
  MessageCommandSpine,
  MessageHeader,
  MessageReplyQuote,
  MessageSenderAvatar,
} from './message-item-meta';
import { MessageContentBlock } from './message-item-content';
import { MessageAttachments } from './message-item-attachments';
import { MessageReactions, MessageReportDialog } from './message-item-extras';

export interface MessageItemProps {
  msg: ColonyMessage;
  currentUser: any;
  activeChannel: ColonyChannel | null;
  activeColony?: any;
  friendsList?: any[];
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onToggleReaction: (messageId: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  onTogglePin: (messageId: string) => void;
  onReply?: (message: ColonyMessage) => void;
  onStartThread: (initialName: string, initialContent: string) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string, scope?: 'me' | 'everyone') => void;
  onJoinActivity?: (appId: string, channelId?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  activeActivityAppId?: string | null;
  activeCallChannelId?: string | null;
  members?: any[];
  allMessages?: ColonyMessage[];
  translationEntry?: MessageTranslationViewState;
  isTranslating?: boolean;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  onHideTranslation?: (messageId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}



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

  const pollData = useMemo<DiscordPollData | null>(() => {
    if (msg.poll) return msg.poll;
    const pollAtt = msg.attachments?.find((a) => a.type === 'poll' && a.pollData);
    if (pollAtt?.pollData) return pollAtt.pollData;

    if (msg.content && msg.content.includes('POLL:')) {
      const lines = msg.content.split('\n').map((l) => l.trim()).filter(Boolean);
      const qLine = lines.find((l) => l.includes('POLL:'));
      if (qLine) {
        const qMatch = qLine.match(/📊?\s*\*\*?POLL:\s*(.*?)\*\*?/i);
        const question = qMatch ? qMatch[1].trim() : t('Jajak Pendapat');
        const answerLines = lines.filter((l) => /^[0-9️⃣🔟▫️]+\s+/.test(l));
        if (answerLines.length >= 2) {
          const answers = answerLines.map((l, i) => {
            const clean = l.replace(/^[0-9️⃣🔟▫️]+\s+/, '').trim();
            return { id: i + 1, text: clean, votes: [] };
          });
          return {
            question,
            answers,
            allowMultiselect: false,
            durationHours: 24,
          };
        }
      }
    }
    return null;
  }, [msg.poll, msg.attachments, msg.content]);

  const [currentPoll, setCurrentPoll] = useState<DiscordPollData | null>(pollData);

  useEffect(() => {
    setCurrentPoll(pollData);
  }, [pollData]);

  const replyAvatar = useMemo(() => {
    if (!msg.replyTo) return null;
    if (msg.replyTo.senderAvatar) return msg.replyTo.senderAvatar;

    if (msg.replyTo.senderId === currentUser?.id) {
      return currentUser?.imageUrl || currentUser?.avatarUrl || null;
    }

    if (
      msg.replyTo.senderId === 'atlas_agent' ||
      msg.replyTo.senderName?.toLowerCase().includes('atlas')
    ) {
      return '/atlas-head.png';
    }

    const foundMember = members?.find(
      (m) =>
        m.id === msg.replyTo?.senderId ||
        (m.username && msg.replyTo?.senderUsername && m.username.replace(/^@/, '').toLowerCase() === msg.replyTo.senderUsername.replace(/^@/, '').toLowerCase()) ||
        m.name === msg.replyTo?.senderName
    );
    if (foundMember) {
      return foundMember.avatar || foundMember.imageUrl || foundMember.avatarUrl || null;
    }

    if (allMessages && allMessages.length > 0) {
      const referencedMsg = allMessages.find((m) => m.id === msg.replyTo?.id);
      if (referencedMsg?.senderAvatar) return referencedMsg.senderAvatar;

      const sameSenderMsg = allMessages.find(
        (m) => m.senderId === msg.replyTo?.senderId && m.senderAvatar
      );
      if (sameSenderMsg?.senderAvatar) return sameSenderMsg.senderAvatar;
    }

    return null;
  }, [msg.replyTo, currentUser, members, allMessages]);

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
