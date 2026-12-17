import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import { hasSuperReactionAccess } from '@/shared/contracts/billing/plan-entitlements';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';

export function useMessageCrud(options: UseMessageActionsOptions) {
  const { currentUser, activeChannel, messagesMap, setMessagesMap, setPinnedMessages, setIsPinnedPopoverOpen, setAuthFeatureInfo, setIsAuthRequiredOpen, t } = options;

  const { mutateAsync: editMessageAsync } = useMutation({
    mutationFn: (params: { msgId: string; content: string; channelId: string }) =>
      messageApi.editMessage(params.msgId, params.content, params.channelId),
  });
  const editMessage = (msgId: string, content: string, channelId: string) =>
    editMessageAsync({ msgId, content, channelId });

  const { mutateAsync: deleteMessageAsync } = useMutation({
    mutationFn: (params: { msgId: string; scope: 'me' | 'everyone' }) =>
      messageApi.deleteMessage(params.msgId, params.scope),
  });
  const deleteMessage = (msgId: string, scope: 'me' | 'everyone') =>
    deleteMessageAsync({ msgId, scope });

  const { mutateAsync: toggleReactionAsync } = useMutation({
    mutationFn: (params: { msgId: string; emoji: string; userId: any; isSuper: boolean }) =>
      messageApi.toggleReaction(params.msgId, params.emoji, params.userId, params.isSuper),
  });
  const toggleReaction = (msgId: string, emoji: string, userId: any, isSuper: boolean) =>
    toggleReactionAsync({ msgId, emoji, userId, isSuper });

  const { mutateAsync: togglePinAsync } = useMutation({
    mutationFn: (params: { msgId: string; channelId: string; userName: string }) =>
      messageApi.togglePinMessage(params.msgId, params.channelId, params.userName),
  });
  const togglePinMessage = (msgId: string, channelId: string, userName: string) =>
    togglePinAsync({ msgId, channelId, userName });

  // Edit message (Message CRUD)
  const handleEditMessage = async (msgId: string, newContent: string) => {
    if (!activeChannel) return;
    const trimmed = newContent.trim();
    if (!trimmed) return;
    const prevSnapshot = messagesMap[activeChannel.id] || [];
    const editedAt = new Date().toISOString();
    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      return {
        ...prev,
        [activeChannel.id]: list.map((m) =>
          m.id === msgId ? { ...m, content: trimmed, editedAt } : m,
        ),
      };
    });
    try {
      await editMessage(msgId, trimmed, activeChannel.id);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      toast.error(err?.message || t('Gagal mengedit pesan.'));
    }
  };

  // Delete message (Message CRUD)
  const handleDeleteMessage = async (msgId: string, scope: 'me' | 'everyone' = 'everyone') => {
    if (!activeChannel) return;
    const prevSnapshot = messagesMap[activeChannel.id] || [];
    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      return {
        ...prev,
        [activeChannel.id]: list.filter((m) => m.id !== msgId),
      };
    });
    try {
      await deleteMessage(msgId, scope);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      toast.error(err?.message || t('Gagal menghapus pesan.'));
    }
  };

  // Toggle reaction
  const handleToggleReaction = async (
    msgId: string,
    emoji: string,
    opts?: { isSuper?: boolean },
  ) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Reaksi Pesan'),
        desc: t('Masuk ke Anticeil untuk memberikan reaksi emoji pada pesan.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    const isSuper = Boolean(opts?.isSuper);
    if (isSuper && !hasSuperReactionAccess()) {
      toast.info(t('Super Reactions tersedia untuk pelanggan Pollen, Nectar, dan Royal.'));
      window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
      return;
    }
    if (!activeChannel) return;
    const currentUserId = currentUser?.id || 'me';
    const prevSnapshot = messagesMap[activeChannel.id] || [];

    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      const updatedList = list.map((msg) => {
        if (msg.id !== msgId) return msg;
        if (isSuper) {
          const superReactions = { ...(msg.superReactions || {}) };
          const userList = superReactions[emoji] || [];
          if (userList.includes(currentUserId)) {
            superReactions[emoji] = userList.filter((id) => id !== currentUserId);
            if (superReactions[emoji].length === 0) delete superReactions[emoji];
          } else {
            superReactions[emoji] = [...userList, currentUserId];
          }
          return { ...msg, superReactions };
        }
        const reactions = { ...(msg.reactions || {}) };
        const userList = reactions[emoji] || [];
        if (userList.includes(currentUserId)) {
          reactions[emoji] = userList.filter((id) => id !== currentUserId);
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...userList, currentUserId];
        }
        return { ...msg, reactions };
      });
      return {
        ...prev,
        [activeChannel.id]: updatedList,
      };
    });

    try {
      await toggleReaction(msgId, emoji, currentUserId, isSuper);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      if (err?.message) toast.error(err.message);
    }
  };

  // Toggle Pin Message Handler
  const handleTogglePin = async (msgId: string) => {
    if (!activeChannel) return;
    try {
      const updated = await togglePinMessage(
        msgId,
        activeChannel.id,
        currentUser?.firstName || currentUser?.email || 'You',
      );

      // Update message in messagesMap
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        return {
          ...prev,
          [activeChannel.id]: list.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  isPinned: updated.isPinned,
                  pinnedAt: updated.pinnedAt,
                  pinnedBy: updated.pinnedBy,
                }
              : m,
          ),
        };
      });

      // Update pinnedMessages list
      setPinnedMessages((prev) => {
        if (updated.isPinned) {
          const target = (messagesMap[activeChannel.id] || []).find((m) => m.id === msgId);
          if (target) {
            return [
              {
                ...target,
                isPinned: true,
                pinnedAt: updated.pinnedAt,
                pinnedBy: updated.pinnedBy,
              },
              ...prev.filter((m) => m.id !== msgId),
            ];
          }
          return prev;
        } else {
          return prev.filter((m) => m.id !== msgId);
        }
      });

      if (updated.isPinned) {
        toast.success(t('Pesan disematkan ke saluran ini 📌'));
      } else {
        toast.info(t('Pesan dilepas dari sematan saluran'));
      }
    } catch (err) {
      console.error('Failed to toggle pin', err);
      toast.error(t('Gagal mengubah status sematan pesan'));
    }
  };

  // Jump to Message in chat
  const handleJumpToMessage = (msgId: string) => {
    setIsPinnedPopoverOpen(false);
    const el = document.getElementById(`msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('bg-primary/20', 'transition-colors', 'duration-500');
      setTimeout(() => {
        el.classList.remove('bg-primary/20');
      }, 2500);
    } else {
      toast.info('Pesan berada di riwayat percakapan sebelumnya');
    }
  };

  return { handleEditMessage, handleDeleteMessage, handleToggleReaction, handleTogglePin, handleJumpToMessage };
}
