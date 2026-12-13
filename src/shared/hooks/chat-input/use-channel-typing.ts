import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from '@/core/providers/socket-provider';

const TYPING_THROTTLE_MS = 2000;
const TYPING_TTL_MS = 4000;

export function useChannelTyping({ channelId, currentUserId }: UseChannelTypingParams) {
  const socket = useSocket();
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const lastSentRef = useRef(0);

  const notifyTyping = useCallback(() => {
    if (!socket || !channelId) return;
    const now = Date.now();
    if (now - lastSentRef.current < TYPING_THROTTLE_MS) return;
    lastSentRef.current = now;
    socket.emit('COMMUNITY_TYPING', { channelId });
  }, [socket, channelId]);

  useEffect(() => {
    lastSentRef.current = 0;
    setTypingUsers([]);
  }, [channelId]);

  useEffect(() => {
    if (!socket || !channelId) return;

    const upsertTypingUser = (userId: string) => {
      setTypingUsers((prev) => {
        const others = prev.filter((entry) => entry.userId !== userId);
        return [...others, { userId, updatedAt: Date.now() }];
      });
    };

    const handleTyping = (payload?: { channelId?: string; userId?: string }) => {
      if (!payload || payload.channelId !== channelId) return;
      const userId = String(payload.userId || '');
      if (!userId || userId === String(currentUserId || '')) return;
      upsertTypingUser(userId);
    };

    const handleMessage = (message?: { channelId?: string; senderId?: string }) => {
      if (!message || message.channelId !== channelId) return;
      const senderId = String(message.senderId || '');
      if (!senderId) return;
      setTypingUsers((prev) => prev.filter((entry) => entry.userId !== senderId));
    };

    socket.on('COMMUNITY_TYPING', handleTyping);
    socket.on('COMMUNITY_CHAT_MESSAGE', handleMessage);

    const pruneTimer = window.setInterval(() => {
      const cutoff = Date.now() - TYPING_TTL_MS;
      setTypingUsers((prev) => {
        const next = prev.filter((entry) => entry.updatedAt > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 1000);

    return () => {
      socket.off('COMMUNITY_TYPING', handleTyping);
      socket.off('COMMUNITY_CHAT_MESSAGE', handleMessage);
      window.clearInterval(pruneTimer);
    };
  }, [socket, channelId, currentUserId]);

  return { typingUsers, notifyTyping };
}

interface UseChannelTypingParams {
  channelId: string | null | undefined;
  currentUserId: string | null | undefined;
}

interface TypingUser {
  userId: string;
  updatedAt: number;
}
