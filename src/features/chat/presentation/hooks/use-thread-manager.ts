import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { threadsApi as threadApi } from '@/shared/api/threads/threads-repository';;
import type {
  ColonyChannel,
  ColonyThread,
  ColonyMessage,
} from '@/core/types';

export interface UseThreadManagerOptions {
  activeChannel: ColonyChannel | null;
  activeChannelId?: string;
  currentUser: any;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useThreadManager({
  activeChannel,
  activeChannelId: _activeChannelId,
  currentUser,
  t,
}: UseThreadManagerOptions) {
  // ── Discord Threads ───────────────────────────────────
  const [isThreadsPopoverOpen, setIsThreadsPopoverOpen] = useState(false);
  const [channelThreads, setChannelThreads] = useState<ColonyThread[]>([]);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [isCreateThreadModalOpen, setIsCreateThreadModalOpen] = useState(false);
  const [newThreadName, setNewThreadName] = useState('');
  const [newThreadInitialMsg, setNewThreadInitialMsg] = useState('');
  const [isSubmittingThread, setIsSubmittingThread] = useState(false);
  const [activeThread, setActiveThread] = useState<ColonyThread | null>(null);
  const [threadInputText, setThreadInputText] = useState('');
  const [isThreadDrawerOpen, setIsThreadDrawerOpen] = useState(false);
  const queryClient = useQueryClient();
  const threadMessagesKey = ['thread-messages', activeThread?.id ?? ''] as const;

  const threadMessagesQuery = useQuery({
    queryKey: threadMessagesKey,
    queryFn: async (): Promise<ColonyMessage[]> => {
      const msgs = await threadApi.getThreadMessages(activeThread?.id as string);
      return Array.isArray(msgs) ? msgs : [];
    },
    enabled: Boolean(activeThread?.id),
    staleTime: 0,
  });

  const threadMessages = threadMessagesQuery.data ?? [];

  const setThreadMessages = (
    updater: ColonyMessage[] | ((prev: ColonyMessage[]) => ColonyMessage[]),
  ): void => {
    queryClient.setQueryData<ColonyMessage[]>(threadMessagesKey, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  // Forum Channel states
  const [forumSearchQuery, setForumSearchQuery] = useState('');
  const [forumSort, setForumSort] = useState<'newest' | 'active'>('newest');
  const [isForumComposerOpen, setIsForumComposerOpen] = useState(false);
  const [forumNewTitle, setForumNewTitle] = useState('');
  const [forumNewMessage, setForumNewMessage] = useState('');
  const [isSubmittingForumPost, setIsSubmittingForumPost] = useState(false);
  const [threadsMap, setThreadsMap] = useState<Record<string, ColonyThread[]>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onThreadCreated = (e: Event) => {
      const thread = (e as CustomEvent<ColonyThread>).detail;
      if (!thread?.id || !activeChannel?.id) return;
      if (thread.channelId && thread.channelId !== activeChannel.id) return;
      setThreadsMap((prev) => ({
        ...prev,
        [activeChannel.id]: [
          thread,
          ...(prev[activeChannel.id] || []).filter((item) => item.id !== thread.id),
        ],
      }));
      setChannelThreads((prev) => [thread, ...prev.filter((item) => item.id !== thread.id)]);
    };
    const onThreadMessage = (e: Event) => {
      const msg = (e as CustomEvent<ColonyMessage>).detail;
      if (!msg?.threadId || !msg.id) return;
      setThreadMessages((prev) => {
        if (msg.threadId !== activeThread?.id) return prev;
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (String(msg.senderId) === String(currentUser?.id)) return;
      const bump = (thread: ColonyThread) =>
        thread.id === msg.threadId
          ? {
              ...thread,
              messageCount: (thread.messageCount || 0) + 1,
              lastMessageAt: msg.createdAt,
            }
          : thread;
      setChannelThreads((prev) => prev.map(bump));
      setThreadsMap((prev) => {
        let changed = false;
        const next: Record<string, ColonyThread[]> = {};
        for (const [channelId, threads] of Object.entries(prev)) {
          if (!threads.some((thread) => thread.id === msg.threadId)) {
            next[channelId] = threads;
            continue;
          }
          changed = true;
          next[channelId] = threads.map(bump);
        }
        return changed ? next : prev;
      });
    };
    window.addEventListener('anticeil_thread_created', onThreadCreated);
    window.addEventListener('anticeil_thread_message_created', onThreadMessage);
    return () => {
      window.removeEventListener('anticeil_thread_created', onThreadCreated);
      window.removeEventListener('anticeil_thread_message_created', onThreadMessage);
    };
  }, [activeChannel?.id, activeThread?.id, currentUser?.id]);

  // Thread Handlers
  const handleCreateThread = async (name: string, initialMessage?: string) => {
    if (!activeChannel) return;
    try {
      const created = await threadApi.createThread(activeChannel.id, {
        name,
        creatorName: currentUser?.firstName || currentUser?.email || 'You',
        creatorAvatar: currentUser?.imageUrl ?? null,
        initialMessage,
      });

      setChannelThreads((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
      setActiveThread(created);
      setIsThreadDrawerOpen(true);
      setIsCreateThreadModalOpen(false);
      setIsThreadsPopoverOpen(false);
      toast.success(t('Thread #{{name}} berhasil dibuat! 🧵', { name: created.name }));
    } catch (err) {
      console.error('Failed to create thread', err);
      toast.error(t('Gagal membuat thread'));
      throw err;
    }
  };

  const handleSendThreadMessage = async (contentOrEvent?: string | React.FormEvent) => {
    if (contentOrEvent && typeof contentOrEvent !== 'string') {
      contentOrEvent.preventDefault();
    }
    const content = typeof contentOrEvent === 'string' ? contentOrEvent : threadInputText.trim();
    if (!content || !activeThread || !activeChannel) return;
    if (typeof contentOrEvent !== 'string') {
      setThreadInputText('');
    }
    const newMsg: ColonyMessage = {
      id: `msg_th_${Date.now()}`,
      channelId: activeChannel.id,
      threadId: activeThread.id,
      senderId: currentUser?.id || 'me',
      senderName: currentUser?.firstName || currentUser?.email || 'You',
      senderEmail: currentUser?.email || '',
      senderAvatar: currentUser?.imageUrl ?? null,
      senderRole: 'member',
      content,
      createdAt: new Date().toISOString(),
    };

    setThreadMessages((prev) => [...prev, newMsg]);

    try {
      const res = await threadApi.sendThreadMessage(activeThread.id, activeChannel.id, {
        content,
        senderName: currentUser?.firstName || currentUser?.email || 'You',
        senderAvatar: currentUser?.imageUrl ?? null,
      });
      if (res && res.id) {
        setThreadMessages((prev) => {
          const seen = new Set<string>();
          return prev
            .map((m) => (m.id === newMsg.id ? res : m))
            .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
        });
        setActiveThread((prev) =>
          prev
            ? {
                ...prev,
                messageCount: (prev.messageCount || 0) + 1,
                lastMessageAt: new Date().toISOString(),
              }
            : null,
        );
        setChannelThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  messageCount: (t.messageCount || 0) + 1,
                  lastMessageAt: new Date().toISOString(),
                }
              : t,
          ),
        );
      }
    } catch (err) {
      console.error('Failed to send thread message', err);
      setThreadMessages((prev) => prev.filter((m) => m.id !== newMsg.id));
      if (typeof contentOrEvent !== 'string') {
        setThreadInputText(content);
      }
      toast.error(t('Gagal mengirim pesan thread'));
    }
  };

  // Forum Channel Create Post Handler
  const handleCreateForumPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !forumNewTitle.trim()) return;
    setIsSubmittingForumPost(true);
    try {
      const created = await threadApi.createThread(activeChannel.id, {
        name: forumNewTitle.trim(),
        creatorName: currentUser?.firstName || currentUser?.email || 'You',
        creatorAvatar: currentUser?.imageUrl ?? null,
        initialMessage: forumNewMessage.trim() || undefined,
      });
      if (created) {
        setChannelThreads((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
        setThreadsMap((prev) => ({
          ...prev,
          [activeChannel.id]: [
            created,
            ...(prev[activeChannel.id] || []).filter((t) => t.id !== created.id),
          ],
        }));
        setActiveThread(created);
        setIsForumComposerOpen(false);
        setForumNewTitle('');
        setForumNewMessage('');
        toast.success(t('Post "{{name}}" berhasil dibuat! 💬', { name: created.name }));
      }
    } catch (err) {
      console.error('Failed to create forum post', err);
      toast.error(t('Gagal membuat forum post'));
    } finally {
      setIsSubmittingForumPost(false);
    }
  };

  return {
    isThreadsPopoverOpen,
    setIsThreadsPopoverOpen,
    channelThreads,
    setChannelThreads,
    threadSearchQuery,
    setThreadSearchQuery,
    isCreateThreadModalOpen,
    setIsCreateThreadModalOpen,
    newThreadName,
    setNewThreadName,
    newThreadInitialMsg,
    setNewThreadInitialMsg,
    isSubmittingThread,
    setIsSubmittingThread,
    activeThread,
    setActiveThread,
    threadMessages,
    setThreadMessages,
    threadInputText,
    setThreadInputText,
    isThreadDrawerOpen,
    setIsThreadDrawerOpen,
    forumSearchQuery,
    setForumSearchQuery,
    forumSort,
    setForumSort,
    isForumComposerOpen,
    setIsForumComposerOpen,
    forumNewTitle,
    setForumNewTitle,
    forumNewMessage,
    setForumNewMessage,
    isSubmittingForumPost,
    setIsSubmittingForumPost,
    threadsMap,
    setThreadsMap,
    handleCreateThread,
    handleSendThreadMessage,
    handleCreateForumPost,
  };
}
